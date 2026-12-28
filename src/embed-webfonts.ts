import {
  copyDOMCollection,
  hasDOMProperty,
  readDOMMethod,
  readDOMProperty,
  readRuleStyle,
  readOptionalDOMMethod,
  writeDOMProperty,
} from './dom.js'
import {
  readDocumentMethod,
  readDocumentProperty,
  readOptionalDocumentProperty,
} from './document.js'
import type { Options } from './types.js'
import { getResourceLoader } from './dataurl.js'
import { embedResources } from './embed-resources.js'
import { getTask } from './task.js'
import { createInertStyleParser } from './svg-style-imports.js'
import { isInstanceOfElement, uuid } from './util.js'

interface FontRule {
  src: string
  cssText: string
  family: string
  baseURL: string
}

// Stable per-document names let getFontEmbedCSS() be reused for the same roots.
// Weak keys retain neither source documents nor response/configuration caches.
const documentFontNames = new WeakMap<Document, string>()

function fontFamilies(value: string): string[] {
  const result: string[] = []
  let quote = ''
  let start = 0
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i]
    if (char === '\\') i += 1
    else if (quote) {
      if (char === quote) quote = ''
    } else if (char === '"' || char === "'") quote = char
    else if (char === ',') {
      result.push(value.slice(start, i).trim())
      start = i + 1
    }
  }
  result.push(value.slice(start).trim())
  return result.filter(Boolean)
}

function normalizeFontFamily(font: string) {
  const raw = font.trim()
  const name = /^(["']).*\1$/.test(raw)
    ? raw.slice(1, -1)
    : raw.replace(/\s+/g, ' ')
  return name
    .replace(/\\([0-9a-f]{1,6}\s?|[\s\S])/gi, (_, escaped: string) => {
      const code = /^[0-9a-f]/i.test(escaped)
        ? parseInt(escaped, 16)
        : undefined
      if (code === undefined) return escaped
      return String.fromCodePoint(code > 0 && code <= 0x10ffff ? code : 0xfffd)
    })
    .toLowerCase()
}

function scopedFontName(document: Document, family: string) {
  let id = documentFontNames.get(document)
  if (!id) {
    id = uuid()
    documentFontNames.set(document, id)
  }
  // Encoding the family avoids retaining an ever-growing family-name cache.
  const encoded = Array.from(family, (char) =>
    char.codePointAt(0)!.toString(16),
  ).join('-')
  return `hti-font-${id}-${encoded}`
}

interface FontStyle {
  node: Element
  sheet: CSSStyleSheet
  baseURL: string
}

interface FontScope {
  source: Element
  nodes: Element[]
  styles: FontStyle[]
  used: Set<string>
  names: Map<string, string>
}

function collectFontScopes(node: Element, source: Element, options: Options) {
  const scopes = new Map<Document, FontScope>()
  const task = getTask(options)
  const addUsed = (scope: FontScope, value: string) => {
    fontFamilies(value).forEach((family) =>
      scope.used.add(normalizeFontFamily(family)),
    )
  }
  const visitStyleRules = (scope: FontScope, rules: CSSRuleList) => {
    copyDOMCollection(rules).forEach((rule) => {
      if (readDOMProperty(rule, 'type') === CSSRule.STYLE_RULE) {
        addUsed(
          scope,
          readDOMMethod(readRuleStyle(rule), 'getPropertyValue')('font-family'),
        )
      } else if (hasDOMProperty('cssRules', rule)) {
        visitStyleRules(
          scope,
          readDOMProperty(rule as CSSGroupingRule, 'cssRules'),
        )
      }
    })
  }
  const visit = (element: Element, inherited: Element) => {
    const original =
      task?.getCloneSource(element) ||
      (readDocumentProperty(
        readDOMProperty(element, 'ownerDocument'),
        'defaultView',
      )
        ? element
        : inherited)
    const document = readDOMProperty(original, 'ownerDocument')
    let scope = scopes.get(document)
    if (!scope) {
      scope = {
        source: original,
        nodes: [],
        styles: [],
        used: new Set(),
        names: new Map(),
      }
      scopes.set(document, scope)
    }
    scope.nodes.push(element)
    const inline = readOptionalDOMMethod(
      readDOMProperty(element as HTMLElement, 'style'),
      'getPropertyValue',
    )?.('font-family')
    const family =
      inline ||
      readDOMMethod(
        readDOMMethod(
          readDocumentProperty(
            readDOMProperty(element, 'ownerDocument'),
            'defaultView',
          ) || window,
          'getComputedStyle',
        )(element),
        'getPropertyValue',
      )('font-family')
    addUsed(scope, family)
    if (readDOMProperty(element, 'tagName').toLowerCase() === 'style') {
      const sheet = new CSSStyleSheet()
      readDOMMethod(
        sheet,
        'replaceSync',
      )(readDOMProperty(element, 'textContent') || '')
      scope.styles.push({
        node: element,
        sheet,
        baseURL: readDOMProperty(original, 'baseURI'),
      })
      visitStyleRules(scope, readDOMProperty(sheet, 'cssRules'))
    }
    copyDOMCollection(readDOMProperty(element, 'children')).forEach((child) =>
      visit(child, original),
    )
    if (readDOMProperty(element, 'shadowRoot')) {
      copyDOMCollection(
        readDOMProperty(readDOMProperty(element, 'shadowRoot')!, 'children'),
      ).forEach((child) => visit(child, original))
    }
    if (isInstanceOfElement(element, HTMLIFrameElement)) {
      let body: HTMLElement | null = null
      try {
        body =
          readOptionalDocumentProperty(
            readDOMProperty(element, 'contentDocument'),
            'body',
          ) || null
      } catch {
        // An inaccessible frame has no reachable font scope.
      }
      if (body) visit(body, body)
    }
  }
  visit(node, source)
  return Array.from(scopes.values())
}

// An imported sheet may inherit its parent's encoding. Recover only direct
// font declarations so we never follow new imports under a guessed encoding.
function directFontSources(style: HTMLStyleElement) {
  const sheet = readDOMProperty(style, 'sheet')
  const rules = sheet && copyDOMCollection(readDOMProperty(sheet, 'cssRules'))
  const sources = rules?.map((rule) =>
    readDOMProperty(rule, 'type') === CSSRule.FONT_FACE_RULE
      ? readDOMMethod(readRuleStyle(rule), 'getPropertyValue')('src')
      : '',
  )
  return sources?.length && sources.every(Boolean) ? sources : undefined
}

async function collectFontRules(scope: FontScope, options: Options) {
  const { source: node, styles: extra, used } = scope
  const ownerDocument = readDOMProperty(node, 'ownerDocument')
  const view = readDocumentProperty(ownerDocument, 'defaultView') as
    (Window & typeof globalThis) | null
  const loader = getResourceLoader(options)
  const rules: FontRule[] = []
  const visited = new Set<CSSStyleSheet>()
  const fetched = new Set<string>()
  let parseStyle: ReturnType<typeof createInertStyleParser> | undefined
  let filterFailure: { cause: unknown } | undefined

  const includeStylesheet = (href: string | null) => {
    if (!options.stylesheetFilter) return true
    getTask(options)?.check()
    try {
      return options.stylesheetFilter({ href }) !== false
    } catch (cause) {
      filterFailure = { cause }
      throw cause
    }
  }

  // Match the source window, which can be a different viewport from the copy.
  // Preserve collection when there is no browser context to evaluate a rule.
  const matchesMedia = (media: MediaList | string | null | undefined) => {
    if (!view || !media) return true
    try {
      const query =
        typeof media === 'string' ? media : readDOMProperty(media, 'mediaText')
      return (
        !query ||
        readDOMProperty(readDOMMethod(view, 'matchMedia')(query), 'matches')
      )
    } catch {
      return true
    }
  }
  const supportsCondition = (condition: string | null | undefined) => {
    if (!view || !condition) return true
    try {
      return readDOMMethod(readDOMProperty(view, 'CSS'), 'supports')(condition)
    } catch {
      return true
    }
  }

  const report = (url: string, error: unknown) => {
    getTask(options)?.check()
    // Caller error handling also applies to stylesheets discovered through imports.
    if (
      (filterFailure && Object.is(filterFailure.cause, error)) ||
      (error instanceof Error && error.name === 'ResourceResolverError')
    )
      throw error
    loader.reportFailure(url, 'stylesheet', error, 'omit')
  }

  const visitRules = async (
    items: CSSRuleList,
    baseURL: string,
    inert = false,
  ): Promise<void> => {
    for (let i = 0; i < readDOMProperty(items, 'length'); i += 1) {
      getTask(options)?.check()
      const rule = readDOMProperty(items, i)
      const type = readDOMProperty(rule, 'type')
      if (type === CSSRule.FONT_FACE_RULE) {
        const style = readRuleStyle(rule)
        const src = readDOMMethod(style, 'getPropertyValue')('src')
        if (src) {
          rules.push({
            src,
            cssText: readDOMProperty(rule, 'cssText'),
            family: normalizeFontFamily(
              readDOMMethod(style, 'getPropertyValue')('font-family'),
            ),
            baseURL,
          })
        }
      } else if (type === CSSRule.IMPORT_RULE) {
        const imported = rule as CSSImportRule
        if (
          !matchesMedia(readDOMProperty(imported, 'media')) ||
          !supportsCondition(readDOMProperty(imported, 'supportsText'))
        )
          continue
        // Some engines expose an empty placeholder sheet for inert imports.
        const sheet = !inert && readDOMProperty(imported, 'styleSheet')
        if (sheet) {
          // eslint-disable-next-line no-await-in-loop
          await visitSheet(sheet, baseURL)
        } else {
          const url = new URL(readDOMProperty(imported, 'href'), baseURL).href
          if (includeStylesheet(url)) {
            // eslint-disable-next-line no-await-in-loop
            await visitRemote(url)
          }
        }
      } else if (hasDOMProperty('cssRules', rule)) {
        if (
          (type === CSSRule.MEDIA_RULE &&
            !matchesMedia(readDOMProperty(rule as CSSMediaRule, 'media'))) ||
          (type === CSSRule.SUPPORTS_RULE &&
            !supportsCondition(
              readDOMProperty(rule as CSSSupportsRule, 'conditionText'),
            ))
        )
          continue
        // Grouping rules include @media, @supports and @layer.
        // eslint-disable-next-line no-await-in-loop
        await visitRules(
          readDOMProperty(rule as CSSGroupingRule, 'cssRules'),
          baseURL,
          inert,
        )
      }
    }
  }

  const visitRemote = async (url: string): Promise<void> => {
    if (fetched.has(url)) return
    fetched.add(url)
    try {
      const blob = await loader.load(url, 'stylesheet')
      const original = await blob.text()
      let css = original
      getTask(options)?.check()
      const responseURL = loader.responseURL(url, 'stylesheet')
      if (responseURL !== url && !includeStylesheet(responseURL)) return
      // Blob.text() always uses UTF-8. A legacy font name can decode as
      // valid UTF-8 too, so a replacement-character check alone won't work.
      const type = loader.stylesheetType(url) || ''
      const windows1252 =
        /^https?:/i.test(responseURL) &&
        (/^text\/css[ \t]*;[ \t]*charset=(?:windows-1252|"windows-1252")$/i.test(
          type,
        ) ||
          (/^text\/css$/i.test(type) &&
            /^@charset "([^"]*)";/.exec(css)?.[1].toLowerCase() ===
              'windows-1252'))
      let checkSources = false
      if (
        (css.startsWith('\ufffd\ufffd') || windows1252) &&
        !loader.isCustomResponse(url, 'stylesheet') &&
        blob.type.split(';')[0].trim().toLowerCase() === 'text/css'
      ) {
        try {
          const bytes = new Uint8Array(await blob.arrayBuffer())
          getTask(options)?.check()
          if (bytes[0] === 0xff && bytes[1] === 0xfe)
            css = new TextDecoder('utf-16le', { fatal: true }).decode(bytes)
          else if (bytes[0] === 0xfe && bytes[1] === 0xff)
            css = new TextDecoder('utf-16be', { fatal: true }).decode(bytes)
          else if (
            windows1252 &&
            !(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf)
          ) {
            css = new TextDecoder('windows-1252', { fatal: true }).decode(bytes)
            checkSources = true
          }
        } catch {
          // Keep the original text if the optional byte read or decode fails.
          getTask(options)?.check()
        }
      }
      parseStyle ||= createInertStyleParser(ownerDocument)
      const style = parseStyle(css)
      try {
        if (css !== original) {
          const sources = directFontSources(style)
          if (!sources) writeDOMProperty(style, 'textContent', original)
          else if (checkSources) {
            // Allow different families to match, but never rewrite an
            // import, URL or local() name based on the encoding.
            writeDOMProperty(style, 'textContent', original)
            const previous = directFontSources(style)
            if (
              previous?.length === sources.length &&
              sources.every((src, i) => previous[i] === src)
            )
              writeDOMProperty(style, 'textContent', css)
          }
        }
        const sheet = readDOMProperty(style, 'sheet')
        if (!sheet)
          throw new Error('Stylesheet parser did not create a CSS sheet')
        await visitRules(readDOMProperty(sheet, 'cssRules'), responseURL, true)
      } finally {
        readDOMMethod(style, 'remove')()
      }
    } catch (error) {
      report(url, error)
    }
  }

  const visitSheet = async (
    sheet: CSSStyleSheet,
    baseURL: string,
  ): Promise<void> => {
    if (visited.has(sheet) || !matchesMedia(readDOMProperty(sheet, 'media')))
      return
    visited.add(sheet)
    const href = readDOMProperty(sheet, 'href') ?? null
    if (!includeStylesheet(href)) return
    const base = href || baseURL
    let items: CSSRuleList
    try {
      items = readDOMProperty(sheet, 'cssRules')
    } catch (error) {
      if (href) await visitRemote(href)
      else report(base, error)
      return
    }
    await visitRules(items, base)
  }

  // Filters can observe (or reject) nested imports. Clone hooks can supply
  // replacement rules. Preserve caller-controlled discovery in both cases.
  const activeOnly =
    !options.stylesheetFilter &&
    !options.onClone &&
    !options.onCloneNode &&
    !options.onImageErrorHandler &&
    !options.plugins?.some(({ transformClone }) => transformClone)
  let hasRegisteredFamily: boolean | undefined
  const skipDisabled = (sheet: CSSStyleSheet, style?: Element) => {
    if (!activeOnly) return false
    try {
      // Constructable copies have lost the live style's disabled flag.
      const owner = style
        ? readDOMProperty(style as HTMLStyleElement, 'sheet')
        : sheet
      if (!owner || readDOMProperty(owner, 'disabled') !== true) return false
      if (hasRegisteredFamily == null) {
        // A separate FontFace may still use the disabled rule's font bytes.
        // FontFaceSet exposes family names but not their original sources.
        // Lowercasing alone cannot reproduce CSS family matching for all
        // Unicode names. Keep the old sources when matching is ambiguous.
        const plain = /^[ -~]*$/
        const simpleNames = Array.from(used).every((name) => plain.test(name))
        let found = false
        readDOMMethod(
          readDocumentProperty(ownerDocument, 'fonts'),
          'forEach',
        )((face) => {
          const name = normalizeFontFamily(readDOMProperty(face, 'family'))
          if (!simpleNames || !plain.test(name) || used.has(name)) found = true
        })
        hasRegisteredFamily = found
      }
      return !hasRegisteredFamily
    } catch {
      // An unavailable property on one sheet must not hide later sheets.
      return false
    }
  }

  const sheets = new Map<CSSStyleSheet, string>()
  const addSheet = (sheet: CSSStyleSheet) => {
    // Imported sheets can still apply via their active parent.
    if (!skipDisabled(sheet))
      sheets.set(sheet, readDocumentProperty(ownerDocument, 'baseURI'))
  }
  const collections = ['styleSheets', 'adoptedStyleSheets'] as const
  collections.forEach((property) => {
    try {
      const collection = readDocumentProperty(ownerDocument, property)
      if (collection) copyDOMCollection(collection).forEach(addSheet)
    } catch (error) {
      loader.reportFailure(
        readDocumentProperty(ownerDocument, 'baseURI'),
        'stylesheet',
        error,
        'omit',
        { prefix: `Unable to read document.${property}: ` },
      )
    }
  })
  // Shadow roots are flattened by the cloner; their rules belong to this document.
  const collectShadowSheets = (element: Element) => {
    const shadow = readDOMProperty(element, 'shadowRoot')
    if (shadow) {
      copyDOMCollection(
        readDOMProperty(shadow, 'adoptedStyleSheets') || [],
      ).forEach(addSheet)
      readDOMMethod(
        readDOMMethod(shadow, 'querySelectorAll')('style,link'),
        'forEach',
      )((element) => {
        const sheet = readDOMProperty(element as HTMLStyleElement, 'sheet')
        if (sheet) addSheet(sheet)
      })
      copyDOMCollection(readDOMProperty(shadow, 'children')).forEach(
        collectShadowSheets,
      )
    }
    copyDOMCollection(readDOMProperty(element, 'children')).forEach(
      collectShadowSheets,
    )
  }
  collectShadowSheets(node)
  extra.forEach(({ node, sheet, baseURL }) => {
    // Constructable copies do not retain the original style element's media.
    if (
      !skipDisabled(sheet, node) &&
      matchesMedia(readDOMMethod(node, 'getAttribute')('media'))
    )
      sheets.set(sheet, baseURL)
  })
  const collected = Array.from(sheets)
  for (let i = 0; i < collected.length; i += 1) {
    const [sheet, baseURL] = collected[i]
    // eslint-disable-next-line no-await-in-loop
    await visitSheet(sheet, baseURL)
  }
  return rules
}

async function prepareFontCSS(
  node: Element,
  options: Options,
  source: Element,
) {
  const scopes = collectFontScopes(node, source, options)
  const css = await Promise.all(
    scopes.map(async (scope) => {
      const rules = await collectFontRules(scope, options)
      const unique = new Set<string>()
      const used = rules.filter((rule) => {
        const identity = JSON.stringify([rule.cssText, rule.baseURL])
        if (!scope.used.has(rule.family) || unique.has(identity)) return false
        unique.add(identity)
        return true
      })
      return Promise.all(
        used.map((rule) => {
          let { cssText } = rule
          if (
            readDOMProperty(scope.source, 'ownerDocument') !==
            readDOMProperty(source, 'ownerDocument')
          ) {
            const name = scopedFontName(
              readDOMProperty(scope.source, 'ownerDocument'),
              rule.family,
            )
            scope.names.set(rule.family, name)
            const copy = new CSSStyleSheet()
            readDOMMethod(copy, 'replaceSync')(cssText)
            const descriptors = readDOMProperty(
              readDOMProperty(
                readDOMProperty(copy, 'cssRules'),
                0,
              ) as CSSFontFaceRule,
              'style',
            )
            // Firefox exposes read-only face descriptors; construct a new rule.
            const rest = copyDOMCollection(descriptors)
              .filter((property) => property !== 'font-family')
              .map(
                (property) =>
                  `${property}: ${readDOMMethod(descriptors, 'getPropertyValue')(property)};`,
              )
              .join(' ')
            cssText = `@font-face { font-family: ${name}; ${rest} }`
          }
          return embedResources(
            cssText,
            rule.baseURL,
            options,
            'font',
            rule.src,
          )
        }),
      )
    }),
  )
  return { cssText: css.map((rules) => rules.join('\n')).join('\n'), scopes }
}

function applyFontScopes(scopes: FontScope[]) {
  scopes.forEach((scope) => {
    const rename = (style: CSSStyleDeclaration) => {
      const value = readDOMMethod(style, 'getPropertyValue')('font-family')
      if (!value) return false
      let changed = false
      const names = fontFamilies(value).map((family) => {
        const name = scope.names.get(normalizeFontFamily(family))
        if (!name) return family
        changed = true
        return name
      })
      if (changed)
        readDOMMethod(style, 'setProperty')(
          'font-family',
          names.join(', '),
          readDOMMethod(style, 'getPropertyPriority')('font-family'),
        )
      return changed
    }
    scope.nodes.forEach((node) => {
      const style = readDOMProperty(node as HTMLElement, 'style')
      if (style) rename(style)
    })
    scope.styles.forEach(({ node, sheet }) => {
      const visit = (parent: CSSStyleSheet | CSSGroupingRule): boolean => {
        let changed = false
        for (
          let i =
            readDOMProperty(readDOMProperty(parent, 'cssRules'), 'length') - 1;
          i >= 0;
          i -= 1
        ) {
          const rule = readDOMProperty(readDOMProperty(parent, 'cssRules'), i)
          if (readDOMProperty(rule, 'type') === CSSRule.FONT_FACE_RULE) {
            // Only the embedded/explicit font CSS may supply faces in the copy.
            readDOMMethod(parent, 'deleteRule')(i)
            changed = true
          } else if (readDOMProperty(rule, 'type') === CSSRule.STYLE_RULE) {
            changed = rename(readRuleStyle(rule)) || changed
          } else if (hasDOMProperty('cssRules', rule)) {
            changed = visit(rule as CSSGroupingRule) || changed
          }
        }
        return changed
      }
      if (visit(sheet))
        writeDOMProperty(
          node,
          'textContent',
          copyDOMCollection(readDOMProperty(sheet, 'cssRules'))
            .map((rule) => readDOMProperty(rule, 'cssText'))
            .join('\n'),
        )
    })
  })
}

function declaredFontFamilies(cssText: string) {
  const sheet = new CSSStyleSheet()
  readDOMMethod(sheet, 'replaceSync')(cssText)
  const names = new Set<string>()
  const visit = (rules: CSSRuleList) => {
    copyDOMCollection(rules).forEach((rule) => {
      if (readDOMProperty(rule, 'type') === CSSRule.FONT_FACE_RULE) {
        names.add(
          normalizeFontFamily(
            readDOMMethod(readRuleStyle(rule), 'getPropertyValue')('font-family'),
          ),
        )
      } else if (hasDOMProperty('cssRules', rule)) {
        visit(readDOMProperty(rule as CSSGroupingRule, 'cssRules'))
      }
    })
  }
  visit(readDOMProperty(sheet, 'cssRules'))
  return names
}

export async function getWebFontCSS<T extends HTMLElement>(
  node: T,
  options: Options,
  styleSource: Element = node,
): Promise<string> {
  if (!readDOMProperty(node, 'ownerDocument'))
    throw new Error('Provided element is not within a Document')
  return (await prepareFontCSS(node, options, styleSource)).cssText
}

export function getSVGStyleFontCSS(
  families: readonly string[],
  loadedFamilies: readonly string[],
  source: Element,
  options: Options,
) {
  // Only source-page families that were already loaded may affect measurement.
  // Do not activate @font-face declarations supplied by fetched SVG content.
  const loaded = new Set(loadedFamilies.map(normalizeFontFamily))
  const document = readDOMMethod(
    readDocumentProperty(
      readDOMProperty(source, 'ownerDocument'),
      'implementation',
    ),
    'createHTMLDocument',
  )()
  const node = Reflect.apply(
    readDocumentProperty(document, 'createElement'),
    document,
    ['div'],
  ) as HTMLDivElement
  families.forEach((value) => {
    const used = fontFamilies(value).filter((name) =>
      loaded.has(normalizeFontFamily(name)),
    )
    if (used.length) {
      const span = Reflect.apply(
        readDocumentProperty(document, 'createElement'),
        document,
        ['span'],
      ) as HTMLSpanElement
      writeDOMProperty(
        readDOMProperty(span, 'style'),
        'fontFamily',
        used.join(', '),
      )
      readDOMMethod(node, 'append')(span)
    }
  })
  return readDOMProperty(node, 'childElementCount')
    ? getWebFontCSS(node, options, source)
    : Promise.resolve('')
}

export async function embedWebFonts<T extends HTMLElement>(
  clonedNode: T,
  options: Options,
  styleSource: Element = clonedNode,
) {
  if (options.skipFonts && options.fontEmbedCSS == null) return
  let cssText: string
  let scopes: FontScope[]
  if (options.fontEmbedCSS != null) {
    cssText = options.fontEmbedCSS
    const declared = declaredFontFamilies(cssText)
    scopes = collectFontScopes(clonedNode, styleSource, options)
    scopes.forEach((scope) => {
      if (
        readDOMProperty(scope.source, 'ownerDocument') ===
        readDOMProperty(styleSource, 'ownerDocument')
      )
        return
      scope.used.forEach((family) => {
        const name = scopedFontName(
          readDOMProperty(scope.source, 'ownerDocument'),
          family,
        )
        if (declared.has(normalizeFontFamily(name)))
          scope.names.set(family, name)
      })
    })
  } else {
    ;({ cssText, scopes } = await prepareFontCSS(
      clonedNode,
      options,
      styleSource,
    ))
  }
  getTask(options)?.check()
  applyFontScopes(scopes)
  if (cssText) {
    const style = readDocumentMethod(
      readDOMProperty(clonedNode, 'ownerDocument'),
      'createElement',
    )('style')
    writeDOMProperty(style, 'textContent', cssText)
    readDOMMethod(clonedNode, 'insertBefore')(
      style,
      readDOMProperty(clonedNode, 'firstChild'),
    )
  }
}
