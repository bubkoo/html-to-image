import { elementProperty, nodeProperty } from './style-parent.js'

// A self-hosted Reflect.get can itself cache a foreign DOM getter. Forward
// through a transparent proxy so that its property cache sees only the proxy.
// An explicit receiver preserves native accessors and existing proxy traps.
// The handler has no prototype or traps, and no proxy is retained after use.
const handler: ProxyHandler<object> = Object.freeze(Object.create(null))

// An HTML form exposes its named controls as virtual own properties. They
// have descriptors but are absent from ownKeys, unlike explicit overrides.
export function namedFormProperty(form: HTMLFormElement, key: string) {
  let fields: HTMLFormControlsCollection
  try {
    // Native metadata works across frames and cannot itself be shadowed
    // by controls named localName or namespaceURI.
    if (
      nodeProperty(form, 'nodeType') !== Node.ELEMENT_NODE ||
      elementProperty(form, 'localName') !== 'form' ||
      elementProperty(form, 'namespaceURI') !== 'http://www.w3.org/1999/xhtml'
    )
      return
    fields = Reflect.get(HTMLFormElement.prototype, 'elements', form)
  } catch {
    // Non-element objects and proxies retain their normal property access.
    return
  }
  const named = HTMLFormControlsCollection.prototype.namedItem.call(fields, key)
  // Named images can hide members even when absent from form.elements.
  const field =
    named ||
    HTMLCollection.prototype.namedItem.call(
      Element.prototype.getElementsByTagNameNS.call(
        form,
        'http://www.w3.org/1999/xhtml',
        'img',
      ),
      key,
    )
  // Reading the named property, even its descriptor, adds a past name that
  // can keep hiding the member after a hook renames a single control.
  if (field && !Reflect.ownKeys(form).includes(key)) return true
  // Chromium can prioritize a current field over an explicit getter. A
  // previously accessed field can also remain visible after being renamed.
  const descriptor = Object.getOwnPropertyDescriptor(form, key)
  if (
    descriptor?.value &&
    (field ? descriptor.value === field : !Reflect.ownKeys(form).includes(key))
  )
    return true
}

function readProperty<T, K extends keyof T>(
  target: T,
  key: K,
  lookup: T = target,
): T[K] {
  // Array-like and prototype helpers also accept erased primitive values.
  // Box the lookup target while preserving the original accessor receiver;
  // nullish targets must still throw instead of becoming empty objects.
  const object = lookup == null ? lookup : Object(lookup)
  return Reflect.get(new Proxy(object as object, handler), key, target) as T[K]
}

// Rules also expose style, but cannot have named controls. Keep their
// transparent reads free of element brand checks in stylesheet walks.
export function readRuleStyle(rule: CSSRule) {
  return readProperty(rule as CSSStyleRule, 'style')
}

export function readDOMProperty<T, K extends keyof T>(target: T, key: K): T[K] {
  // Skip only the named property. Use the actual prototype and receiver
  // so a customized form's inherited accessors keep their normal behavior.
  if (
    (key === 'style' ||
      key === 'tagName' ||
      key === 'childNodes' ||
      key === 'children' ||
      key === 'shadowRoot' ||
      key === 'ownerDocument' ||
      key === 'getAttribute' ||
      key === 'clientWidth' ||
      key === 'clientHeight' ||
      key === 'appendChild' ||
      key === 'insertBefore' ||
      key === 'firstChild') &&
    namedFormProperty(target as HTMLFormElement, key)
  )
    return readProperty(target, key, Object.getPrototypeOf(target))
  return readProperty(target, key)
}

// DOM collections can expose an iterator from their source realm. Indexing
// copies their contents without letting Array.from cache that foreign iterator.
export function copyDOMCollection<T>(arrayLike: ArrayLike<T>): T[] {
  const arr: T[] = []
  const source = arrayLike == null ? arrayLike : Object(arrayLike)
  const proxy = new Proxy(source as object, handler)
  const length = Reflect.get(proxy, 'length', arrayLike) as number
  for (let i = 0; i < length; i++) {
    arr.push(Reflect.get(proxy, i, arrayLike) as T)
  }
  return arr
}

// Named form controls can shadow querySelectorAll on the capture root.
export function queryElements(
  root: Element,
  selector: string,
): NodeListOf<Element> {
  return Reflect.apply(Element.prototype.querySelectorAll, root, [selector])
}

// A control named nodeType can hide the element type on a form. Keep the
// ordinary read so exclusion never uncovers an otherwise hidden accessor.
export function canMatchSelector(node: Node) {
  const type: unknown = readDOMProperty(node, 'nodeType')
  return (
    type === Node.ELEMENT_NODE ||
    (typeof type === 'object' &&
      type !== null &&
      namedFormProperty(node as HTMLFormElement, 'nodeType'))
  )
}

// Keep overrides, including errors. A form's named images may hide
// methods without appearing in its controls collection.
function captureRootMethod<
  K extends
    'matches' | 'querySelector' | 'querySelectorAll' | 'getBoundingClientRect',
>(root: Element, key: K): Element[K] {
  const method = readDOMProperty(root, key)
  if (
    typeof method === 'object' &&
    method !== null &&
    namedFormProperty(root as HTMLFormElement, key)
  )
    return Element.prototype[key]
  return method
}

export function queryCaptureRoot<
  K extends 'matches' | 'querySelector' | 'querySelectorAll',
>(root: Element, key: K, selector: string): ReturnType<Element[K]> {
  return Reflect.apply(captureRootMethod(root, key), root, [selector])
}

export function forceFontLayout(root: Element) {
  Reflect.apply(captureRootMethod(root, 'getBoundingClientRect'), root, [])
}

// Resolve the method before evaluating arguments, then retain its receiver.
// Forwarding the original method type preserves DOM overloads.
export function readDOMMethod<
  K extends PropertyKey,
  T extends Record<K, (...args: never[]) => unknown>,
>(target: T, key: K): T[K] {
  const method = readDOMProperty(target, key) as (...args: unknown[]) => unknown
  return ((...args: unknown[]) =>
    Reflect.apply(method, target, args)) as unknown as T[K]
}

export function readOptionalDOMProperty<T extends object, K extends keyof T>(
  target: T,
  key: K,
): T[K]
export function readOptionalDOMProperty<T extends object, K extends keyof T>(
  target: T | null | undefined,
  key: K,
): T[K] | undefined
export function readOptionalDOMProperty<T extends object, K extends keyof T>(
  target: T | null | undefined,
  key: K,
): T[K] | undefined {
  return target == null ? undefined : readDOMProperty(target, key)
}

export function readOptionalDOMMethod<
  K extends PropertyKey,
  T extends Record<K, (...args: never[]) => unknown>,
>(target: T | null | undefined, key: K): T[K] | undefined {
  return target == null ? undefined : readDOMMethod(target, key)
}

// Keep the argument order of `key in target`; Reflect.has also leaves getters
// uncalled while checking inherited properties.
export function hasDOMProperty<T extends object, K extends PropertyKey>(
  key: K,
  target: T,
): target is T & Record<K, unknown> {
  return Reflect.has(new Proxy(target, handler), key)
}

export function writeDOMProperty<
  T extends object,
  K extends keyof T,
  V extends T[K],
>(target: T, key: K, value: V): V {
  // Preserve strict assignment failure and the RHS return value, even when a
  // native setter normalizes the value stored in the DOM.
  if (!Reflect.set(new Proxy(target, handler), key, value, target)) {
    throw new TypeError('Cannot assign a DOM property')
  }
  return value
}
