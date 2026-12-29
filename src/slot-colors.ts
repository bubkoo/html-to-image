import { copyDOMCollection, queryElements, readDOMProperty } from './dom.js'
import {
  elementProperty,
  elementStyle,
  nodeProperty,
  nodeRoot,
} from './style-parent.js'
import { getTask } from './task.js'
import type { Options } from './types.js'

const html = 'http://www.w3.org/1999/xhtml'

// Accept a flat fallback rule that sets colors or hides the fallback with
// a single declaration. Keep nested rules and conditional values intact.
function fallbackRule(text: string) {
  const block = /^\s*slot\b[^{};@\\]*\{([^{}@\\]*)\}\s*$/i.exec(text)
  if (
    !block ||
    !/!\s*important/i.test(block[1]) ||
    /(?:var|url)\s*\(/i.test(text)
  )
    return

  const declarations = block[1].split(';').filter((value) => value.trim())
  const hidesContent =
    declarations.length === 1 &&
    /^\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0)\s*!\s*important\s*$/i.test(
      declarations[0],
    )
  if (
    !hidesContent &&
    (declarations.length > 2 ||
      !declarations.every((value) =>
        /^\s*(?:background-)?color\s*:/i.test(value),
      ))
  )
    return
  try {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(text)
    const rule = sheet.cssRules[0] as CSSStyleRule
    if (
      sheet.cssRules.length === 1 &&
      rule.style.length === declarations.length &&
      /^slot(?:\[name="[^"\\]+"\])? > (?:\*|[a-z][\w-]*)$/.test(
        rule.selectorText,
      )
    ) {
      const properties = (
        hidesContent
          ? ['display', 'visibility', 'opacity']
          : ['background-color', 'color']
      ).filter((name) => rule.style.getPropertyPriority(name) === 'important')
      if (properties.length)
        return { selector: rule.selectorText, properties, hidesContent }
    }
  } catch {
    // A constructable stylesheet is optional.
  }
}

// Match a single generated image, allowing color stops such as rgb(...).
// In a trailing counter(currentColor) the identifier is a name, not a color.
function isSingleGradient(content: string) {
  return (
    /\bcurrentcolor\b/i.test(content) &&
    /^(?:repeating-)?(?:linear|radial|conic)-gradient\((?:[^()"'\\]|\([^()"'\\]*\))*\)$/i.test(
      content,
    )
  )
}

// A flattened inner slot can also match an outer tree's fallback rule.
// Only protect real fallback children of a different open shadow tree.
function isNestedFallback(shadow: ShadowRoot, slot: Element, child: Element) {
  const owner = nodeRoot(slot)
  if (
    !owner ||
    owner === shadow ||
    nodeProperty(child, 'parentElement') !== slot ||
    nodeProperty(owner, 'ownerDocument') !==
      nodeProperty(shadow, 'ownerDocument')
  )
    return false

  try {
    const mode = Object.getOwnPropertyDescriptor(
      ShadowRoot.prototype,
      'mode',
    )!.get!
    return (
      Reflect.apply(mode, shadow, []) === 'open' &&
      Reflect.apply(mode, owner, []) === 'open' &&
      HTMLSlotElement.prototype.assignedNodes.call(slot).length === 0
    )
  } catch {
    // A slot can have moved to an ordinary document fragment during capture.
    return false
  }
}

// Flattening makes assigned content a child of the slot. Keep its copied
// styles without removing the rule from genuine fallback content.
export function protectAssignedStyles(
  shadow: ShadowRoot,
  root: HTMLElement,
  options: Options,
) {
  const task = getTask(options)
  if (
    !task ||
    options.onClone ||
    options.onCloneNode ||
    options.onImageErrorHandler ||
    options.includeStyleProperties ||
    options.stylePropertiesForNode ||
    options.plugins?.some(({ transformClone }) => transformClone)
  )
    return

  copyDOMCollection(queryElements(root, 'style')).forEach((sheet) => {
    const source = task.getCloneSource(sheet)
    if (
      !source ||
      nodeRoot(source) !== shadow ||
      sheet.hasAttribute('media') ||
      sheet.hasAttribute('type') ||
      task.disabledStyles.includes(sheet as HTMLElement)
    )
      return
    const rule = fallbackRule(sheet.textContent || '')
    if (!rule) return
    const { selector, properties } = rule

    copyDOMCollection(queryElements(root, selector)).forEach((copy) => {
      const parent = nodeProperty(copy, 'parentElement')
      const slot = parent && task.getCloneSource(parent)
      const original = task.getCloneSource(copy)
      if (
        !slot ||
        !original ||
        elementProperty(slot, 'localName') !== 'slot' ||
        elementProperty(slot, 'namespaceURI') !== html ||
        elementProperty(original, 'localName') !==
          elementProperty(copy, 'localName') ||
        elementProperty(original, 'namespaceURI') !== html ||
        elementProperty(copy, 'namespaceURI') !== html
      )
        return
      // The native assignedSlot already identifies an open slot. Do not
      // consult a user-defined shadow.mode for these newly handled rules.
      if (rule.hidesContent) {
        const assigned = elementProperty(original, 'assignedSlot')
        if (
          assigned !== slot &&
          (assigned !== null || !isNestedFallback(shadow, slot, original))
        )
          return
        const style = elementStyle(copy as HTMLElement)
        const name = properties[0]
        if (style.getPropertyValue(name) && !style.getPropertyPriority(name)) {
          task.slotPriorities ??= []
          task.slotPriorities.push([style, name])
        }
        return
      }
      const owner = nodeRoot(slot)
      if (
        !owner ||
        nodeProperty(owner, 'nodeType') !== Node.DOCUMENT_FRAGMENT_NODE ||
        readDOMProperty(owner as ShadowRoot, 'mode') !== 'open' ||
        nodeProperty(owner, 'ownerDocument') !==
          nodeProperty(shadow, 'ownerDocument') ||
        (elementProperty(original, 'assignedSlot') !== slot &&
          (owner === shadow ||
            nodeProperty(original, 'parentElement') !== slot))
      )
        return
      const style = elementStyle(copy as HTMLElement)
      properties.forEach((name) => {
        const value = style.getPropertyValue(name)
        if (!value || style.getPropertyPriority(name)) return

        // Firefox can keep currentColor unresolved in a generated gradient.
        // Keep the existing linear-gradient path. Check other images against
        // the complete set of copied stylesheets after assembly.
        if (name === 'color') {
          const content = style.getPropertyValue('content')
          if (!/^linear-gradient\([^"']*\bcurrentcolor\b/i.test(content)) {
            if (isSingleGradient(content)) {
              task.slotPriorities ??= []
              task.slotPriorities.push([style, name])
            }
            return
          }
        }
        style.setProperty(name, value, 'important')
      })
    })
  })
}
