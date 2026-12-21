import {
  copyDOMCollection,
  hasDOMProperty,
  readDOMMethod,
  readDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readDocumentMethod, readDocumentProperty } from './document.js'
import { rewriteSVGStyleURLs } from './svg-style-imports.js'
import { uuid } from './util.js'

const ns = 'http://www.w3.org/2000/svg'

// This qualified native-reference capability is checked against HTTP paint
// controls in the browser regressions. A missing control is never a page result.
export async function detectSVGRelativePaintBase(
  document: Document,
  check: () => void,
): Promise<'page' | 'file' | undefined> {
  const view = readDocumentProperty(document, 'defaultView')
  if (
    !view ||
    readDOMProperty(view, 'innerWidth') < 20 ||
    readDOMProperty(view, 'innerHeight') < 20
  )
    return undefined
  const hostId = uuid(),
    localId = uuid(),
    missingId = uuid()
  const svg = readDocumentMethod(document, 'createElementNS')(ns, 'svg')
  readDOMMethod(svg, 'setAttribute')('width', '20')
  readDOMMethod(svg, 'setAttribute')('height', '20')
  writeDOMProperty(
    readDOMProperty(svg, 'style'),
    'cssText',
    'position:absolute!important;left:0!important;top:0!important;width:20px!important;height:20px!important',
  )
  const defs = readDocumentMethod(document, 'createElementNS')(ns, 'defs')
  const clip = (id: string) => {
    const node = readDocumentMethod(document, 'createElementNS')(ns, 'clipPath')
    readDOMMethod(node, 'setAttribute')('id', id)
    const rect = readDocumentMethod(document, 'createElementNS')(ns, 'rect')
    readDOMMethod(rect, 'setAttribute')('width', '10')
    readDOMMethod(rect, 'setAttribute')('height', '20')
    readDOMMethod(node, 'append')(rect)
    return node
  }
  // Duplicate only across the two documents: either native fragment scope must
  // clip the positive control to the same half rectangle.
  readDOMMethod(defs, 'append')(clip(hostId), clip(localId))
  readDOMMethod(svg, 'append')(defs)
  const xmlDocument = readDOMMethod(
    readDocumentProperty(document, 'implementation'),
    'createDocument',
  )(ns, 'svg')
  const xmlRoot = readDocumentProperty(xmlDocument, 'documentElement')
  const localDefs = readDocumentMethod(xmlDocument, 'createElementNS')(
    ns,
    'defs',
  )
  readDOMMethod(
    localDefs,
    'append',
  )(readDocumentMethod(xmlDocument, 'importNode')(clip(localId), true))
  readDOMMethod(xmlRoot, 'append')(localDefs)
  const base = readDocumentProperty(document, 'URL').split('#')[0]
  const targets = [base + '#' + hostId, '#' + localId, '#' + missingId, '']
  targets.forEach((target, index) => {
    const group = readDocumentMethod(xmlDocument, 'createElementNS')(ns, 'g')
    readDOMMethod(group, 'setAttribute')('id', `probe-${index}`)
    const rect = readDocumentMethod(xmlDocument, 'createElementNS')(ns, 'rect')
    readDOMMethod(rect, 'setAttribute')('width', '20')
    readDOMMethod(rect, 'setAttribute')('height', '20')
    readDOMMethod(rect, 'setAttribute')('fill', 'green')
    if (target)
      readDOMMethod(rect, 'setAttribute')(
        'clip-path',
        `url(${JSON.stringify(target)})`,
      )
    readDOMMethod(group, 'append')(rect)
    readDOMMethod(xmlRoot, 'append')(group)
  })
  const text = new XMLSerializer().serializeToString(xmlDocument)
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
  const uses = targets.map((_, index) => {
    const use = readDocumentMethod(document, 'createElementNS')(ns, 'use')
    readDOMMethod(use, 'setAttribute')('href', url + `#probe-${index}`)
    readDOMMethod(svg, 'append')(use)
    return use
  })
  try {
    readDOMMethod(
      readDocumentProperty(document, 'documentElement'),
      'append',
    )(svg)
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      check()
      uses.forEach((use) =>
        writeDOMProperty(readDOMProperty(use, 'style'), 'display', 'inline'),
      )
      const widths = uses.map((use) =>
        readDOMProperty(readDOMMethod(use, 'getBBox')(), 'width'),
      )
      const hits = uses.map((use) => {
        uses.forEach((other) => {
          writeDOMProperty(
            readDOMProperty(other, 'style'),
            'display',
            other === use ? 'inline' : 'none',
          )
        })
        return [5, 15].map(
          (x) =>
            readDocumentMethod(document, 'elementFromPoint')(x, 10) === use,
        )
      })
      if (
        widths.every((width) => width === 20) &&
        hits[1][0] &&
        !hits[1][1] &&
        hits[2].every(Boolean) &&
        hits[3].every(Boolean)
      ) {
        if (hits[0][0]) return hits[0][1] ? 'page' : 'file'
        return undefined
      }
      // Wait for a positive native clipping control, not a fixed paint delay.
      // eslint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
    check()
    return undefined
  } finally {
    uses.forEach((use) => readDOMMethod(use, 'removeAttribute')('href'))
    readDOMMethod(svg, 'remove')()
    URL.revokeObjectURL(url)
  }
}

export interface RelativePaintRules {
  normal: string[]
  important: string[]
  animated: string[]
  unknown: boolean
  transitions: boolean
}

// Return only source-free property names and flags. Do not retain a CSSRule, document or source node.
export function relativePaintRules(
  sheet?: CSSStyleSheet,
  paintProperties: readonly string[] = ['fill', 'stroke'],
): RelativePaintRules {
  const result: RelativePaintRules = {
    normal: [],
    important: [],
    animated: [],
    unknown: false,
    transitions: false,
  }
  if (!sheet) return result
  try {
    const pending = copyDOMCollection(readDOMProperty(sheet, 'cssRules')).map(
      (rule) => ({
        rule,
        animated: false,
      }),
    )
    const seen = new WeakSet<CSSRule>()
    while (pending.length) {
      const { rule, animated } = pending.pop()!
      if (seen.has(rule)) continue
      seen.add(rule)
      if (hasDOMProperty('style', rule)) {
        const style = readDOMProperty(rule as CSSStyleRule, 'style')
        copyDOMCollection(style).forEach((name) => {
          if (/^(?:-webkit-)?transition(?:-|$)/.test(name))
            result.transitions = true
          const properties =
            name === 'all'
              ? paintProperties
              : paintProperties.includes(name)
                ? [name]
                : []
          properties.forEach((property) => {
            if (!result.normal.includes(property)) result.normal.push(property)
            if (
              readDOMMethod(style, 'getPropertyPriority')(name) ===
                'important' &&
              !result.important.includes(property)
            )
              result.important.push(property)
            if (animated && !result.animated.includes(property))
              result.animated.push(property)
          })
        })
      }
      if (hasDOMProperty('cssRules', rule)) {
        const nextAnimated =
          animated || readDOMProperty(rule, 'type') === CSSRule.KEYFRAMES_RULE
        copyDOMCollection(
          readDOMProperty(rule as CSSGroupingRule, 'cssRules'),
        ).forEach((child) =>
          pending.push({ rule: child, animated: nextAnimated }),
        )
      }
      if (hasDOMProperty('styleSheet', rule)) result.unknown = true
    }
  } catch {
    result.unknown = true
  }
  return result
}

export interface RelativePaintChange {
  computed: string
  rebased: string
}

// Correct an attributable paint after native selector and cascade evaluation.
export function rebaseSVGRelativePaint(
  computed: string,
  measured: Element,
  original: Element,
  property: string,
  fileBase: () => string,
  rules: RelativePaintRules,
  inherited?: RelativePaintChange,
): string {
  if (
    (property !== 'fill' && property !== 'stroke') ||
    rules.unknown ||
    rules.transitions ||
    readDOMProperty(original, 'namespaceURI') !== ns
  )
    return computed
  const style = readDOMProperty(original as SVGElement, 'style')
  if (
    readDOMMethod(style, 'getPropertyValue')('all') ||
    copyDOMCollection(style).some((name) =>
      /^(?:-webkit-)?transition(?:-|$)/.test(name),
    )
  )
    return computed
  const inline = readDOMMethod(style, 'getPropertyValue')(property)
  const important =
    readDOMMethod(style, 'getPropertyPriority')(property) === 'important'
  if (
    inline
      ? !important &&
        (rules.important.includes(property) ||
          rules.animated.includes(property))
      : rules.normal.includes(property)
  )
    return computed
  const raw = inline || readDOMMethod(original, 'getAttribute')(property) || ''
  if (
    inherited &&
    computed === inherited.computed &&
    /^(?:inherit|unset)?$/i.test(raw.trim())
  )
    return inherited.rebased
  const values: string[] = [],
    marker = '__capture_paint_url__'
  const marked = rewriteSVGStyleURLs(raw, (value) => {
    values.push(value)
    return marker
  }).trim()
  const prefix = `url(${JSON.stringify(marker)})`
  if (
    values.length !== 1 ||
    !marked.startsWith(prefix) ||
    values[0].startsWith('#')
  )
    return computed
  const fallback = marked.slice(prefix.length).trim()
  if (
    /\\|\b(?:var|attr|env)\s*\(/i.test(fallback) ||
    fallback.includes('--') ||
    (fallback &&
      fallback.toLowerCase() !== 'none' &&
      !readDOMMethod(CSS, 'supports')('color', fallback)) ||
    !readDOMMethod(CSS, 'supports')(property, raw)
  )
    return computed
  try {
    const expected = new URL(values[0], readDOMProperty(measured, 'baseURI'))
      .href
    const desired = new URL(values[0], fileBase()).href
    if (expected === desired) return computed
    return rewriteSVGStyleURLs(computed, (value) =>
      value === expected ? desired : undefined,
    )
  } catch {
    return computed
  }
}
