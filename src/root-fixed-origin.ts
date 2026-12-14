import { readDocumentProperty } from './document.js'
import { readDOMMethod, readDOMProperty } from './dom.js'
import { elementProperty, elementStyle, nodeProperty } from './style-parent.js'
import { getTask } from './task.js'
import type { Options } from './types.js'

const html = 'http://www.w3.org/1999/xhtml'

function isTranslation(style: CSSStyleDeclaration, allowTransform: boolean) {
  const value = readDOMMethod(style, 'getPropertyValue')
  const transform = value('transform')
  return (
    (transform === 'none' ||
      (allowTransform &&
        /^matrix\(1, 0, 0, 1, -?\d+, -?\d+\)$/.test(transform))) &&
    ['translate', 'rotate', 'scale', 'perspective', 'offset-path'].every(
      (name) => ['', 'none'].includes(value(name)),
    ) &&
    ['', 'normal', '1'].includes(value('zoom'))
  )
}

function pixelAligned(box: DOMRect) {
  return (['left', 'top', 'width', 'height'] as const).every((key) =>
    Number.isInteger(readDOMProperty(box, key)),
  )
}

export function externalFixedOffsets(
  root: HTMLElement,
  clone: HTMLElement,
  children: Element[],
  rootBox: DOMRect,
  options: Options,
) {
  // Layout coordinates alone lose the paint phase of a fractional origin.
  if (!pixelAligned(rootBox)) return
  if (
    options.onClone ||
    options.onCloneNode ||
    options.plugins?.some(({ transformClone }) => transformClone) ||
    Object.keys(options.style || {}).length ||
    options.width != null ||
    options.height != null ||
    readDOMProperty(root, 'scrollLeft') ||
    readDOMProperty(root, 'scrollTop')
  )
    return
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
      !isTranslation(computed(node), node !== root)
    )
      return
    if (node !== root) outside.add(node)
  }
  if (!outside.has(readDocumentProperty(owner, 'documentElement'))) return

  const offsets: { style: CSSStyleDeclaration; left: number; top: number }[] =
    []
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]
    const source = task.getCloneSource(child)
    if (
      !source ||
      nodeProperty(child, 'parentElement') !== clone ||
      nodeProperty(source, 'parentElement') !== root ||
      elementProperty(source, 'namespaceURI') !== html ||
      elementProperty(source, 'assignedSlot')
    )
      return
    const anchor = Reflect.apply(offsetParent, source, []) as Element | null
    if (anchor && !outside.has(anchor)) return

    const style = elementStyle(child as HTMLElement)
    const value = readDOMMethod(style, 'getPropertyValue')
    const animations = Element.prototype.getAnimations
    if (
      !isTranslation(style, false) ||
      !/^\d+(?:\.\d+)?px$/.test(value('width')) ||
      !/^\d+(?:\.\d+)?px$/.test(value('height')) ||
      (animations && Reflect.apply(animations, source, []).length)
    )
      return
    const boxes = Reflect.apply(
      Element.prototype.getClientRects,
      source,
      [],
    ) as DOMRectList
    if (readDOMProperty(boxes, 'length') !== 1) return
    const box = readDOMProperty(boxes, 0)
    if (
      !pixelAligned(box) ||
      !readDOMProperty(box, 'width') ||
      !readDOMProperty(box, 'height')
    )
      return
    const left =
      readDOMProperty(box, 'left') -
      readDOMProperty(rootBox, 'left') -
      parseFloat(value('margin-left'))
    const top =
      readDOMProperty(box, 'top') -
      readDOMProperty(rootBox, 'top') -
      parseFloat(value('margin-top'))
    if (!Number.isFinite(left) || !Number.isFinite(top)) return
    offsets.push({ style, left, top })
  }
  return offsets
}
