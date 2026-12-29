import {
  copyDOMCollection,
  hasDOMProperty,
  readDOMMethod,
  readDOMProperty,
  readRuleStyle,
} from './dom.js'
import { readDocumentProperty } from './document.js'
import {
  elementProperty,
  elementStyle,
  nodeProperty,
  nodeRoot,
} from './style-parent.js'

const paint = /^(?:background|border)(?:-|$)/

function declaresControlPaint(style: CSSStyleDeclaration, assigned = false) {
  const properties = assigned
    ? Array.from(
        { length: Reflect.get(CSSStyleDeclaration.prototype, 'length', style) },
        (_, i) => CSSStyleDeclaration.prototype.item.call(style, i),
      )
    : copyDOMCollection(style)
  return properties.some(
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

// Slot parents can have their own accessors. Inspect only platform state
// when deciding whether a direct child participates in bare distribution.
function bareSlot(slot: HTMLSlotElement) {
  const shadow = nodeProperty(slot, 'parentNode')
  return (
    shadow instanceof ShadowRoot &&
    Reflect.get(ShadowRoot.prototype, 'mode', shadow) === 'open' &&
    !Reflect.get(ShadowRoot.prototype, 'styleSheets', shadow).length &&
    !Reflect.get(ShadowRoot.prototype, 'adoptedStyleSheets', shadow)?.length
  )
}

function hasSolidBackground(style: CSSStyleDeclaration, cached: boolean) {
  // Read the actual declarations. A custom getter on the copy can
  // throw or hide an image that would trigger a new resource request.
  try {
    const get = CSSStyleDeclaration.prototype.getPropertyValue.bind(style)
    const color = get('background-color')
    // A positive alpha distinguishes authored paint from the transparent
    // native background. Even a non-black color can have zero alpha.
    return (
      (color.startsWith('rgb(') ||
        /^rgba\(\d+, \d+, \d+, 0\.0*[1-9]\d*\)$/.test(color)) &&
      get('background-image') === 'none' &&
      get('border-image-source') === 'none'
    )
  } catch {
    // Proxies may fail the native receiver check. Retain the old check
    // only for bars that already used these properties.
    return (
      cached &&
      readDOMProperty(style, 'backgroundColor').startsWith('rgb(') &&
      readDOMProperty(style, 'backgroundImage') === 'none' &&
      readDOMProperty(style, 'borderImageSource') === 'none'
    )
  }
}

export function restoreNativeProgressAppearance(
  source: HTMLProgressElement,
  style: CSSStyleDeclaration,
  cache: WeakMap<Document, string[] | null>,
) {
  const document = readDOMProperty(source, 'ownerDocument')
  const view = readDocumentProperty(document, 'defaultView')
  if (!view) return
  const navigator = readDOMProperty(view, 'navigator')
  if (
    !navigator ||
    !readDOMProperty(navigator, 'platform').startsWith('Mac') ||
    !/\b(?:Chrome|HeadlessChrome|Chromium)\//.test(
      readDOMProperty(navigator, 'userAgent'),
    )
  )
    return

  const slot = elementProperty(source, 'assignedSlot')
  // Assigned bars previously returned before these lookups. Avoid invoking
  // custom accessors while retaining them for ordinary and fallback bars.
  const position = slot
    ? Reflect.get(HTMLProgressElement.prototype, 'position', source)
    : readDOMProperty(source, 'position')
  if (
    position < 0 ||
    readDOMMethod(style, 'getPropertyValue')('appearance') !== 'auto' ||
    declaresControlPaint(elementStyle(source), !!slot) ||
    (slot
      ? Element.prototype.getAnimations.call(source)
      : readDOMMethod(source, 'getAnimations')()
    ).length
  )
    return

  // Slotted light DOM can still match document selectors. A fallback
  // control is only exposed to its shadow's styles or via a part.
  const root = nodeRoot(source)
  let fallback = false
  if (slot) {
    if (root !== document || !bareSlot(slot)) return
  } else if (root !== document) {
    if (
      !(root instanceof ShadowRoot) ||
      readDOMProperty(root, 'mode') !== 'open'
    )
      return
    const parent = readDOMProperty(source, 'parentNode')
    if (parent === root) {
      if (
        readDOMMethod(source, 'hasAttribute')('part') ||
        readDOMProperty(root, 'styleSheets').length ||
        readDOMProperty(root, 'adoptedStyleSheets')?.length
      )
        return
    } else {
      // cloneChildren already resolved the slot's assigned nodes.
      if (
        !(parent instanceof HTMLSlotElement) ||
        !bareSlot(parent) ||
        Element.prototype.hasAttribute.call(source, 'part')
      )
        return
      fallback = true
    }
  }

  // A hook can change document paint between siblings. Assigned bars
  // previously skipped the cache entirely, so do not read or seed it here.
  let selectors: string[] | null | undefined
  if (root !== document) selectors = []
  else if (!slot) selectors = cache.get(document)
  const cached = selectors !== undefined
  if (selectors === undefined) {
    try {
      selectors = authorPaintSelectors(document)
    } catch {
      // A stylesheet we cannot read may style the control.
      selectors = null
    }
    if (!slot) cache.set(document, selectors)
  }
  const matches =
    slot || fallback
      ? Element.prototype.matches
      : readDOMProperty(source, 'matches')
  if (
    !selectors ||
    selectors.some((selector) => {
      if (/:visited|:scope/.test(selector) || (slot && selector.includes('|')))
        return true
      try {
        return Reflect.apply(matches, source, [selector])
      } catch (error) {
        // A stylesheet can declare namespace prefixes that matches() cannot
        // resolve. Only recover from the native selector parser's rejection.
        if (
          !selector.includes('|') ||
          matches !== view.Element.prototype.matches ||
          !(error instanceof view.DOMException && error.name === 'SyntaxError')
        )
          throw error
        // Dropping the prefix from a simple compound only broadens it.
        // A non-match still rules out paint, e.g. svg|path on progress.
        // Keep the copy for lists with any possible or uncertain match.
        return selector.split(',').some((part) => {
          // CSS identifiers can contain non-ASCII spaces. Only skip the
          // normal space serialized after a comma.
          const simple = /^ ?[\w-]+\|([\w-]+(?:[.#][\w-]+)*)$/.exec(part)
          return !simple || Reflect.apply(matches, source, [simple[1]])
        })
      }
    })
  )
    return

  // Document selectors miss closed-slot styles even on the first bar.
  // A stylesheet can also load after the selector list was cached.
  // Native paint is transparent except under forced colors.
  if (root === document && !slot) {
    try {
      if (hasSolidBackground(style, cached)) {
        const forced = readDOMMethod(
          view,
          'matchMedia',
        )('(forced-colors: active)')
        if (readDOMProperty(forced, 'matches') === false) return
      }
    } catch {
      // Leave native paint alone if the style or media query is unavailable.
    }
  }

  // Blink disables native progress paint if its background or border is
  // authored, even when the declaration repeats a browser default.
  const remove = readDOMMethod(style, 'removeProperty')
  copyDOMCollection(style).forEach((property) => {
    if (paint.test(property)) remove(property)
  })
}
