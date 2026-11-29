/** Resolve platform metadata without HTML named-property lookups. */
export function nodeProperty<K extends keyof Node>(
  node: Node,
  key: K,
): Node[K] {
  const get = Object.getOwnPropertyDescriptor(Node.prototype, key)?.get
  return (get ? Reflect.apply(get, node, []) : undefined) as Node[K]
}

export function elementProperty<K extends keyof Element>(
  node: Element,
  key: K,
): Element[K] {
  const get = Object.getOwnPropertyDescriptor(Element.prototype, key)?.get
  return (get ? Reflect.apply(get, node, []) : undefined) as Element[K]
}

export function nodeRoot(node: Node): Node | undefined {
  const method = Object.getOwnPropertyDescriptor(
    Node.prototype,
    'getRootNode',
  )?.value
  return typeof method === 'function'
    ? (Reflect.apply(method, node, []) as Node)
    : undefined
}

export function elementStyle(node: HTMLElement): CSSStyleDeclaration {
  const get = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'style',
  )?.get
  return (get ? Reflect.apply(get, node, []) : undefined) as CSSStyleDeclaration
}

/** The layout/style parent includes a slot and a real ShadowRoot host. */
export function getStyleParent(node: Element): Element | null {
  const slot = elementProperty(node, 'assignedSlot')
  if (slot) return slot
  const parent = nodeProperty(node, 'parentElement')
  if (parent) return parent
  const root = nodeRoot(node)
  if (!root || nodeProperty(root, 'nodeType') !== Node.DOCUMENT_FRAGMENT_NODE)
    return null
  const get = Object.getOwnPropertyDescriptor(ShadowRoot.prototype, 'host')?.get
  try {
    return get ? (Reflect.apply(get, root, []) as Element) : null
  } catch {
    // An ordinary detached DocumentFragment is not a ShadowRoot.
    return null
  }
}
