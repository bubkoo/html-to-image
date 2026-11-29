import { readDOMMethod, readDOMProperty } from './dom.js'
import { readDocumentProperty } from './document.js'

function nodeValue<K extends 'parentElement' | 'nodeType' | 'ownerDocument'>(
  node: Node,
  key: K,
): Node[K] | undefined {
  const get = Object.getOwnPropertyDescriptor(Node.prototype, key)?.get
  return get ? (Reflect.apply(get, node, []) as Node[K]) : undefined
}

function elementValue<
  K extends 'namespaceURI' | 'localName' | 'assignedSlot' | 'clientWidth',
>(node: Element, key: K): Element[K] | undefined {
  const get = Object.getOwnPropertyDescriptor(Element.prototype, key)?.get
  return get ? (Reflect.apply(get, node, []) as Element[K]) : undefined
}

function rootNode(node: Node): Node | undefined {
  const method: unknown = Object.getOwnPropertyDescriptor(
    Node.prototype,
    'getRootNode',
  )?.value
  return typeof method === 'function'
    ? (Reflect.apply(method, node, []) as Node)
    : undefined
}

/**
 * Some engines resolve a fragmented block's height to its first fragment.
 * Only reconstruct the proven zero-edge, untransformed horizontal domain;
 * otherwise preserve the existing copy. Capture-root dimensions have a
 * separate viewport contract and are deliberately outside this correction.
 */
export function cloneFragmentedBlockSize(
  source: HTMLElement,
  copy: HTMLElement,
  sourceStyle: CSSStyleDeclaration,
  selected?: readonly string[],
  isRoot?: boolean,
) {
  if (isRoot) return
  const height = selected == null || selected.includes('height')
  const blockSize = selected == null || selected.includes('block-size')
  if (!height && !blockSize) return
  const value = (name: string) =>
    readDOMMethod(sourceStyle, 'getPropertyValue')(name)
  const localName = elementValue(source, 'localName')
  if (
    elementValue(source, 'namespaceURI') !== 'http://www.w3.org/1999/xhtml' ||
    !localName ||
    // Replaced elements and HTML internal content boxes cannot be inferred
    // from display:block alone. Ordinary section/p/div containers share the
    // same geometry guard; no fixture-specific tag is required.
    /^(html|body|fieldset|legend|button|details|summary|img|canvas|video|audio|iframe|embed|object|input|select|textarea)$/.test(
      localName,
    ) ||
    value('display') !== 'block' ||
    value('writing-mode') !== 'horizontal-tb' ||
    value('overflow-x') !== 'visible' ||
    value('overflow-y') !== 'visible' ||
    (value('box-decoration-break') || value('-webkit-box-decoration-break')) !==
      'slice' ||
    [
      'padding-top',
      'padding-bottom',
      'border-top-width',
      'border-bottom-width',
    ].some((name) => parseFloat(value(name)) !== 0)
  )
    return

  // Resolve caller-realm platform metadata, not an element's named properties.
  // A form field can shadow methods or even make parentElement point to a child.
  // These descriptors are resolved only when capturing, keeping Node imports
  // usable without DOM globals and avoiding cached source-realm functions.
  const getRects: unknown = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'getClientRects',
  )?.value
  if (typeof getRects !== 'function') return
  const rects = Reflect.apply(getRects, source, []) as DOMRectList
  if (readDOMProperty(rects, 'length') < 2) return
  const width = elementValue(source, 'clientWidth')
  if (width == null || width <= 0) return
  let total = 0
  for (let i = 0; i < readDOMProperty(rects, 'length'); i += 1) {
    const rect = readDOMProperty(rects, i)
    const fragmentHeight = readDOMProperty(rect, 'height')
    if (
      readDOMProperty(rect, 'width') !== width ||
      !Number.isFinite(fragmentHeight) ||
      fragmentHeight <= 0
    )
      return
    total += fragmentHeight
  }
  if (!Number.isFinite(total) || total === parseFloat(value('height'))) return

  let multiColumn = false
  let current: Element | null = source
  while (current) {
    const root = rootNode(current)
    if (
      elementValue(current, 'namespaceURI') !==
        'http://www.w3.org/1999/xhtml' ||
      // The measured reconstruction domain is light DOM. Do not infer the
      // absence of geometry in a slot/shadow path we have not established.
      elementValue(current, 'assignedSlot') !== null ||
      !root ||
      nodeValue(root, 'nodeType') !== Node.DOCUMENT_NODE
    )
      return
    const ownerDocument = nodeValue(current, 'ownerDocument')
    if (!ownerDocument) return
    const style =
      current === source
        ? sourceStyle
        : readDOMMethod(
            readDocumentProperty(ownerDocument, 'defaultView') || window,
            'getComputedStyle',
          )(current)
    const property = (name: string) =>
      readDOMMethod(style, 'getPropertyValue')(name)
    if (
      current !== source &&
      (!['', 'auto'].includes(property('column-count')) ||
        !['', 'auto'].includes(property('column-width')))
    )
      multiColumn = true
    if (
      [
        'transform',
        'scale',
        'rotate',
        'translate',
        'perspective',
        'offset-path',
      ].some((name) => !['', 'none'].includes(property(name))) ||
      !['', 'normal', '1'].includes(property('zoom'))
    )
      return
    current = nodeValue(current, 'parentElement') || null
  }
  if (!multiColumn) return
  const style = readDOMProperty(copy, 'style')
  if (height) readDOMMethod(style, 'setProperty')('height', `${total}px`)
  if (blockSize) readDOMMethod(style, 'setProperty')('block-size', `${total}px`)
}
