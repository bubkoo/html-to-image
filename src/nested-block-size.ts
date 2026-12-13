import { copyDOMCollection, readDOMMethod, readDOMProperty } from './dom.js'
import { readDocumentProperty } from './document.js'
import {
  elementProperty,
  elementStyle,
  getStyleParent,
  nodeProperty,
  nodeRoot,
} from './style-parent.js'

export interface NestedBlockSizePlan {
  readonly ends: WeakMap<Element, 'adjoining' | 'boxless'>
  readonly sizingSelectors: WeakMap<Document, readonly string[] | null>
}

const sizes = ['height', 'block-size']
const value = (style: CSSStyleDeclaration, name: string) =>
  readDOMMethod(style, 'getPropertyValue')(name)
const hasConstrainingSize = (style: CSSStyleDeclaration) => {
  const get = readDOMMethod(style, 'getPropertyValue')
  return (
    Boolean(get('all')) ||
    sizes.some((name) => {
      const size = get(name)
      return Boolean(size && size !== 'auto')
    })
  )
}

function sizingSelectors(doc: Document): readonly string[] | null {
  const selectors: string[] = []
  const visited = new Set<CSSStyleSheet>()
  const visitRules = (rules: CSSRuleList, nested: boolean): boolean =>
    copyDOMCollection(rules).every((rule) => {
      const type = readDOMProperty(rule, 'type')
      if (type === CSSRule.IMPORT_RULE) {
        const sheet = readDOMProperty(rule as CSSImportRule, 'styleSheet')
        return Boolean(sheet && visitSheet(sheet))
      }
      if (type === CSSRule.KEYFRAMES_RULE) return true
      const declaration = readDOMProperty(rule as CSSStyleRule, 'style')
      if (declaration && hasConstrainingSize(declaration)) {
        if (nested || type !== CSSRule.STYLE_RULE) return false
        const selector = readDOMProperty(rule as CSSStyleRule, 'selectorText')
        selectors.push(selector)
      }
      const group = readDOMProperty(rule as CSSGroupingRule, 'cssRules')
      return (
        !group ||
        visitRules(
          group,
          nested ||
            type === CSSRule.STYLE_RULE ||
            readDOMProperty(rule as CSSScopeRule, 'start') !== undefined,
        )
      )
    })
  const visitSheet = (sheet: CSSStyleSheet): boolean => {
    if (visited.has(sheet)) return true
    visited.add(sheet)
    return visitRules(readDOMProperty(sheet, 'cssRules'), false)
  }
  try {
    const sheets = [
      ...copyDOMCollection(readDocumentProperty(doc, 'styleSheets')),
      ...copyDOMCollection(
        readDocumentProperty(doc, 'adoptedStyleSheets') || [],
      ),
    ]
    return sheets.every(visitSheet) ? selectors : null
  } catch {
    // CSSOM cannot read some cross-origin sheets. Their cascade is unknown.
    return null
  }
}

function computedAuto(
  source: HTMLElement,
  doc: Document,
  plan: NestedBlockSizePlan,
) {
  const map = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'computedStyleMap',
  )?.value as Element['computedStyleMap'] | undefined
  try {
    if (map) {
      const computed = Reflect.apply(map, source, [])
      return sizes.every((name) => {
        const size = readDOMMethod(computed, 'get')(name)
        return size && readDOMMethod(size, 'toString')() === 'auto'
      })
    }
    // Without Typed OM (Firefox), only infer the UA default when no author
    // sizing rule can apply. A declared size can equal the used auto size.
    const getAnimations = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'getAnimations',
    )?.value as Element['getAnimations'] | undefined
    if (
      nodeRoot(source) !== doc ||
      hasConstrainingSize(elementStyle(source)) ||
      !getAnimations ||
      Reflect.apply(getAnimations, source, []).length
    )
      return false
    if (!plan.sizingSelectors.has(doc))
      plan.sizingSelectors.set(doc, sizingSelectors(doc))
    return plan.sizingSelectors
      .get(doc)
      ?.every(
        (selector) =>
          !Reflect.apply(Element.prototype.matches, source, [selector]),
      )
  } catch {
    return false
  }
}

function adjoiningChild(
  source: HTMLElement,
  style: CSSStyleDeclaration,
  ends: NestedBlockSizePlan['ends'],
): Element | undefined {
  for (
    let child = nodeProperty(source, 'lastChild');
    child;
    child = nodeProperty(child, 'previousSibling')
  ) {
    const type = nodeProperty(child, 'nodeType')
    if (type === Node.TEXT_NODE) {
      const text = nodeProperty(child, 'textContent') || ''
      if (
        /[^\t\n\f\r ]/.test(text) ||
        (text && !['normal', 'nowrap'].includes(value(style, 'white-space')))
      )
        return
    } else if (type === Node.ELEMENT_NODE) {
      const end = ends.get(child as Element)
      if (end === 'adjoining') return child as Element
      if (end !== 'boxless') return
    }
  }
}

/** Keep source auto sizing where freezing it would trap an adjoining end margin. */
export function preserveNestedBlockSize(
  plan: NestedBlockSizePlan,
  source: HTMLElement,
  copy: HTMLElement,
  style: CSSStyleDeclaration,
) {
  if (
    elementProperty(source, 'namespaceURI') !== 'http://www.w3.org/1999/xhtml'
  )
    return
  const get = readDOMMethod(style, 'getPropertyValue')
  const display = get('display')
  const position = get('position')
  if (display === 'none' || ['absolute', 'fixed'].includes(position)) {
    plan.ends.set(source, 'boxless')
    return
  }
  if (
    !['block', 'flow-root'].includes(display) ||
    get('float') !== 'none' ||
    get('writing-mode') !== 'horizontal-tb' ||
    get('clear') !== 'none'
  )
    return

  // Reuse the style already read during child cloning. Most boxes have no
  // adjoining end at all and need no source layout or stylesheet reads.
  if (parseFloat(get('margin-bottom'))) plan.ends.set(source, 'adjoining')
  if (display !== 'block') return
  const child = adjoiningChild(source, style, plan.ends)
  if (!child) return

  const localName = elementProperty(source, 'localName')
  if (
    elementProperty(source, 'assignedSlot') ||
    elementProperty(source, 'shadowRoot') ||
    localName.includes('-') ||
    /^(html|body|fieldset|legend|button|details|summary|slot|iframe|marquee)$/.test(
      localName,
    ) ||
    ['overflow-x', 'overflow-y'].some((name) => get(name) !== 'visible') ||
    ['padding-bottom', 'border-bottom-width', 'min-height'].some(
      (name) => parseFloat(get(name)) !== 0,
    ) ||
    get('contain') !== 'none' ||
    !['', 'normal'].includes(get('container-type')) ||
    !['', 'visible'].includes(get('content-visibility')) ||
    !['', 'normal'].includes(get('align-content')) ||
    ['column-count', 'column-width'].some(
      (name) => !['', 'auto'].includes(get(name)),
    ) ||
    !['', 'none'].includes(get('column-span')) ||
    !(parseFloat(get('height')) > 0)
  )
    return

  const rects = Reflect.apply(Element.prototype.getClientRects, source, [])
  const childRects = Reflect.apply(Element.prototype.getClientRects, child, [])
  if (
    readDOMProperty(rects, 'length') !== 1 ||
    readDOMProperty(childRects, 'length') !== 1 ||
    readDOMProperty(readDOMProperty(rects, 0), 'bottom') !==
      readDOMProperty(readDOMProperty(childRects, 0), 'bottom')
  )
    return

  const doc = nodeProperty(source, 'ownerDocument')!
  const view = readDocumentProperty(doc, 'defaultView') || window
  const computed = readDOMMethod(view, 'getComputedStyle')
  let parent = getStyleParent(source)
  while (parent) {
    const parentDisplay = value(computed(parent), 'display')
    if (/^(inline-)?(flex|grid)$/.test(parentDisplay)) return
    if (parentDisplay !== 'contents') break
    parent = getStyleParent(parent)
  }
  const after = value(computed(source, '::after'), 'content')
  if (!['none', 'normal'].includes(after) || !computedAuto(source, doc, plan))
    return
  const target = elementStyle(copy)
  sizes.forEach((name) => {
    readDOMMethod(target, 'setProperty')(
      name,
      'auto',
      readDOMMethod(target, 'getPropertyPriority')(name),
    )
  })
  plan.ends.set(source, 'adjoining')
}
