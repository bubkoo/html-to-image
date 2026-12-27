import {
  copyDOMCollection,
  hasDOMProperty,
  readDOMMethod,
  readDOMProperty,
  readRuleStyle,
} from './dom.js'
import { readDocumentProperty } from './document.js'
import { elementProperty, elementStyle, nodeRoot } from './style-parent.js'

const paint = /^(?:background|border)(?:-|$)/

function declaresControlPaint(style: CSSStyleDeclaration) {
  return copyDOMCollection(style).some(
    (property) => property === 'all' || paint.test(property),
  )
}

function authorPaintSelectors(document: Document): string[] | null {
  const sheets = [
    ...copyDOMCollection(readDocumentProperty(document, 'styleSheets')),
    ...copyDOMCollection(
      readDocumentProperty(document, 'adoptedStyleSheets') || [],
    ),
  ]
  const visited = new Set<CSSStyleSheet>()
  const selectors: string[] = []
  while (sheets.length) {
    const sheet = sheets.pop()!
    if (visited.has(sheet) || readDOMProperty(sheet, 'disabled')) continue
    visited.add(sheet)
    const rules = copyDOMCollection(readDOMProperty(sheet, 'cssRules'))
    while (rules.length) {
      const rule = rules.pop()!
      const type = readDOMProperty(rule, 'type')
      if (type === CSSRule.IMPORT_RULE) {
        const imported = readDOMProperty(rule as CSSImportRule, 'styleSheet')
        if (!imported) return null
        sheets.push(imported)
      } else if (type === CSSRule.STYLE_RULE) {
        const styleRule = rule as CSSStyleRule
        if (readDOMProperty(styleRule, 'cssRules')?.length) return null
        if (declaresControlPaint(readRuleStyle(styleRule))) {
          selectors.push(readDOMProperty(styleRule, 'selectorText'))
        }
      } else if (
        type !== CSSRule.KEYFRAMES_RULE &&
        hasDOMProperty('cssRules', rule)
      ) {
        // These groups do not change the selector's matching context.
        if (
          !/^@(?:media|supports|container|layer)\b/.test(
            readDOMProperty(rule, 'cssText'),
          )
        )
          return null
        rules.push(
          ...copyDOMCollection(
            readDOMProperty(rule as CSSGroupingRule, 'cssRules'),
          ),
        )
      }
    }
  }
  return selectors
}

export function restoreNativeProgressAppearance(
  source: HTMLProgressElement,
  style: CSSStyleDeclaration,
  cache: WeakMap<Document, string[] | null>,
) {
  const document = readDOMProperty(source, 'ownerDocument')
  const view = readDocumentProperty(document, 'defaultView')
  const navigator = view && readDOMProperty(view, 'navigator')
  if (
    !navigator ||
    !readDOMProperty(navigator, 'platform').startsWith('Mac') ||
    !/\b(?:Chrome|HeadlessChrome|Chromium)\//.test(
      readDOMProperty(navigator, 'userAgent'),
    ) ||
    elementProperty(source, 'assignedSlot') ||
    readDOMProperty(source, 'position') < 0 ||
    readDOMMethod(style, 'getPropertyValue')('appearance') !== 'auto' ||
    declaresControlPaint(elementStyle(source)) ||
    readDOMMethod(source, 'getAnimations')().length
  )
    return

  // Document selectors cannot reach an unexposed shadow child. A part or
  // shadow stylesheet can still opt the control out of native paint.
  const root = nodeRoot(source)
  if (
    root !== document &&
    (!(root instanceof ShadowRoot) ||
      readDOMProperty(root, 'mode') !== 'open' ||
      readDOMProperty(source, 'parentNode') !== root ||
      readDOMMethod(source, 'hasAttribute')('part') ||
      readDOMProperty(root, 'styleSheets').length ||
      readDOMProperty(root, 'adoptedStyleSheets')?.length)
  )
    return

  let selectors = root === document ? cache.get(document) : []
  if (selectors === undefined) {
    try {
      selectors = authorPaintSelectors(document)
    } catch {
      // A stylesheet we cannot read may style the control.
      selectors = null
    }
    cache.set(document, selectors)
  }
  const matches = readDOMMethod(source, 'matches')
  if (
    !selectors ||
    selectors.some(
      (selector) => /:visited|:scope/.test(selector) || matches(selector),
    )
  )
    return

  // Blink disables native progress paint if its background or border is
  // authored, even when the declaration repeats a browser default.
  const remove = readDOMMethod(style, 'removeProperty')
  copyDOMCollection(style).forEach((property) => {
    if (paint.test(property)) remove(property)
  })
}
