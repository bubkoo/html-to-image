import { elementProperty } from './style-parent.js'

// A self-hosted Reflect.get can itself cache a foreign DOM getter. Forward
// through a transparent proxy so that its property cache sees only the proxy.
// An explicit receiver preserves native accessors and existing proxy traps.
// The handler has no prototype or traps, and no proxy is retained after use.
const handler: ProxyHandler<object> = Object.freeze(Object.create(null))

export function readDOMProperty<T, K extends keyof T>(target: T, key: K): T[K] {
  // Array-like and prototype helpers also accept erased primitive values.
  // Box the lookup target while preserving the original accessor receiver;
  // nullish targets must still throw instead of becoming empty objects.
  const object = target == null ? target : Object(target)
  return Reflect.get(new Proxy(object as object, handler), key, target) as T[K]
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

// Keep selector overrides, including errors, unless the method is the form's
// own named control or RadioNodeList. Another field can also hide elements.
export function queryCaptureRoot<
  K extends 'matches' | 'querySelector' | 'querySelectorAll',
>(root: Element, key: K, selector: string): ReturnType<Element[K]> {
  let query = readDOMProperty(root, key)
  if (
    typeof query === 'object' &&
    query !== null &&
    elementProperty(root, 'localName') === 'form' &&
    elementProperty(root, 'namespaceURI') === 'http://www.w3.org/1999/xhtml'
  ) {
    const fields = Reflect.get(HTMLFormElement.prototype, 'elements', root)
    if (
      HTMLFormControlsCollection.prototype.namedItem.call(fields, key) === query
    )
      query = Element.prototype[key]
  }
  return Reflect.apply(query, root, [selector])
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
