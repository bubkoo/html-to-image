import { readDOMMethod, readDOMProperty } from './dom.js'
import { readDocumentProperty } from './document.js'
import {
  elementProperty,
  elementStyle,
  getStyleParent,
  nodeProperty,
} from './style-parent.js'

interface EndMargins {
  positive: number
  negative: number
}

export interface NestedBlockSizePlan {
  readonly ends: WeakMap<Element, EndMargins | 'boxless'>
  readonly roots: WeakSet<Element>
}

const sizes = ['height', 'block-size']
const value = (style: CSSStyleDeclaration, name: string) =>
  readDOMMethod(style, 'getPropertyValue')(name)
const number = (style: CSSStyleDeclaration, name: string) =>
  parseFloat(value(style, name))

const noMargins: EndMargins = { positive: 0, negative: 0 }
const includeMargin = (margins: EndMargins, margin: number): EndMargins => ({
  positive: Math.max(margins.positive, margin),
  negative: Math.min(margins.negative, margin),
})

const textHasLine = (node: Node, parent: CSSStyleDeclaration) => {
  const text = nodeProperty(node, 'textContent') || ''
  return (
    /[^\t\n\f\r ]/.test(text) ||
    (text !== '' &&
      !['normal', 'nowrap'].includes(value(parent, 'white-space')))
  )
}

const afterBox = (
  node: Element,
  computed: (element: Element, pseudo?: string) => CSSStyleDeclaration,
) => !['none', 'normal'].includes(value(computed(node, '::after'), 'content'))

function metric<K extends 'offsetTop' | 'offsetHeight' | 'offsetParent'>(
  node: Element,
  name: K,
): HTMLElement[K] {
  return Reflect.apply(
    Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)!.get!,
    node,
    [],
  )
}

function observedEndMargin(
  source: HTMLElement,
  margins: EndMargins,
  plan: NestedBlockSizePlan,
  computed: (element: Element, pseudo?: string) => CSSStyleDeclaration,
) {
  // CSSOM can return the same used height for auto and for an author size,
  // including declarations in a closed slot. Verify the exposed flow gap.
  // Require a difference beyond the rounding of the three offset metrics.
  if (
    !Number.isInteger(margins.positive) ||
    !Number.isInteger(margins.negative) ||
    Math.max(margins.positive, -margins.negative) <= 3
  )
    return false
  const offsetParent = metric(source, 'offsetParent')
  if (!offsetParent) return false
  const bottom = metric(source, 'offsetTop') + metric(source, 'offsetHeight')
  let adjoining = margins
  const outerMargins: number[] = []
  let current: Element = source
  for (;;) {
    const parent = nodeProperty(current, 'parentElement')
    if (
      !parent ||
      elementProperty(parent, 'namespaceURI') !== 'http://www.w3.org/1999/xhtml'
    )
      return false
    const own = computed(current)
    const ownMargin = number(own, 'margin-bottom')
    const parentStyle = computed(parent)
    if (
      value(own, 'position') !== 'static' ||
      !Number.isInteger(ownMargin) ||
      !['block', 'flow-root'].includes(value(parentStyle, 'display')) ||
      value(parentStyle, 'writing-mode') !== 'horizontal-tb' ||
      ['column-count', 'column-width'].some(
        (name) => !['', 'auto'].includes(value(parentStyle, name)),
      )
    )
      return false
    if (ownMargin) {
      outerMargins.push(ownMargin)
      adjoining = includeMargin(adjoining, ownMargin)
    }
    // An inline box can be shifted within an anonymous line box even when
    // no end margin adjoins it. Only a normal block supplies this evidence.
    for (
      let next = nodeProperty(current, 'nextSibling');
      next;
      next = nodeProperty(next, 'nextSibling')
    ) {
      const type = nodeProperty(next, 'nodeType')
      if (type === Node.TEXT_NODE && textHasLine(next, parentStyle))
        return false
      if (type !== Node.ELEMENT_NODE) continue
      const following = next as Element
      const followingStyle = computed(following)
      const position = value(followingStyle, 'position')
      const display = value(followingStyle, 'display')
      if (display === 'none' || ['absolute', 'fixed'].includes(position))
        continue
      if (
        display !== 'block' ||
        position !== 'static' ||
        value(followingStyle, 'writing-mode') !== 'horizontal-tb' ||
        value(followingStyle, 'float') !== 'none' ||
        value(followingStyle, 'clear') !== 'none' ||
        elementProperty(following, 'namespaceURI') !==
          'http://www.w3.org/1999/xhtml' ||
        elementProperty(following, 'firstElementChild') ||
        !['none', 'normal'].includes(
          value(computed(following, '::before'), 'content'),
        ) ||
        metric(following, 'offsetHeight') === 0
      )
        return false
      const followingMargin = number(followingStyle, 'margin-top')
      if (!Number.isInteger(followingMargin)) return false
      const collapsed = includeMargin(adjoining, followingMargin)
      const gap = collapsed.positive + collapsed.negative
      const measuredGap = metric(following, 'offsetTop') - bottom
      // Each offset is rounded separately. Two rounded tops and a rounded
      // height can move an integer gap by one CSS pixel at fractional origins.
      if (
        metric(following, 'offsetParent') !== offsetParent ||
        Math.abs(measuredGap - gap) > 1
      )
        return false
      // A fixed height at any level can leave only the margins outside that
      // box adjoining. The measured gap must rule out every such cutoff.
      outerMargins.push(followingMargin)
      let outside = noMargins
      for (let i = outerMargins.length - 1; i >= 0; i -= 1) {
        outside = includeMargin(outside, outerMargins[i])
        if (Math.abs(gap - (outside.positive + outside.negative)) <= 3)
          return false
      }
      return true
    }
    if (
      plan.roots.has(parent) ||
      value(parentStyle, 'display') !== 'block' ||
      value(parentStyle, 'clear') !== 'none' ||
      value(parentStyle, 'float') !== 'none' ||
      value(parentStyle, 'contain') !== 'none' ||
      value(parentStyle, 'overflow-x') !== 'visible' ||
      value(parentStyle, 'overflow-y') !== 'visible' ||
      ['border-bottom-width', 'padding-bottom', 'min-height'].some(
        (name) => number(parentStyle, name) !== 0,
      ) ||
      afterBox(parent, computed) ||
      metric(parent, 'offsetParent') !== offsetParent ||
      metric(parent, 'offsetTop') + metric(parent, 'offsetHeight') !== bottom
    )
      return false
    current = parent
  }
}

function hasFollowingInlineBox(
  source: HTMLElement,
  computed: (element: Element, pseudo?: string) => CSSStyleDeclaration,
) {
  const parent = nodeProperty(source, 'parentElement')
  if (!parent) return false
  const style = computed(parent)
  if (!['block', 'flow-root'].includes(value(style, 'display'))) return false
  for (
    let next = nodeProperty(source, 'nextSibling');
    next;
    next = nodeProperty(next, 'nextSibling')
  ) {
    const type = nodeProperty(next, 'nodeType')
    if (type === Node.TEXT_NODE && textHasLine(next, style)) return true
    if (type !== Node.ELEMENT_NODE) continue
    const following = computed(next as Element)
    const display = value(following, 'display')
    if (
      display === 'none' ||
      ['absolute', 'fixed'].includes(value(following, 'position'))
    )
      continue
    return /^inline(?:$|[- ])/.test(display)
  }
  return false
}

/** A non-generating pseudo inherits the computed size before layout. */
function readAutoFromPseudo(
  source: HTMLElement,
  computed: (element: Element, pseudo?: string) => CSSStyleDeclaration,
) {
  try {
    const owner = nodeProperty(source, 'ownerDocument')!
    const view = readDocumentProperty(owner, 'defaultView') as
      (Window & typeof globalThis) | null
    if (!view) return false
    const sheets = readDocumentProperty(owner, 'adoptedStyleSheets')
    const Sheet = readDOMProperty(view, 'CSSStyleSheet')
    if (!sheets || !Sheet) return false
    const root = readDocumentProperty(owner, 'documentElement')
    const path: string[] = []
    for (
      let node: Element | null = source;
      node && node !== root;
      node = nodeProperty(node, 'parentElement')
    ) {
      if (!nodeProperty(node, 'parentElement')) return false
      let index = 1
      for (
        let sibling = elementProperty(node, 'previousElementSibling');
        sibling;
        sibling = elementProperty(sibling, 'previousElementSibling')
      )
        index += 1
      path.push(`:nth-child(${index})`)
    }
    const selector = [':root', ...path.reverse()].join(' > ')
    const sheet = new Sheet()
    const apply = (size: string) =>
      readDOMMethod(
        sheet,
        'replaceSync',
      )(
        `${selector}::after{height:${size}!important;block-size:${size}!important}`,
      )
    const testSize = (expected: string) => {
      const pseudo = computed(source, '::after')
      return (
        ['none', 'normal'].includes(value(pseudo, 'content')) &&
        sizes.every((name) => value(pseudo, name) === expected)
      )
    }
    apply('91px')
    const index = readDOMProperty(sheets, 'length')
    try {
      Reflect.apply(Array.prototype.push, sheets, [sheet])
      if (!testSize('91px')) return false
      apply('inherit')
      return testSize('auto')
    } finally {
      if (readDOMProperty(sheets, index) === sheet)
        Reflect.apply(Array.prototype.splice, sheets, [index, 1])
    }
  } catch {
    return false
  }
}

function canRestoreAuto(
  source: HTMLElement,
  margins: EndMargins,
  plan: NestedBlockSizePlan,
  computed: (element: Element, pseudo?: string) => CSSStyleDeclaration,
) {
  const map = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'computedStyleMap',
  )?.value as Element['computedStyleMap'] | undefined
  if (!map)
    return (
      observedEndMargin(source, margins, plan, computed) ||
      (hasFollowingInlineBox(source, computed) &&
        readAutoFromPseudo(source, computed))
    )
  try {
    const style = Reflect.apply(map, source, [])
    return sizes.every((name) => {
      const size = readDOMMethod(style, 'get')(name)
      return size && readDOMMethod(size, 'toString')() === 'auto'
    })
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
    if (type === Node.TEXT_NODE && textHasLine(child, style)) return
    if (type === Node.ELEMENT_NODE) {
      const end = ends.get(child as Element)
      if (end && end !== 'boxless') return child as Element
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
  const ownMargin = parseFloat(get('margin-bottom'))
  if (ownMargin) plan.ends.set(source, includeMargin(noMargins, ownMargin))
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
  const margins = plan.ends.get(child)
  if (
    !margins ||
    margins === 'boxless' ||
    afterBox(source, computed) ||
    !canRestoreAuto(source, margins, plan, computed)
  )
    return
  const target = elementStyle(copy)
  sizes.forEach((name) => {
    readDOMMethod(target, 'setProperty')(
      name,
      'auto',
      readDOMMethod(target, 'getPropertyPriority')(name),
    )
  })
  // Keep both signs for the next box even when their sum is zero.
  plan.ends.set(source, ownMargin ? includeMargin(margins, ownMargin) : margins)
}
