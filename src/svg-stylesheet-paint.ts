import {
  copyDOMCollection,
  hasDOMProperty,
  readDOMMethod,
  readDOMProperty,
  readRuleStyle,
} from './dom.js'
import { readDocumentMethod, readDocumentProperty } from './document.js'
import { rewriteSVGStyleURLs } from './svg-style-imports.js'
import { uuid } from './util.js'

const ns = 'http://www.w3.org/2000/svg'
const indirect =
  /\b(?:var|attr|env)\s*\(|\b(?:inherit|initial|unset|revert(?:-layer)?)\b/i
const motion = /^(?:-webkit-)?(?:animation|transition)(?:-|$)/
const selector =
  /^(?:[a-z][\w-]*|\*)?(?:[.#][A-Za-z_][\w-]*|\[[A-Za-z_][\w-]*(?:[~|^$*]?=(?:"[^"\\]*"|'[^'\\]*'|[-\w]+))?(?:\s+[is])?\])*$/

interface PaintRule {
  selector: string
  fill?: string
  stroke?: string
}
export interface StylesheetPaintRules {
  unknown: boolean
  rules: PaintRule[]
}
function singleURL(value: string): string | undefined {
  const urls: string[] = [],
    marker = '__hti_stylesheet_paint__'
  const text = rewriteSVGStyleURLs(value, (url) => {
    urls.push(url)
    return marker
  }).trim()
  return urls.length === 1 && text === `url(${JSON.stringify(marker)})`
    ? urls[0]
    : undefined
}

// Only primitive selector/value data leaves the temporary measurement sheet.
export function stylesheetPaintRules(
  sheet: CSSStyleSheet,
): StylesheetPaintRules {
  const result: StylesheetPaintRules = { unknown: false, rules: [] }
  try {
    const rules = readDOMProperty(sheet, 'cssRules')
    for (let i = 0; i < readDOMProperty(rules, 'length'); i += 1) {
      const rule = readDOMProperty(rules, i) as CSSStyleRule
      const name = readDOMProperty(rule, 'selectorText')
      if (
        readDOMProperty(rule, 'type') !== CSSRule.STYLE_RULE ||
        !name ||
        !selector.test(name) ||
        name.includes('\\') ||
        (hasDOMProperty('cssRules', rule) &&
          readDOMProperty(
            readDOMProperty(
              rule as CSSStyleRule & { cssRules: CSSRuleList },
              'cssRules',
            ),
            'length',
          ))
      )
        return { unknown: true, rules: [] }
      const style = readRuleStyle(rule)
      const item: PaintRule = { selector: name }
      const names = copyDOMCollection(style)
      if (
        names.some((property) => property === 'all' || motion.test(property)) ||
        indirect.test(readDOMProperty(style, 'cssText'))
      )
        return { unknown: true, rules: [] }
      for (let p = 0; p < 2; p += 1) {
        const property = p ? 'stroke' : 'fill'
        const value = readDOMMethod(style, 'getPropertyValue')(property)
        if (!value) continue
        const uri = singleURL(value)
        if (
          !uri &&
          value !== 'none' &&
          !readDOMMethod(CSS, 'supports')('color', value)
        )
          return { unknown: true, rules: [] }
        if (
          readDOMMethod(style, 'getPropertyPriority')(property) === 'important'
        )
          item[property] = uri || value
      }
      result.rules.push(item)
    }
  } catch {
    return { unknown: true, rules: [] }
  }
  return result
}

/** Freeze a proven important fill winner; stroke has no measured capability. */
export function freezeStylesheetPaint(
  computed: string,
  measured: Element,
  original: Element,
  property: string,
  fileURL: string,
  rules: StylesheetPaintRules,
): string {
  if (
    property !== 'fill' ||
    rules.unknown ||
    readDOMProperty(original, 'namespaceURI') !== ns
  )
    return computed
  const style = readDOMProperty(original as SVGElement, 'style')
  if (
    readDOMMethod(style, 'getPropertyPriority')(property) === 'important' ||
    readDOMMethod(style, 'getPropertyValue')('all') ||
    copyDOMCollection(style).some((name) => motion.test(name)) ||
    indirect.test(readDOMProperty(style, 'cssText'))
  )
    return computed
  const value = singleURL(computed)
  if (!value) return computed
  try {
    const target = new URL(value)
    if (!target.hash) return computed
    const paintURL = target.href
    const documentURL = new URL(fileURL)
    target.hash = ''
    documentURL.hash = ''
    if (target.href === documentURL.href) return computed
    let matching = false
    for (let i = 0; i < rules.rules.length; i += 1) {
      const rule = rules.rules[i]
      const candidate = rule[property]
      if (candidate && readDOMMethod(measured, 'matches')(rule.selector)) {
        // Relative/fragment values, colors, and competing important URLs do
        // not prove that this exact URI is a stylesheet winner.
        if (new URL(candidate).href !== paintURL) return computed
        matching = true
      }
    }
    return matching ? 'none' : computed
  } catch {
    return computed
  }
}

/** Native file-CSS cross-document fill capability; no HTTP or source nodes. */
export async function detectStylesheetPaint(
  document: Document,
  check: () => void,
  signal?: AbortSignal,
): Promise<boolean | undefined> {
  const tile = 6
  const columns = 3
  const width = tile * columns
  const height = tile * 2
  const view = readDocumentProperty(document, 'defaultView')
  if (
    !view ||
    readDOMProperty(view, 'innerWidth') < width ||
    readDOMProperty(view, 'innerHeight') < height
  )
    return undefined
  const root = readDocumentMethod(document, 'createElementNS')(ns, 'svg')
  const uses: { use: SVGUseElement; x: number; y: number }[] = []
  let sourceURL: string | undefined, targetURL: string | undefined
  const release = () => {
    uses
      .splice(0)
      .forEach(({ use }) => readDOMMethod(use, 'removeAttribute')('href'))
    readDOMMethod(root, 'remove')()
    const urls = [sourceURL, targetURL]
    sourceURL = targetURL = undefined
    urls.forEach((url) => {
      if (url) URL.revokeObjectURL(url)
    })
  }
  try {
    if (signal?.aborted) throw signal.reason
    signal?.addEventListener('abort', release, { once: true })
    const local = uuid(),
      target = uuid(),
      missing = uuid()
    const names = Array.from({ length: 6 }, () => uuid())
    const pattern = (id: string) =>
      `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${tile}" height="${tile}"><rect width="${tile}" height="${tile}" fill="green"/></pattern>`
    targetURL = URL.createObjectURL(
      new Blob(
        [
          `<svg xmlns="${ns}"><defs>${pattern(target)}</defs><g id="${names[5]}"><rect width="${tile}" height="${tile}" fill="green"/></g></svg>`,
        ],
        { type: 'image/svg+xml' },
      ),
    )
    const values = [
      `url("${targetURL}#${target}")`,
      `url(#${local})`,
      'green',
      'none',
      `url("${targetURL}#${missing}") none`,
    ]
    const css = values
      .map((value, i) => `#${names[i]} rect{fill:${value}!important}`)
      .join('')
    sourceURL = URL.createObjectURL(
      new Blob(
        [
          `<svg xmlns="${ns}"><defs>${pattern(local)}</defs><style>${css}</style>${names
            .slice(0, 5)
            .map(
              (name, i) =>
                `<g id="${name}"><rect width="${tile}" height="${tile}" fill="${i === 1 || i === 2 ? 'none' : 'green'}"/></g>`,
            )
            .join('')}</svg>`,
        ],
        { type: 'image/svg+xml' },
      ),
    )
    readDOMMethod(root, 'setAttribute')('width', String(width))
    readDOMMethod(root, 'setAttribute')('height', String(height))
    readDOMMethod(root, 'setAttribute')(
      'style',
      'position:absolute!important;left:0!important;top:0!important',
    )
    const defs = readDocumentMethod(document, 'createElementNS')(ns, 'defs')
    readDOMMethod(defs, 'insertAdjacentHTML')('afterbegin', pattern(local))
    readDOMMethod(root, 'append')(defs)
    names.forEach((name, i) => {
      const use = readDocumentMethod(document, 'createElementNS')(ns, 'use')
      const x = (i % columns) * tile
      const y = Math.floor(i / columns) * tile
      readDOMMethod(use, 'setAttribute')('x', String(x))
      readDOMMethod(use, 'setAttribute')('y', String(y))
      readDOMMethod(use, 'setAttribute')(
        'href',
        (i === 5 ? targetURL : sourceURL) + '#' + name,
      )
      readDOMMethod(use, 'setAttribute')('pointer-events', 'visiblePainted')
      readDOMMethod(root, 'append')(use)
      uses.push({ use, x, y })
    })
    readDOMMethod(
      readDocumentProperty(document, 'documentElement'),
      'append',
    )(root)
    const deadline = Date.now() + 5000
    let previous: string | undefined
    while (Date.now() < deadline) {
      check()
      if (signal?.aborted) throw signal.reason
      const widths = uses.map(({ use }) =>
        readDOMProperty(readDOMMethod(use, 'getBBox')(), 'width'),
      )
      const hits = uses.map(({ use, x, y }) =>
        [1, 3, 5].map(
          (offset) =>
            readDocumentMethod(document, 'elementFromPoint')(
              x + offset,
              y + 3,
            ) === use,
        ),
      )
      const known =
        widths.every((width) => width === tile) &&
        [1, 2, 5].every((i) => hits[i].every(Boolean)) &&
        [3, 4].every((i) => hits[i].every((hit) => !hit))
      const state = JSON.stringify(hits)
      if (known && state === previous) {
        if (hits[0].every(Boolean)) return true
        if (hits[0].every((hit) => !hit)) return false
        return undefined
      }
      previous = known ? state : undefined
      // eslint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
    check()
    if (signal?.aborted) throw signal.reason
    return undefined
  } finally {
    signal?.removeEventListener('abort', release)
    release()
  }
}
