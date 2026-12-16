import {
  copyDOMCollection,
  hasDOMProperty,
  readDOMMethod,
  readDOMProperty,
  readOptionalDOMMethod,
  readOptionalDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readDocumentMethod, readDocumentProperty } from './document.js'
import { uuid } from './util.js'
import {
  detectSVGRelativePaintBase,
  rebaseSVGRelativePaint,
  relativePaintRules,
  type RelativePaintChange,
} from './svg-relative-paint.js'
import {
  freezeStylesheetPaint,
  stylesheetPaintRules,
  type StylesheetPaintRules,
} from './svg-stylesheet-paint.js'
import {
  rewriteSVGStyleURLs,
  type SVGImportPolicy,
  type SVGLayerPolicy,
} from './svg-style-imports.js'

const installedFontCSS = new WeakMap<Document, Set<string>>()

export interface SVGStylePolicy extends SVGImportPolicy {
  file: boolean
  page: boolean
  whole: boolean
  fragment?: 'file' | 'page'
  relativePaint?: 'file' | 'page'
}

type SVGPageStyleSnapshot = (() => string) & { readonly complete: boolean }

interface SVGFileStyleSnapshot {
  text: string
  complete: boolean
}

export async function detectSVGFragmentPolicy(
  document: Document,
  check: () => void,
): Promise<'file' | 'page'> {
  const view = readDocumentProperty(document, 'defaultView')
  if (
    !view ||
    readDOMProperty(view, 'innerWidth') < 16 ||
    readDOMProperty(view, 'innerHeight') < 11
  )
    throw new Error('SVG fragment scope probe needs a larger active viewport')
  const ns = 'http://www.w3.org/2000/svg'
  const id = uuid()
  const svg = readDocumentMethod(document, 'createElementNS')(ns, 'svg')
  readDOMMethod(svg, 'setAttribute')('width', '20')
  readDOMMethod(svg, 'setAttribute')('height', '20')
  writeDOMProperty(
    readDOMProperty(svg, 'style'),
    'cssText',
    'position:absolute!important;left:0!important;top:0!important;width:20px!important;height:20px!important',
  )
  writeDOMProperty(
    svg,
    'innerHTML',
    `<defs><clipPath id="${id}"><rect width="12" height="20"/></clipPath></defs>`,
  )
  const xml = `<svg xmlns="${ns}"><defs><clipPath id="${id}"><rect width="6" height="20"/></clipPath></defs><g id="probe"><rect width="20" height="20" fill="green" clip-path="url(#${id})"/></g><g id="flat"><rect width="20" height="20" fill="green"/></g></svg>`
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }))
  const use = readDocumentMethod(document, 'createElementNS')(ns, 'use')
  readDOMMethod(use, 'setAttribute')('href', url + '#probe')
  const control = readDocumentMethod(document, 'createElementNS')(ns, 'use')
  readDOMMethod(control, 'setAttribute')('href', url + '#flat')
  readDOMMethod(svg, 'append')(use, control)
  try {
    readDOMMethod(
      readDocumentProperty(document, 'documentElement'),
      'append',
    )(svg)
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      check()
      readDOMMethod(readDOMProperty(use, 'style'), 'removeProperty')('display')
      writeDOMProperty(readDOMProperty(control, 'style'), 'display', 'none')
      const ready =
        readDOMProperty(readDOMMethod(use, 'getBBox')(), 'width') === 20
      const inside =
        readDocumentMethod(document, 'elementFromPoint')(2, 10) === use
      const outside =
        readDocumentMethod(document, 'elementFromPoint')(15, 10) !== use
      const page =
        readDocumentMethod(document, 'elementFromPoint')(8, 10) === use
      writeDOMProperty(readDOMProperty(use, 'style'), 'display', 'none')
      readDOMMethod(
        readDOMProperty(control, 'style'),
        'removeProperty',
      )('display')
      const flat =
        readDOMProperty(readDOMMethod(control, 'getBBox')(), 'width') === 20 &&
        readDocumentMethod(document, 'elementFromPoint')(15, 10) === control
      if (ready && inside && outside && flat) return page ? 'page' : 'file'
      // Readiness includes applied clipping, not only loaded use geometry.
      // eslint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
    check()
    throw new Error('SVG fragment scope clipping controls did not become ready')
  } finally {
    readDOMMethod(use, 'removeAttribute')('href')
    readDOMMethod(control, 'removeAttribute')('href')
    readDOMMethod(svg, 'remove')()
    URL.revokeObjectURL(url)
  }
}

function pageStyleText(
  document: Document,
  unavailable: (url: string, error: unknown) => void,
) {
  const resolve = (text: string, base: string) =>
    rewriteSVGStyleURLs(text, (value) => {
      try {
        return new URL(value, base).href
      } catch {
        return undefined
      }
    })
  const active = new Set<CSSStyleSheet>()
  const read = (sheet: CSSStyleSheet): string => {
    if (readDOMProperty(sheet, 'disabled')) return ''
    if (active.has(sheet)) return ''
    const base =
      readDOMProperty(sheet, 'href') ||
      readDocumentProperty(document, 'baseURI')
    let rules: CSSRuleList
    try {
      rules = readDOMProperty(sheet, 'cssRules')
    } catch (error) {
      unavailable(base, error)
      return ''
    }
    active.add(sheet)
    let text: string
    try {
      text = copyDOMCollection(rules)
        .map((rule) => {
          if (readDOMProperty(rule, 'type') === CSSRule.IMPORT_RULE) {
            const imported = rule as CSSImportRule & {
              layerName?: string | null
              supportsText?: string | null
            }
            if (!readDOMProperty(imported, 'styleSheet')) {
              unavailable(
                readDOMProperty(imported, 'href'),
                new Error('Native page stylesheet import is not readable'),
              )
              return ''
            }
            let value = read(readDOMProperty(imported, 'styleSheet')!)
            if (readDOMProperty(imported, 'layerName') != null)
              value = `@layer ${readDOMProperty(imported, 'layerName')}{${value}}`
            if (readDOMProperty(imported, 'supportsText'))
              value = `@supports (${readDOMProperty(imported, 'supportsText')}){${value}}`
            const media = readDOMProperty(
              readDOMProperty(imported, 'media'),
              'mediaText',
            )
            return media && media !== 'all'
              ? `@media ${media}{${value}}`
              : value
          }
          return resolve(readDOMProperty(rule, 'cssText'), base)
        })
        .join('\n')
    } finally {
      active.delete(sheet)
    }
    const media = readDOMProperty(readDOMProperty(sheet, 'media'), 'mediaText')
    return media && media !== 'all' ? `@media ${media}{${text}}` : text
  }
  return [
    ...copyDOMCollection(readDocumentProperty(document, 'styleSheets')),
    ...copyDOMCollection(
      readDocumentProperty(document, 'adoptedStyleSheets') || [],
    ),
  ]
    .map(read)
    .join('\n')
}

export function snapshotSVGPageStyles(
  document: Document,
  report: (url: string, error: unknown) => void,
): SVGPageStyleSnapshot {
  const warnings: { url: string; error: unknown }[] = []
  let reported = false
  try {
    const text = pageStyleText(document, (url, error) =>
      warnings.push({ url, error }),
    )
    return Object.assign(
      () => {
        if (!reported) {
          reported = true
          warnings.forEach(({ url, error }) => report(url, error))
        }
        return text
      },
      { complete: warnings.length === 0 },
    )
  } catch (error) {
    return Object.assign(
      () => {
        throw error
      },
      { complete: false },
    )
  }
}

export function svgStyleContextKey(host: Element) {
  const properties = new Map<string, string>()
  for (
    let parent: Element | null = host;
    parent;
    parent = readDOMProperty(parent, 'parentElement')
  ) {
    const style = readDOMProperty(parent as HTMLElement, 'style')
    if (!style) continue
    copyDOMCollection(style).forEach((name) => {
      if (name.startsWith('--') && !properties.has(name))
        properties.set(name, readDOMMethod(style, 'getPropertyValue')(name))
    })
  }
  return JSON.stringify([
    readDOMProperty(readDOMProperty(host as HTMLElement, 'style'), 'cssText'),
    copyDOMCollection(readDOMProperty(host, 'attributes'))
      .filter(
        (attribute) =>
          !['id', 'class', 'href', 'style'].includes(
            readDOMProperty(attribute, 'localName'),
          ),
      )
      .map((attribute) => [
        readDOMProperty(attribute, 'namespaceURI'),
        readDOMProperty(attribute, 'name'),
        readDOMProperty(attribute, 'value'),
      ]),
    Array.from(properties).sort(([a], [b]) => a.localeCompare(b)),
  ])
}

export async function detectSVGStylePolicy(
  document: Document,
  check: () => void,
  reportImportError?: (error: unknown) => void,
  reportFragmentError?: (error: unknown) => void,
  reportRelativePaintError?: (error: unknown) => void,
  measureRelativePaint = false,
): Promise<SVGStylePolicy> {
  const widths: number[] = []
  const deadline = performance.now() + 5000
  for (let index = 0; index < 4; index++) {
    check()
    const name = uuid()
    const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="21" height="10" viewBox="0 0 21 10"><style>.${name}{display:${index === 0 ? 'none' : 'block'}}</style><g id="probe"><rect class="${name}" width="10" height="10"/><rect x="20" width="1" height="1"/></g></svg>`
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }))
    const style = readDocumentMethod(document, 'createElement')('style')
    if (index === 1)
      writeDOMProperty(style, 'textContent', `.${name}{display:none!important}`)
    const svg = readDocumentMethod(document, 'createElementNS')(
      'http://www.w3.org/2000/svg',
      'svg',
    )
    writeDOMProperty(
      readDOMProperty(svg, 'style'),
      'cssText',
      'position:absolute!important;left:-9999px!important;visibility:hidden!important;display:block!important',
    )
    const use = readDocumentMethod(document, 'createElementNS')(
      'http://www.w3.org/2000/svg',
      'use',
    )
    readDOMMethod(use, 'setAttribute')(
      'href',
      index === 3 ? url : url + '#probe',
    )
    readDOMMethod(svg, 'append')(use)
    const control = readDOMMethod(use, 'cloneNode')(false) as SVGUseElement
    readDOMMethod(control, 'setAttribute')('href', url + '#probe')
    if (index === 3) readDOMMethod(svg, 'append')(control)
    try {
      readDOMMethod(
        readDocumentProperty(document, 'documentElement'),
        'append',
      )(style, svg)
      let width = 0
      let ready = false
      while (performance.now() < deadline) {
        check()
        width = readDOMProperty(readDOMMethod(use, 'getBBox')(), 'width')
        ready =
          index === 3
            ? readDOMProperty(readDOMMethod(control, 'getBBox')(), 'width') ===
              21
            : width > 0
        if (ready) break
        // Resource readiness, not an animation-frame or fixed paint delay.
        // eslint-disable-next-line no-await-in-loop
        await new Promise<void>((resolve) => setTimeout(resolve, 0))
      }
      check()
      if (
        !ready ||
        (width !== 1 && width !== 21 && !(index === 3 && width === 0))
      )
        throw new Error('External SVG style probe did not become ready')
      widths.push(width)
    } finally {
      readDOMMethod(style, 'remove')()
      readDOMMethod(svg, 'remove')()
      URL.revokeObjectURL(url)
    }
  }
  if (widths[2] !== 21)
    throw new Error('External SVG style probe control was not visible')
  let fragment: SVGStylePolicy['fragment']
  try {
    fragment = await detectSVGFragmentPolicy(document, check)
  } catch (error) {
    check()
    reportFragmentError?.(error)
  }
  let imports: SVGImportPolicy = {
    dataImports: false,
    fileLayers: 'ordered',
    importLayers: 'ordered',
  }
  if (widths[0] === 1) {
    try {
      imports = await detectSVGImportPolicy(document, check)
    } catch (error) {
      check()
      reportImportError?.(error)
    }
  }
  let relativePaint: SVGStylePolicy['relativePaint']
  if (measureRelativePaint) {
    try {
      relativePaint = await detectSVGRelativePaintBase(document, check)
    } catch (error) {
      check()
      reportRelativePaintError?.(error)
    }
  }
  return {
    file: widths[0] === 1,
    page: widths[1] === 1,
    whole: widths[3] === 21,
    fragment,
    relativePaint,
    ...imports,
  }
}

async function detectSVGImportPolicy(
  document: Document,
  check: () => void,
): Promise<SVGImportPolicy> {
  const name = uuid()
  const data = (css: string) => 'data:text/css,' + encodeURIComponent(css)
  const css = `@import url("${data(`.${name}-plain{display:none!important}`)}");@import url("${data(`.${name}-import-marker,.${name}-import-priority{display:none!important}`)}") layer(probe);@layer inlineprobe{.${name}-inline-marker,.${name}-inline-priority{display:none!important}}.${name}-inline-priority,.${name}-import-priority{display:block!important}`
  const ids = [
    'plain',
    'inline-marker',
    'inline-priority',
    'import-marker',
    'import-priority',
    'control',
  ]
  const groups = ids
    .map(
      (id) =>
        `<g id="${id}"><rect class="${name}-${id}" width="20" height="10"/><rect x="20" width="1" height="1"/></g>`,
    )
    .join('')
  const url = URL.createObjectURL(
    new Blob(
      [
        `<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style>${groups}</svg>`,
      ],
      { type: 'image/svg+xml' },
    ),
  )
  const svg = readDocumentMethod(document, 'createElementNS')(
    'http://www.w3.org/2000/svg',
    'svg',
  )
  writeDOMProperty(
    readDOMProperty(svg, 'style'),
    'cssText',
    'position:absolute!important;left:-9999px!important;opacity:0!important;display:block!important',
  )
  let loaded = false
  const uses = ids.map((id) => {
    const use = readDocumentMethod(document, 'createElementNS')(
      'http://www.w3.org/2000/svg',
      'use',
    )
    readDOMMethod(use, 'setAttribute')('href', url + '#' + id)
    readDOMMethod(svg, 'append')(use)
    return use
  })
  const ready = () => {
    loaded = true
  }
  readDOMMethod(uses[0], 'addEventListener')('load', ready)
  try {
    readDOMMethod(
      readDocumentProperty(document, 'documentElement'),
      'append',
    )(svg)
    const deadline = Date.now() + 5000
    let values: number[] = []
    let measured = false
    while (Date.now() < deadline) {
      check()
      values = uses.map((use) =>
        readDOMProperty(readDOMMethod(use, 'getBBox')(), 'width'),
      )
      const valid =
        values[5] === 21 && values.every((value) => value === 1 || value === 21)
      // Positive effects prove that both imports are ready even if a use load
      // notification is missing. A load notification alone may precede layout.
      if (valid && (loaded || (values[0] === 1 && values[3] === 1))) {
        measured = true
        break
      }
      // eslint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
    check()
    if (!measured)
      throw new Error(
        'Native SVG data-import probe did not become ready (load=' +
          loaded +
          '; widths=' +
          values.join(',') +
          ')',
      )
    const mode = (marker: number, priority: number): SVGLayerPolicy =>
      marker === 21 ? 'none' : priority === 1 ? 'ordered' : 'flat'
    return {
      dataImports: values[0] === 1,
      fileLayers: mode(values[1], values[2]),
      importLayers: mode(values[3], values[4]),
    }
  } finally {
    readDOMMethod(uses[0], 'removeEventListener')('load', ready)
    readDOMMethod(svg, 'remove')()
    URL.revokeObjectURL(url)
  }
}

type MutableFontFaceSet = FontFaceSet & {
  add(font: FontFace): FontFaceSet
  delete(font: FontFace): boolean
}

// Style evaluation must not activate fetched SVG content in the caller's page.
// Keep its attributes intact for selectors, but deny automatic loads and scripts.
export function createSVGStyleEnvironment(
  source: Document,
  signal?: AbortSignal,
  copyLoadedFonts = true,
) {
  // Set the trusted source base before CSP forbids later bases. The frame stays
  // in the library page without retaining or modifying the source document.
  const baseURI = readDocumentProperty(source, 'baseURI')
  const baseHref = baseURI
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  const width =
    readOptionalDOMProperty(
      readDocumentProperty(source, 'defaultView'),
      'innerWidth',
    ) || 1024
  const height =
    readOptionalDOMProperty(
      readDocumentProperty(source, 'defaultView'),
      'innerHeight',
    ) || 768
  const fonts: FontFace[] = []
  if (copyLoadedFonts)
    readOptionalDOMMethod(
      readDocumentProperty(source, 'fonts'),
      'forEach',
    )?.((font) => {
      if (readDOMProperty(font, 'status') === 'loaded') fonts.push(font)
    })
  let frame: HTMLIFrameElement | undefined
  let pending: Promise<Document> | undefined
  let borrowedFontSet: MutableFontFaceSet | undefined
  let cancel: (() => void) | undefined
  let resourcesLocked = false
  let disposed = false
  const lockResources = (document: Document) => {
    if (resourcesLocked) return
    const policy = Reflect.apply(
      readDocumentProperty(document, 'createElement'),
      document,
      ['meta'],
    ) as HTMLMetaElement
    writeDOMProperty(policy, 'httpEquiv', 'Content-Security-Policy')
    writeDOMProperty(
      policy,
      'content',
      "img-src 'none'; style-src 'unsafe-inline'",
    )
    readDOMMethod(readDocumentProperty(document, 'head'), 'append')(policy)
    resourcesLocked = true
  }
  const dispose = () => {
    disposed = true
    signal?.removeEventListener('abort', dispose)
    cancel?.()
    const currentFrame = frame
    const fontSet = borrowedFontSet
    frame = undefined
    pending = undefined
    borrowedFontSet = undefined
    try {
      if (fontSet) {
        const removeFont = readDOMMethod(fontSet, 'delete')
        fonts.forEach((font) => removeFont(font))
      }
    } finally {
      // Borrowed faces can keep their source document alive even after removal.
      fonts.length = 0
      if (currentFrame) readDOMMethod(currentFrame, 'remove')()
    }
  }
  signal?.addEventListener('abort', dispose, { once: true })
  return {
    dispose,
    async measurePolicy(
      check: () => void,
      reportImportError?: (error: unknown) => void,
      reportFragmentError?: (error: unknown) => void,
      reportRelativePaintError?: (error: unknown) => void,
      measureRelativePaint = false,
    ): Promise<SVGStylePolicy> {
      const document = await this.getDocument(true)
      try {
        return await detectSVGStylePolicy(
          document,
          check,
          reportImportError,
          reportFragmentError,
          reportRelativePaintError,
          measureRelativePaint,
        )
      } finally {
        lockResources(document)
      }
    },
    getDocument(trustedProbe = false): Promise<Document> {
      if (disposed)
        return Promise.reject(
          signal?.aborted
            ? signal.reason
            : new Error('SVG style environment has been disposed'),
        )
      if (signal?.aborted) {
        dispose()
        return Promise.reject(signal.reason)
      }
      if (!pending) {
        pending = new Promise<Document>((resolve, reject) => {
          frame = readDocumentMethod(document, 'createElement')('iframe')
          const ownFrame = frame
          readDOMMethod(ownFrame, 'setAttribute')(
            'sandbox',
            'allow-same-origin',
          )
          readDOMMethod(ownFrame, 'setAttribute')('aria-hidden', 'true')
          writeDOMProperty(
            readDOMProperty(ownFrame, 'style'),
            'cssText',
            `position:fixed!important;left:-99999px!important;top:0!important;width:${width}px!important;height:${height}px!important;opacity:0!important;border:0!important;pointer-events:none!important`,
          )
          let settled = false
          const finish = (
            outcome: { error: unknown } | { document: Document },
          ) => {
            if (settled) return
            settled = true
            clearTimeout(timer)
            signal?.removeEventListener('abort', abort)
            writeDOMProperty(ownFrame, 'onload', null)
            cancel = undefined
            if ('error' in outcome) {
              readDOMMethod(ownFrame, 'remove')()
              reject(outcome.error)
            } else resolve(outcome.document)
          }
          const abort = () =>
            finish({
              error: signal?.aborted
                ? signal.reason
                : new DOMException('Capture aborted', 'AbortError'),
            })
          const timer = setTimeout(
            () =>
              finish({
                error: new Error('SVG style environment did not become ready'),
              }),
            5000,
          )
          cancel = abort
          writeDOMProperty(ownFrame, 'onload', () => {
            try {
              const result = readDOMProperty(ownFrame, 'contentDocument')
              if (
                !result ||
                !readDocumentMethod(
                  result,
                  'querySelector',
                )('meta[data-svg-style-policy]')
              )
                return
              if (readDocumentProperty(result, 'baseURI') !== baseURI)
                throw new Error(
                  'SVG style environment could not preserve the source base URI',
                )
              const fontSet = readDocumentProperty(
                result,
                'fonts',
              ) as MutableFontFaceSet
              // Retain the faces added here so disposal removes only those.
              fonts.splice(0).forEach((font) => {
                try {
                  readDOMMethod(fontSet, 'add')(font)
                  fonts.push(font)
                  borrowedFontSet = fontSet
                } catch (error) {
                  // Some engines keep CSS-connected faces in their owner document.
                  // Their resource embedding remains with the existing font pipeline.
                  if (
                    (error as DOMException | null)?.name !==
                    'InvalidModificationError'
                  )
                    throw error
                }
              })
              finish({ document: result })
            } catch (error) {
              finish({ error })
            }
          })
          signal?.addEventListener('abort', abort, { once: true })
          if (signal?.aborted) {
            abort()
            return
          }
          writeDOMProperty(
            ownFrame,
            'srcdoc',
            `<!doctype html><base href="${baseHref}"><meta data-svg-style-policy http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline' data:; img-src blob:; font-src data:; base-uri 'none'; form-action 'none'"><style>html,body{margin:0;overflow:hidden}</style><body></body>`,
          )
          readDOMMethod(
            readDocumentProperty(document, 'documentElement'),
            'append',
          )(ownFrame)
        })
      }
      return trustedProbe
        ? pending
        : pending.then((document) => {
            if (disposed || signal?.aborted)
              throw signal?.aborted
                ? signal.reason
                : new Error('SVG style environment has been disposed')
            lockResources(document)
            return document
          })
    },
  }
}

export async function freezeSVGFragmentStyles(
  original: Element,
  copy: Element,
  styleRoot: Document | DocumentFragment | Element,
  host: Element,
  document: Document,
  policy: SVGStylePolicy,
  resolveURLs: (text: string, style: Element) => string,
  pageStyles: SVGPageStyleSnapshot,
  prepareFonts: (families: readonly string[]) => Promise<string>,
  reportFontError: (error: unknown) => void,
  prepareFileStyle: (text: string) => Promise<SVGFileStyleSnapshot>,
  fileBase: (node: Element) => string,
  fileURL: string | undefined,
  measureStylesheetPaint: () => Promise<boolean | undefined>,
  rebaseInactiveFill = false,
) {
  const view = (readDocumentProperty(document, 'defaultView') ||
    window) as Window & typeof globalThis
  const container = readDocumentMethod(document, 'createElement')('div')
  const ownStyle = readDOMProperty(host as HTMLElement, 'style')
  copyDOMCollection(readDOMProperty(host, 'attributes')).forEach((attribute) =>
    readDOMMethod(readDOMProperty(container, 'style'), 'setProperty')(
      readDOMProperty(attribute, 'localName'),
      readDOMProperty(attribute, 'value'),
      'important',
    ),
  )
  copyDOMCollection(ownStyle).forEach((name) =>
    readDOMMethod(readDOMProperty(container, 'style'), 'setProperty')(
      name,
      readDOMMethod(ownStyle, 'getPropertyValue')(name),
      'important',
    ),
  )
  for (
    let parent = readDOMProperty(host, 'parentElement');
    parent;
    parent = readDOMProperty(parent, 'parentElement')
  ) {
    const style = readDOMProperty(parent as HTMLElement, 'style')
    if (!style) continue
    copyDOMCollection(style).forEach((name) => {
      if (
        name.startsWith('--') &&
        !readDOMMethod(
          readDOMProperty(container, 'style'),
          'getPropertyValue',
        )(name)
      )
        readDOMMethod(readDOMProperty(container, 'style'), 'setProperty')(
          name,
          readDOMMethod(style, 'getPropertyValue')(name),
          'important',
        )
    })
  }
  readDOMMethod(readDOMProperty(container, 'style'), 'setProperty')(
    'position',
    'absolute',
    'important',
  )
  readDOMMethod(readDOMProperty(container, 'style'), 'setProperty')(
    'left',
    '-9999px',
    'important',
  )
  readDOMMethod(readDOMProperty(container, 'style'), 'setProperty')(
    'opacity',
    '0',
    'important',
  )
  const shadow = readDOMMethod(container, 'attachShadow')({ mode: 'open' })
  let paintRules = relativePaintRules()
  let stylesheetRules: StylesheetPaintRules | undefined
  if (policy.file || policy.page) {
    const sheet = new (readDOMProperty(view, 'CSSStyleSheet'))()
    let css = policy.page
      ? pageStyles()
      : copyDOMCollection(
          readDocumentMethod(styleRoot, 'querySelectorAll')('style'),
        )
          .filter(
            (style) =>
              !readDOMMethod(style, 'getAttribute')('type') ||
              readDOMMethod(
                style,
                'getAttribute',
              )('type')!
                .trim()
                .toLowerCase() === 'text/css',
          )
          .map((style) => {
            const text = resolveURLs(
              readDOMProperty(style, 'textContent') || '',
              style,
            )
            const media = readDOMMethod(style, 'getAttribute')('media')
            return media && media !== 'all' ? `@media ${media}{${text}}` : text
          })
          .join('\n')
    // Identify flat file CSS before preparing imports and cascade layers.
    const canFreezeStylesheetPaint =
      fileURL != null && !policy.page && css.includes('!') && !css.includes('@')
    let complete = pageStyles.complete
    if (!policy.page) {
      const prepared = await prepareFileStyle(css)
      css = prepared.text
      complete = prepared.complete
      if (policy.relativePaint === 'file' || canFreezeStylesheetPaint) {
        complete =
          complete &&
          !readDOMMethod(
            styleRoot,
            'querySelector',
          )('link,style[disabled],style[title],style[scoped]') &&
          !copyDOMCollection(readDOMProperty(styleRoot, 'childNodes')).some(
            (node) =>
              readDOMProperty(node, 'nodeType') ===
              Node.PROCESSING_INSTRUCTION_NODE,
          )
      }
    }
    readDOMMethod(sheet, 'replaceSync')(css)
    if (policy.relativePaint === 'file') {
      paintRules = relativePaintRules(sheet)
      // An unavailable stylesheet might override the authored paint.
      if (!complete) paintRules.unknown = true
    }
    if (canFreezeStylesheetPaint && complete) {
      const rules = stylesheetPaintRules(sheet)
      if (!rules.unknown && rules.rules.some((rule) => rule.fill))
        stylesheetRules = rules
    }
    const removeFontFaces = (parent: CSSStyleSheet | CSSGroupingRule) => {
      for (
        let index =
          readDOMProperty(readDOMProperty(parent, 'cssRules'), 'length') - 1;
        index >= 0;
        index--
      ) {
        const rule = readDOMProperty(readDOMProperty(parent, 'cssRules'), index)
        if (readDOMProperty(rule, 'type') === CSSRule.FONT_FACE_RULE)
          readDOMMethod(parent, 'deleteRule')(index)
        else if (hasDOMProperty('cssRules', rule))
          removeFontFaces(rule as CSSGroupingRule)
      }
    }
    removeFontFaces(sheet)
    writeDOMProperty(shadow, 'adoptedStyleSheets', [sheet])
  }
  let fragment = readDocumentMethod(document, 'importNode')(original, true)
  const neutralizeStyles = (root: Element) =>
    readDOMMethod(
      readDOMMethod(root, 'querySelectorAll')('style'),
      'forEach',
    )((node) => {
      if (readDOMProperty(node, 'textContent'))
        writeDOMProperty(
          node,
          'textContent',
          '/* stylesheet evaluated in the native scope */',
        )
    })
  readDOMMethod(
    readDOMMethod(fragment, 'querySelectorAll')('style'),
    'forEach',
  )((node) => readDOMMethod(node, 'remove')())
  readDOMMethod(shadow, 'append')(fragment)
  readDOMMethod(
    readDocumentProperty(document, 'documentElement'),
    'append',
  )(container)
  try {
    const rebaseRelativePaint =
      policy.relativePaint === 'file' && !paintRules.unknown
    const originals =
      rebaseRelativePaint || stylesheetRules
        ? [
            original,
            ...copyDOMCollection(
              readDOMMethod(original, 'querySelectorAll')('*'),
            ),
          ].filter((node) => readDOMProperty(node, 'localName') !== 'style')
        : []
    const animated =
      originals.length > 0 &&
      (originals.some((node) =>
        ['animate', 'animateColor', 'set'].includes(
          readDOMProperty(node, 'localName'),
        ),
      ) ||
        !!readDOMMethod(styleRoot, 'querySelector')('animate,animateColor,set'))
    let sources = [
      fragment,
      ...copyDOMCollection(readDOMMethod(fragment, 'querySelectorAll')('*')),
    ]
    const targets = [
      copy,
      ...copyDOMCollection(readDOMMethod(copy, 'querySelectorAll')('*')),
    ].filter((node) => readDOMProperty(node, 'localName') !== 'style')
    const fontCSS = await prepareFonts(
      sources.map((source) =>
        readDOMProperty(
          readDOMMethod(view, 'getComputedStyle')(source),
          'fontFamily',
        ),
      ),
    )
    if (fontCSS) {
      let installed = installedFontCSS.get(document)
      if (!installed) {
        installed = new Set()
        installedFontCSS.set(document, installed)
      }
      if (!installed.has(fontCSS)) {
        const fonts = readDocumentMethod(document, 'createElement')('style')
        writeDOMProperty(fonts, 'textContent', fontCSS)
        readDOMMethod(readDocumentProperty(document, 'head'), 'append')(fonts)
        installed.add(fontCSS)
      }
      const requested = new Set(
        sources.map((source) => {
          const style = readDOMMethod(view, 'getComputedStyle')(source)
          return (
            readDOMProperty(style, 'font') ||
            `${readDOMProperty(style, 'fontSize')} ${readDOMProperty(style, 'fontFamily')}`
          )
        }),
      )
      await Promise.all(
        Array.from(requested, (font) =>
          readDOMMethod(
            readDocumentProperty(document, 'fonts'),
            'load',
          )(font).catch(reportFontError),
        ),
      )
      // A non-rendering symbol can retain fallback metrics computed before its
      // face loaded. Evaluate a fresh tree only after those faces are ready.
      const ready = readDOMMethod(fragment, 'cloneNode')(true) as Element
      readDOMMethod(fragment, 'replaceWith')(ready)
      fragment = ready
      sources = [
        fragment,
        ...copyDOMCollection(readDOMMethod(fragment, 'querySelectorAll')('*')),
      ]
    }
    const stylesheetFills: CSSStyleDeclaration[] = []
    const rebasedPaint =
      rebaseRelativePaint && !animated
        ? new WeakMap<
            Element,
            {
              original: Element
              fill?: RelativePaintChange
              stroke?: RelativePaintChange
            }
          >()
        : undefined
    sources.forEach((source, index) => {
      const style = readDOMMethod(view, 'getComputedStyle')(source)
      const target = targets[index] as HTMLElement
      const targetStyle = readDOMProperty(target, 'style')
      const originalNode = originals[index]
      const parent = rebasedPaint && readDOMProperty(source, 'parentElement')
      const parentPaint = parent && rebasedPaint?.get(parent)
      const inherited =
        parentPaint &&
        originalNode &&
        parentPaint.original === readDOMProperty(originalNode, 'parentElement')
          ? parentPaint
          : undefined
      copyDOMCollection(style).forEach((name) => {
        let value = readDOMMethod(style, 'getPropertyValue')(name)
        if (
          (name === 'fill' || name === 'stroke') &&
          (!animated || (name === 'fill' && rebaseInactiveFill)) &&
          originalNode &&
          originals.length === sources.length
        ) {
          if (rebaseRelativePaint) {
            const rebased = rebaseSVGRelativePaint(
              value,
              source,
              originalNode,
              name,
              () => fileBase(originalNode),
              paintRules,
              inherited?.[name],
            )
            if (rebasedPaint && rebased !== value) {
              const result = rebasedPaint.get(source) || {
                original: originalNode,
              }
              result[name] = { computed: value, rebased }
              rebasedPaint.set(source, result)
            }
            value = rebased
          }
          if (
            name === 'fill' &&
            !animated &&
            stylesheetRules &&
            fileURL &&
            freezeStylesheetPaint(
              value,
              source,
              originalNode,
              name,
              fileURL,
              stylesheetRules,
            ) !== value
          )
            stylesheetFills.push(targetStyle)
        }
        readDOMMethod(targetStyle, 'setProperty')(name, value, 'important')
      })
    })
    if (stylesheetFills.length && (await measureStylesheetPaint()) === false)
      stylesheetFills.forEach((style) =>
        readDOMMethod(style, 'setProperty')('fill', 'none', 'important'),
      )
    neutralizeStyles(copy)
  } finally {
    readDOMMethod(container, 'remove')()
  }
}
