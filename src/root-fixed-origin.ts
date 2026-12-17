import { readDocumentProperty } from './document.js'
import { readDOMMethod, readDOMProperty } from './dom.js'
import { elementProperty, elementStyle, nodeProperty } from './style-parent.js'
import { getTask } from './task.js'
import type { Options } from './types.js'

const html = 'http://www.w3.org/1999/xhtml'
const geometry = ['left', 'top', 'width', 'height'] as const
const layoutUnitsPerPixel = 64

interface FixedBaseline {
  readonly layout: string
  readonly box: string
}

export interface FractionalFixedTransform {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface ExternalFixedHooks {
  readonly baseline: Map<Element, FixedBaseline>
  readonly fractional?: Map<string, FractionalFixedTransform>
  root?: { layout: string; sourceBox: string }
}

export function allowsExternalFixedOffsets(options: Options) {
  return !(
    options.plugins?.some(({ transformClone }) => transformClone) ||
    Object.keys(options.style || {}).length ||
    options.width != null ||
    options.height != null
  )
}

export function fixedOriginBox(node: Element) {
  const boxes = Reflect.apply(
    Element.prototype.getClientRects,
    node,
    [],
  ) as DOMRectList
  if (readDOMProperty(boxes, 'length') === 1) return readDOMProperty(boxes, 0)
}

export function fixedOriginBoxKey(box: DOMRect) {
  return geometry.map((key) => readDOMProperty(box, key)).join(',')
}

function elementPath(root: Element, target: Element): string {
  const path: number[] = []
  let node: Element | null = target
  while (node && node !== root) {
    const parent: Element | null = nodeProperty(node, 'parentElement')
    if (!parent) return ''
    const children: HTMLCollection = elementProperty(parent, 'children')
    let index = -1
    for (let i = 0; i < readDOMProperty(children, 'length'); i += 1)
      if (readDOMProperty(children, i) === node) {
        index = i
        break
      }
    if (index < 0) return ''
    path.unshift(index)
    node = parent
  }
  return node === root ? path.join('.') : ''
}

// Keep declaration order and priority, including competing logical aliases.
// Color-only callbacks can finish without changing the coordinate baseline.
export function fixedLayoutKey(style: CSSStyleDeclaration) {
  const order: string[] = []
  const item = readDOMMethod(style, 'item')
  const value = readDOMMethod(style, 'getPropertyValue')
  const priority = readDOMMethod(style, 'getPropertyPriority')
  const length = readDOMProperty(style, 'length')
  for (let i = 0; i < length; i += 1) {
    const name = item(i)
    if (name === 'color' || name === 'background-color') continue
    order.push(name, value(name), priority(name))
  }
  return JSON.stringify(order)
}

export function rememberFixedHookBaseline(
  plan: ExternalFixedHooks,
  source: HTMLElement,
  copy: HTMLElement,
) {
  if (
    elementProperty(copy, 'namespaceURI') !== html ||
    elementProperty(source, 'namespaceURI') !== html
  )
    return
  const style = elementStyle(copy)
  if (readDOMMethod(style, 'getPropertyValue')('position') !== 'fixed') return
  const box = fixedOriginBox(source)
  if (box)
    plan.baseline.set(copy, {
      layout: fixedLayoutKey(style),
      box: fixedOriginBoxKey(box),
    })
}

function translationOnGrid(
  style: CSSStyleDeclaration,
  allowTransform: boolean,
  unitsPerPixel = 1,
  allowFractional = false,
): [number, number] | undefined {
  const value = readDOMMethod(style, 'getPropertyValue')
  if (
    ['translate', 'rotate', 'scale', 'perspective', 'offset-path'].some(
      (name) => !['', 'none'].includes(value(name)),
    ) ||
    !['', 'normal', '1'].includes(value('zoom'))
  )
    return

  const transform = value('transform')
  if (transform === 'none') return [0, 0]
  if (!allowTransform) return
  const match =
    /^matrix\(1, 0, 0, 1, (-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\)$/.exec(
      transform,
    )
  if (!match) return
  const translation: [number, number] = [Number(match[1]), Number(match[2])]
  if (
    allowFractional
      ? translation.every((axis) =>
          Number.isInteger(axis * unitsPerPixel),
        )
      : translation.every(Number.isInteger)
  )
    return translation
}

function matchesFractionalTranslation(
  source: Element,
  copy: Element,
  [x, y]: [number, number],
) {
  const computedMap = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'computedStyleMap',
  )?.value as Element['computedStyleMap'] | undefined
  const inlineMap = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'attributeStyleMap',
  )?.get
  if (!computedMap || !inlineMap || typeof CSSTransformValue !== 'function')
    return false
  try {
    const sourceStyle = Reflect.apply(
      computedMap,
      source,
      [],
    ) as StylePropertyMapReadOnly
    const cloneStyle = Reflect.apply(inlineMap, copy, []) as StylePropertyMap
    const toMatrix = readDOMProperty(CSSTransformValue.prototype, 'toMatrix')
    return [sourceStyle, cloneStyle].every((style) => {
      const transform = readDOMMethod(style, 'get')('transform')
      const matrix = Reflect.apply(toMatrix, transform, []) as DOMMatrix
      return (
        readDOMProperty(matrix, 'is2D') &&
        readDOMProperty(matrix, 'a') === 1 &&
        readDOMProperty(matrix, 'b') === 0 &&
        readDOMProperty(matrix, 'c') === 0 &&
        readDOMProperty(matrix, 'd') === 1 &&
        readDOMProperty(matrix, 'e') === x &&
        readDOMProperty(matrix, 'f') === y
      )
    })
  } catch {
    return false
  }
}

function pixelAligned(box: DOMRect) {
  return geometry.every((key) => Number.isInteger(readDOMProperty(box, key)))
}

function keepsLocalFixedAnchor(
  source: CSSStyleDeclaration,
  copy: CSSStyleDeclaration,
) {
  const original = readDOMMethod(source, 'getPropertyValue')
  const value = readDOMMethod(copy, 'getPropertyValue')
  const transform = value('transform')
  return (
    original('position') === 'absolute' &&
    value('position') === 'absolute' &&
    value('overflow-x') === 'visible' &&
    value('overflow-y') === 'visible' &&
    transform !== 'none' &&
    original('transform') === transform &&
    translationOnGrid(copy, true) &&
    geometry.every((name) => {
      const length = value(name)
      return /^-?\d+px$/.test(length) && length === original(name)
    })
  )
}

export function externalFixedOffsets(
  root: HTMLElement,
  clone: HTMLElement,
  children: Element[],
  rootBox: DOMRect,
  options: Options,
  baseline?: ReadonlyMap<Element, FixedBaseline>,
  fractional?: Map<string, FractionalFixedTransform>,
) {
  // Layout coordinates alone lose the paint phase of a fractional origin.
  if (!pixelAligned(rootBox)) return
  if (
    ((options.onClone || options.onCloneNode) && !baseline) ||
    !allowsExternalFixedOffsets(options) ||
    readDOMProperty(root, 'scrollLeft') ||
    readDOMProperty(root, 'scrollTop')
  )
    return
  if (baseline && baseline.size !== children.length) return
  const task = getTask(options)
  const offsetParent = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'offsetParent',
  )?.get
  if (!task || !offsetParent) return
  const owner = nodeProperty(root, 'ownerDocument')!
  const view = readDocumentProperty(owner, 'defaultView')
  if (!view) return
  const computed = readDOMMethod(view, 'getComputedStyle')
  const outside = new Set<Element>()
  for (
    let node: Element | null = root;
    node;
    node = nodeProperty(node, 'parentElement')
  ) {
    if (
      elementProperty(node, 'namespaceURI') !== html ||
      elementProperty(node, 'assignedSlot') ||
      !translationOnGrid(computed(node), node !== root)
    )
      return
    if (node !== root) outside.add(node)
  }
  if (!outside.has(readDocumentProperty(owner, 'documentElement'))) return

  const offsets: { style: CSSStyleDeclaration; left: number; top: number }[] = []
  const animations = Element.prototype.getAnimations
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]
    const source = task.getCloneSource(child)
    if (
      !source ||
      elementProperty(source, 'namespaceURI') !== html ||
      elementProperty(source, 'assignedSlot')
    )
      return
    const sourceParent = nodeProperty(source, 'parentElement')
    const copyParent = nodeProperty(child, 'parentElement')
    const anchor = Reflect.apply(offsetParent, source, []) as Element | null
    if (anchor && !outside.has(anchor)) {
      // A copied local containing block moves with the root. Its fixed child
      // keeps the original local insets when the wrapper's geometry survives.
      if (
        baseline ||
        options.filter ||
        anchor !== sourceParent ||
        !copyParent ||
        nodeProperty(anchor, 'parentElement') !== root ||
        nodeProperty(copyParent, 'parentElement') !== clone ||
        task.getCloneSource(copyParent) !== anchor ||
        elementProperty(anchor, 'namespaceURI') !== html ||
        elementProperty(anchor, 'assignedSlot') ||
        !keepsLocalFixedAnchor(
          computed(anchor),
          elementStyle(copyParent as HTMLElement),
        ) ||
        (animations &&
          [anchor, source].some(
            (node) => Reflect.apply(animations, node, []).length,
          ))
      )
        return
      continue
    }
    if (copyParent !== clone || sourceParent !== root) return

    const style = elementStyle(child as HTMLElement)
    const value = readDOMMethod(style, 'getPropertyValue')
    const original = baseline?.get(child)
    if (
      baseline &&
      (!original ||
        value('position') !== 'fixed' ||
        readDOMMethod(computed(source), 'getPropertyValue')('position') !==
          'fixed' ||
        original.layout !== fixedLayoutKey(style))
    )
      return
    const translation = translationOnGrid(
      style,
      true,
      layoutUnitsPerPixel,
      !!fractional,
    )
    const transform = value('transform')
    if (
      !translation ||
      (transform !== 'none' &&
        readDOMMethod(computed(source), 'getPropertyValue')('transform') !==
          transform) ||
      !/^\d+(?:\.\d+)?px$/.test(value('width')) ||
      !/^\d+(?:\.\d+)?px$/.test(value('height')) ||
      (animations && Reflect.apply(animations, source, []).length)
    )
      return
    const box = fixedOriginBox(source)
    if (
      !box ||
      !pixelAligned(box) ||
      !readDOMProperty(box, 'width') ||
      !readDOMProperty(box, 'height') ||
      (original && original.box !== fixedOriginBoxKey(box))
    )
      return
    // The source box already includes the node's own translation. Retain
    // the translated transform in the snapshot and rebase the original inset.
    const [translateX, translateY] = translation
    const left =
      readDOMProperty(box, 'left') -
      translateX -
      readDOMProperty(rootBox, 'left') -
      parseFloat(value('margin-left'))
    const top =
      readDOMProperty(box, 'top') -
      translateY -
      readDOMProperty(rootBox, 'top') -
      parseFloat(value('margin-top'))
    if (
      !Number.isFinite(left) ||
      !Number.isFinite(top) ||
      (translation.some((axis) => !Number.isInteger(axis)) &&
        (![left, top].every((axis) =>
          Number.isInteger(axis * layoutUnitsPerPixel),
        ) ||
          !matchesFractionalTranslation(source, child, translation)))
    )
      return
    offsets.push({ style, left, top })
    if (
      translation.some((axis) => !Number.isInteger(axis)) &&
      fractional
    ) {
      const path = elementPath(clone, child)
      if (!path) return
      fractional.set(path, {
        x: translateX,
        y: translateY,
        width: readDOMProperty(box, 'width'),
        height: readDOMProperty(box, 'height'),
      })
    }
  }
  return offsets
}
