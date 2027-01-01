import {
  copyDOMCollection,
  readDOMMethod,
  readDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readDocumentMethod, readDocumentProperty } from './document.js'
import {
  prepareSnapshotAttributes,
  serializeStyle,
  shareSVGPathStyles,
} from './style-serialization.js'
import { elementProperty, nodeProperty } from './style-parent.js'
import type { Options } from './types.js'
import { getTask } from './task.js'

export function resolveUrl(url: string, baseUrl: string | null): string {
  try {
    return new URL(url, baseUrl || readDocumentProperty(document, 'baseURI'))
      .href
  } catch {
    // Leave malformed references for the resource loader's recovery policy.
    return url
  }
}

export const uuid = (() => {
  // generate uuid for className of pseudo elements.
  // We should not use GUIDs, otherwise pseudo elements sometimes cannot be captured.
  let counter = 0

  // ref: http://stackoverflow.com/a/6248722/2519373
  const random = () =>
    // eslint-disable-next-line no-bitwise
    `0000${((Math.random() * 36 ** 4) << 0).toString(36)}`.slice(-4)

  return () => {
    counter += 1
    return `u${random()}${counter}`
  }
})()

export function delay<T>(ms: number) {
  return (args: T) =>
    new Promise<T>((resolve) => {
      setTimeout(() => resolve(args), ms)
    })
}

export function toArray<T>(arrayLike: any): T[] {
  return copyDOMCollection<T>(arrayLike)
}

export function getStyleProperties(
  style?: CSSStyleDeclaration,
  selected?: readonly string[],
  node?: Element,
  options?: Options,
): readonly string[] {
  if (selected != null) return selected
  const computed =
    style ||
    readDOMMethod(
      window,
      'getComputedStyle',
    )(readDocumentProperty(document, 'documentElement'))
  const cache = options && getTask(options)?.standardStyleProperties
  if (!cache || !node) return toArray(computed)

  // CSSOM lists supported longhands first. Only their names are shared.
  // Custom properties can differ even between two lists of the same length.
  const owner = readDOMProperty(node, 'ownerDocument')
  const standard = cache.get(owner)
  const length = readDOMProperty(computed, 'length')
  if (standard && length >= standard.length) {
    if (length === standard.length) return standard
    const names = standard.slice()
    const item = readDOMMethod(computed, 'item')
    for (let i = standard.length; i < length; i += 1) names.push(item(i))
    return names
  }
  const names = toArray<string>(computed)
  if (!standard && names.length) {
    const firstCustom = names.findIndex((name) => name.startsWith('--'))
    if (firstCustom !== 0)
      cache.set(owner, firstCustom < 0 ? names : names.slice(0, firstCustom))
  }
  return names
}

function getNodeDimension(
  node: HTMLElement,
  style: CSSStyleDeclaration,
  dimension: 'width' | 'height',
  measureGutter: boolean,
  measureVideoBox: boolean,
) {
  const value = readDOMMethod(style, 'getPropertyValue')
  const width = dimension === 'width'
  const edge = (name: string) => parseFloat(value(name) || '0')
  const start = edge(width ? 'border-left-width' : 'border-top-width')
  const end = edge(width ? 'border-right-width' : 'border-bottom-width')
  if (measureVideoBox) {
    // The video becomes an image with the copied CSS box. Keep that box in
    // CSS pixels before multiplying by the output pixel ratio.
    const length = value(dimension)
    if (length.endsWith('px')) {
      const size = parseFloat(length)
      const box =
        value('box-sizing') === 'border-box'
          ? size
          : size +
            edge(width ? 'padding-left' : 'padding-top') +
            edge(width ? 'padding-right' : 'padding-bottom') +
            start +
            end
      if (Number.isFinite(box)) return box
    }
  }
  const client = readDOMProperty(node, width ? 'clientWidth' : 'clientHeight')
  const clientBox = client + start + end
  if (!measureGutter) return clientBox

  const overflow = value(width ? 'overflow-y' : 'overflow-x')
  if (
    overflow !== 'auto' &&
    overflow !== 'scroll' &&
    !(overflow === 'hidden' && value('scrollbar-gutter').includes('stable'))
  ) {
    return clientBox
  }
  const offset = readDOMProperty(node, width ? 'offsetWidth' : 'offsetHeight')
  // clientWidth/clientHeight omit reserved scrollbar space. Include the outer
  // border box only when the difference exceeds fractional border rounding.
  return offset - client > Math.ceil(start + end) ? offset : clientBox
}

export function getImageSize(targetNode: HTMLElement, options: Options = {}) {
  const { width, height } = options
  if (width != null && height != null)
    return { width, height, legacyVideoViewport: undefined }

  const owner = readDOMProperty(targetNode, 'ownerDocument')
  const view = readDocumentProperty(owner, 'defaultView') || window
  const style = readDOMMethod(view, 'getComputedStyle')(targetNode)
  const html =
    readDOMProperty(targetNode, 'namespaceURI') ===
    'http://www.w3.org/1999/xhtml'
  // Resolved CSS sizes retain fractions and exclude transforms. Only use them
  // when the source actually generates a box, including in an iframe.
  const measureVideoBox =
    html &&
    readDOMProperty(targetNode, 'localName') === 'video' &&
    readDOMProperty(readDOMMethod(targetNode, 'getClientRects')(), 'length') > 0
  // The HTML element and body may report viewport dimensions as client sizes.
  // Inline boxes also have offset bounds without a corresponding client box.
  const measureGutter =
    html &&
    targetNode !== readDocumentProperty(owner, 'documentElement') &&
    targetNode !== readDocumentProperty(owner, 'body') &&
    readDOMMethod(style, 'getPropertyValue')('display') !== 'inline'

  const measure = (axis: 'width' | 'height', precise = measureVideoBox) =>
    getNodeDimension(targetNode, style, axis, measureGutter, precise)
  const size = {
    width: width ?? measure('width'),
    height: height ?? measure('height'),
  }
  const legacyVideoViewport =
    measureVideoBox &&
    width == null &&
    height == null &&
    options.canvasWidth == null &&
    options.canvasHeight == null &&
    !(Number.isInteger(size.width) && Number.isInteger(size.height))
      ? { width: measure('width', false), height: measure('height', false) }
      : undefined
  return { ...size, legacyVideoViewport }
}

export function getPixelRatio() {
  let ratio

  let FINAL_PROCESS
  try {
    FINAL_PROCESS = process
  } catch (e) {
    // pass
  }

  const val =
    FINAL_PROCESS && FINAL_PROCESS.env
      ? FINAL_PROCESS.env.devicePixelRatio
      : null
  if (val) {
    ratio = parseInt(val, 10)
    if (Number.isNaN(ratio)) {
      ratio = 1
    }
  }
  return ratio || readDOMProperty(window, 'devicePixelRatio') || 1
}

// @see https://developer.mozilla.org/en-US/docs/Web/HTML/Element/canvas#maximum_canvas_size
const canvasDimensionLimit = 16384

export function exceedsCanvasDimensions(width: number, height: number) {
  return width > canvasDimensionLimit || height > canvasDimensionLimit
}

function scaleShortCanvasAxis(size: number, longSide: number) {
  // Multiply by the power-of-two limit before dividing. Rounding the ratio
  // first can put an exact integer just below the canvas truncation boundary.
  return size === 0 ? 0 : Math.max(1, (size * canvasDimensionLimit) / longSide)
}

export function checkCanvasDimensions(canvas: HTMLCanvasElement) {
  const width = readDOMProperty(canvas, 'width')
  const height = readDOMProperty(canvas, 'height')
  if (width > canvasDimensionLimit && width > height) {
    writeDOMProperty(canvas, 'height', scaleShortCanvasAxis(height, width))
    writeDOMProperty(canvas, 'width', canvasDimensionLimit)
  } else if (height > canvasDimensionLimit) {
    writeDOMProperty(canvas, 'width', scaleShortCanvasAxis(width, height))
    writeDOMProperty(canvas, 'height', canvasDimensionLimit)
  }
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  options: Options = {},
): Promise<Blob | null> {
  if (readDOMProperty(canvas, 'toBlob')) {
    return new Promise((resolve) => {
      readDOMMethod(canvas, 'toBlob')(
        resolve,
        options.type ? options.type : 'image/png',
        options.quality ?? 1,
      )
    })
  }

  return new Promise((resolve) => {
    const type = options.type || undefined
    const quality =
      options.quality ?? (type && !/^image\/png$/i.test(type) ? 1 : undefined)
    const dataURL = readDOMMethod(canvas, 'toDataURL')(type, quality)
    // A failed encode has no Blob. An unsupported format yields PNG bytes.
    if (dataURL === 'data:,') {
      resolve(null)
      return
    }
    const [header, payload] = dataURL.split(',')
    const binaryString = readDOMMethod(window, 'atob')(payload)
    const len = binaryString.length
    const binaryArray = new Uint8Array(len)

    for (let i = 0; i < len; i += 1) {
      binaryArray[i] = binaryString.charCodeAt(i)
    }

    resolve(
      new Blob([binaryArray], {
        type: header.slice(5).split(';')[0],
      }),
    )
  })
}

export function createImage(
  url: string,
  options: Options,
  image?: HTMLImageElement,
  originalSource?: string,
): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = image || new Image()
    const signal = getTask(options)?.context.signal || options.signal
    let timer: ReturnType<typeof setTimeout> | undefined
    const clean = () => {
      if (timer != null) clearTimeout(timer)
      writeDOMProperty(img, 'onload', null)
      writeDOMProperty(img, 'onerror', null)
      signal?.removeEventListener('abort', abort)
    }
    const fail = (error: unknown) => {
      clean()
      writeDOMProperty(img, 'src', '')
      reject(error)
    }
    const abort = () =>
      fail(
        signal?.aborted
          ? signal.reason
          : new DOMException('Image load aborted', 'AbortError'),
      )
    if (signal?.aborted) {
      abort()
      return
    }
    signal?.addEventListener('abort', abort, { once: true })
    const timeout = options.timeout ?? 30000
    if (timeout > 0)
      timer = setTimeout(
        () => fail(new DOMException('Image load timed out', 'TimeoutError')),
        timeout,
      )
    writeDOMProperty(img, 'onload', () => {
      Promise.resolve()
        .then(() =>
          typeof readDOMProperty(img, 'decode') === 'function'
            ? readDOMMethod(img, 'decode')()
            : undefined,
        )
        .catch(() => {
          if (!readDOMProperty(img, 'naturalWidth'))
            throw new Error('Image could not be decoded')
        })
        .then(() => {
          clean()
          resolve(img)
        }, fail)
    })
    // Only the private first-pass image can have an unmodified source.
    // Preserve the existing deadline, abort listener and number of draws.
    let fallback = originalSource
    writeDOMProperty(img, 'onerror', () => {
      if (signal?.aborted) return abort()
      if (fallback === undefined)
        return fail(new Error('Image could not be loaded'))
      const source = fallback
      fallback = undefined
      try {
        writeDOMProperty(img, 'src', source)
      } catch (error) {
        fail(error)
      }
    })
    writeDOMProperty(img, 'crossOrigin', 'anonymous')
    // WebKit can paint a nested image inside the exported SVG before an
    // async-decoded data URL is ready, leaving canvas and video pixels blank.
    writeDOMProperty(img, 'decoding', 'sync')
    writeDOMProperty(img, 'src', url)
  })
}

// Source comments are skipped while cloning. Hooks can add new HTML
// comments which XMLSerializer writes verbatim, even when XML forbids them.
function serializeSnapshot(svg: SVGElement) {
  const xml = new XMLSerializer().serializeToString(svg)
  if (
    typeof document === 'undefined' ||
    !xml.includes('<!--') ||
    xml.includes('<?') ||
    xml.includes('<![CDATA[')
  )
    return xml

  // A custom DOM may serialize correctly without full traversal support.
  // Only the optional comment repair may fall back to that serialization.
  try {
    return repairComments(svg, xml)
  } catch {
    return xml
  }
}

// Align whole DOM comments without changing the hook's copy or notifying its
// observers. Only inspect elements when a template can own separate contents.
function repairComments(svg: SVGElement, xml: string) {
  const mask =
    NodeFilter.SHOW_COMMENT +
    (xml.includes('<template') || xml.includes(':template')
      ? NodeFilter.SHOW_ELEMENT
      : 0)
  const walk = (root: Node) =>
    Document.prototype.createTreeWalker.call(document, root, mask)
  const walkers = [walk(svg)]
  let cursor = 0
  let start = 0
  let output = ''
  while (walkers.length) {
    const node = walkers[walkers.length - 1].nextNode()
    if (!node) {
      walkers.pop()
    } else if (nodeProperty(node, 'nodeType') === Node.COMMENT_NODE) {
      const data = nodeProperty(node, 'nodeValue')!
      const at = xml.indexOf('<!--', cursor)
      const token = `<!--${data}-->`
      if (at < 0 || !xml.startsWith(token, at)) return xml
      cursor = at + token.length
      // The XML character pass below can join hyphens or expose a final one.
      const clean = data.replace(
        // eslint-disable-next-line no-control-regex
        /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,
        '',
      )
      if (clean.includes('-->')) return xml
      if (clean.includes('--') || clean.endsWith('-')) {
        // Keep text nodes separate, including split surrogate pairs.
        output += xml.slice(start, at) + '<!---->'
        start = cursor
      }
    } else if (
      elementProperty(node as Element, 'localName') === 'template' &&
      elementProperty(node as Element, 'namespaceURI') ===
        'http://www.w3.org/1999/xhtml'
    ) {
      // The contents are serialized here but are not DOM children.
      walkers.push(
        walk(Reflect.get(HTMLTemplateElement.prototype, 'content', node)),
      )
    }
  }
  return start && !xml.includes('<!--', cursor)
    ? output + xml.slice(start)
    : xml
}

export async function svgToDataURL(
  svg: SVGElement,
  transform?: (svg: SVGElement) => SVGElement | undefined,
): Promise<string> {
  return Promise.resolve()
    .then(() => serializeSnapshot(transform?.(svg) || svg))
    .then((xml) =>
      // DOM strings can contain a split surrogate (for example after slicing
      // an emoji). Match valid pairs first. Keep stripping C0 controls as
      // before and replace other characters forbidden by XML 1.0.
      xml.replace(
        // eslint-disable-next-line no-control-regex
        /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/g,
        (value) => {
          if (value.length === 2) return value
          return value.charCodeAt(0) < 32 ? '' : '\uFFFD'
        },
      ),
    )
    .then(encodeURIComponent)
    .then((html) => `data:image/svg+xml;charset=utf-8,${html}`)
}

function preserveInlineInsetOrder(svg: SVGElement) {
  const inset =
    /^(?:top|right|bottom|left|inset(?:-(?:block|inline)(?:-(?:start|end))?)?)$/
  const owner = readDOMProperty(svg, 'ownerDocument')
  const probe = readDocumentMethod(owner, 'createElementNS')(
    'http://www.w3.org/1999/xhtml',
    'div',
  ).style
  const nodes = readDOMMethod(svg, 'querySelectorAll')('[style*="inset-" i]')
  copyDOMCollection(nodes).forEach((node) => {
    const element = node as HTMLElement | SVGElement
    const style = readDOMProperty(element, 'style')
    if (!style) return
    const getValue = readDOMMethod(style, 'getPropertyValue')
    if (
      getValue('inset') === 'auto' &&
      getValue('inset-block') === 'auto' &&
      getValue('inset-inline') === 'auto'
    )
      return
    const properties = copyDOMCollection(style)
    const insets = properties.filter((name) => inset.test(name))
    if (
      !insets.some((name) => name.startsWith('inset-')) ||
      !insets.some((name) => !name.startsWith('inset-'))
    )
      return
    const text = readDOMMethod(element, 'getAttribute')('style') || ''
    probe.cssText = text
    const replay = copyDOMCollection(probe).filter((name) => inset.test(name))
    if (insets.join() === replay.join()) return

    // CSSOM shorthand compression can move a physical inset before its
    // logical alias when the style attribute is reparsed. Retain CSSOM's
    // effective declaration order without dropping either declaration.
    const reset = properties.includes('all')
    const declarations = (reset ? properties : insets)
      .map((name) => {
        const priority = readDOMMethod(style, 'getPropertyPriority')(name)
        return `${CSS.escape(name)}:${getValue(name)}${priority ? ' !important' : ''};`
      })
      .join('')
    readDOMMethod(element, 'setAttribute')(
      'style',
      reset ? declarations : `${serializeStyle(style, text)};${declarations}`,
    )
  })
}

export async function nodeToDataURL(
  node: HTMLElement,
  width: number,
  height: number,
  ownerDocument: Document = readDOMProperty(node, 'ownerDocument'),
  clonedStyles = '',
  transform?: (svg: SVGElement) => SVGElement | undefined,
  preserveInsetOrder = false,
  sharePathStyles = false,
): Promise<string> {
  const xmlns = 'http://www.w3.org/2000/svg'
  const svg = readDocumentMethod(ownerDocument, 'createElementNS')(xmlns, 'svg')
  const foreignObject = readDocumentMethod(ownerDocument, 'createElementNS')(
    xmlns,
    'foreignObject',
  )

  readDOMMethod(svg, 'setAttribute')('width', `${width}`)
  readDOMMethod(svg, 'setAttribute')('height', `${height}`)
  readDOMMethod(svg, 'setAttribute')('viewBox', `0 0 ${width} ${height}`)

  readDOMMethod(foreignObject, 'setAttribute')('width', '100%')
  readDOMMethod(foreignObject, 'setAttribute')('height', '100%')
  readDOMMethod(foreignObject, 'setAttribute')('x', '0')
  readDOMMethod(foreignObject, 'setAttribute')('y', '0')
  readDOMMethod(foreignObject, 'setAttribute')(
    'externalResourcesRequired',
    'true',
  )

  if (clonedStyles) {
    const style = readDocumentMethod(ownerDocument, 'createElementNS')(
      xmlns,
      'style',
    )
    // First-layer important declarations protect private layout state from
    // author pseudo rules, without inserting children into the captured tree.
    writeDOMProperty(
      style,
      'textContent',
      `@layer ${uuid()} { ${clonedStyles} }`,
    )
    readDOMMethod(svg, 'append')(style)
  }
  readDOMMethod(svg, 'appendChild')(foreignObject)
  readDOMMethod(foreignObject, 'appendChild')(node)
  return svgToDataURL(svg, (input) => {
    const snapshot = transform?.(input) || input
    if (preserveInsetOrder) preserveInlineInsetOrder(snapshot)
    prepareSnapshotAttributes(snapshot)
    if (sharePathStyles) shareSVGPathStyles(snapshot, uuid)
    return snapshot
  })
}

export const isInstanceOfElement = <
  T extends typeof Element | typeof HTMLElement | typeof SVGImageElement,
>(
  node: Element | HTMLElement | SVGImageElement,
  instance: T,
): node is T['prototype'] => {
  if (node instanceof instance) return true

  const nodePrototype = Object.getPrototypeOf(node)

  if (nodePrototype === null) return false

  return (
    readDOMProperty(readDOMProperty(nodePrototype, 'constructor'), 'name') ===
      instance.name || isInstanceOfElement(nodePrototype, instance)
  )
}
