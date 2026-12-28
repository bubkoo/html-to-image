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

// A fallback rule can set both colors. Only inspect flat declarations so
// conditional or nested rules cannot be mistaken for a simple slot rule.
function slotSelector(text: string) {
  const block = /^\s*slot\b[^{};@\\]*\{([^{}@\\]*)\}\s*$/i.exec(text)
  if (
    !block ||
    !/!\s*important/i.test(block[1]) ||
    /(?:var|url)\s*\(/i.test(text)
  )
    return

  const declarations = block[1].split(';').filter((value) => value.trim())
  if (
    declarations.length > 2 ||
    !declarations.every((value) => /^\s*(?:background-)?color\s*:/i.test(value))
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
      ) &&
      rule.style.getPropertyPriority('background-color') === 'important'
    )
      return rule.selectorText
  } catch {
    // A constructable stylesheet is optional.
  }
}

// A fallback selector cannot match light DOM, or another shadow's fallback.
// After flattening both can become children of a matching slot. Preserve the
// copied color only there. Other slots can still need the original rule.
export function protectAssignedColors(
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
    const selector = slotSelector(sheet.textContent || '')
    if (!selector) return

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
      const color = style.getPropertyValue('background-color')
      if (color && !style.getPropertyPriority('background-color'))
        style.setProperty('background-color', color, 'important')
    })
  })
}
