import { readDOMProperty } from './dom.js'
import { readDocumentProperty } from './document.js'
import { nodeProperty, nodeRoot } from './style-parent.js'

interface Layers {
  text: string
  present: boolean
  anonymous: boolean
}

// Keep the CSSOM's escaped identifiers. A literal escaped brace is not the
// boundary of the layer block; no layer name is reconstructed from raw strings.
function layerHeader(text: string, delimiter: '{' | ';') {
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '\\') {
      i += 1
      continue
    }
    if (text[i] === delimiter) return text.slice(0, i).trim()
  }
}

/**
 * Snapshot only the source document's named-layer establishment order.
 * '' means capture-local layer envelopes already contain the relevant context.
 * undefined means external context cannot be safely reconstructed. The result
 * owns no source nodes, CSSRule objects, callbacks or resource declarations.
 */
export function getRootLayerContext(root: HTMLElement): string | undefined {
  try {
    const owner = nodeProperty(root, 'ownerDocument')
    if (!owner || nodeRoot(root) !== owner) return
    const stack = new Set<CSSStyleSheet>()
    const empty = (): Layers => ({ text: '', present: false, anonymous: false })
    const append = (target: Layers, value: Layers) => {
      target.text += value.text
      target.present ||= value.present
      target.anonymous ||= value.anonymous
    }
    const rules = (list: CSSRuleList): Layers | undefined => {
      const result = empty()
      for (let i = 0; i < readDOMProperty(list, 'length'); i += 1) {
        const rule = readDOMProperty(list, i)
        const cssText = readDOMProperty(rule, 'cssText')
        const children = readDOMProperty(rule as CSSGroupingRule, 'cssRules')
        if (/^@layer(?:\s|\{)/i.test(cssText)) {
          if (children) {
            const header = layerHeader(cssText, '{')
            const nested = rules(children)
            if (!header || !nested) return
            append(result, {
              text: `${header}{${nested.text}}`,
              present: true,
              anonymous:
                header.slice('@layer'.length).trim() === '' || nested.anonymous,
            })
          } else {
            const header = layerHeader(cssText, ';')
            if (!header || !header.slice('@layer'.length).trim()) return
            append(result, {
              text: header + ';',
              present: true,
              anonymous: false,
            })
          }
          continue
        }
        if (readDOMProperty(rule, 'type') === CSSRule.IMPORT_RULE) {
          const imported = rule as CSSImportRule
          const layerName = readDOMProperty(imported, 'layerName')
          // Layer imports can establish a layer even when loading fails. Do not
          // infer that context from a missing sheet or guess an anonymous name.
          if (layerName !== null) return
          const child = readDOMProperty(imported, 'styleSheet')
          if (!child) return
          const nested = sheet(child)
          if (!nested) return
          if (
            nested.present &&
            readDOMProperty(imported, 'supportsText') !== null
          )
            return
          append(result, nested)
          continue
        }
        if (children) {
          const nested = rules(children)
          // Media/supports/container/etc. conditions may change whether their
          // layer exists. Layer-free ordinary groups need no primer at all.
          if (!nested || nested.present) return
        }
      }
      return result
    }
    const sheet = (value: CSSStyleSheet): Layers | undefined => {
      if (readDOMProperty(value, 'disabled')) return empty()
      if (stack.has(value)) return
      stack.add(value)
      try {
        const result = rules(readDOMProperty(value, 'cssRules'))
        if (!result) return
        const media = readDOMProperty(
          readDOMProperty(value, 'media'),
          'mediaText',
        )
          .trim()
          .toLowerCase()
        if (result.present && media && media !== 'all') return
        return result
      } finally {
        stack.delete(value)
      }
    }
    const declared = readDocumentProperty(owner, 'styleSheets')
    const adopted = readDocumentProperty(owner, 'adoptedStyleSheets') || []
    const sheets: CSSStyleSheet[] = []
    for (let i = 0; i < readDOMProperty(declared, 'length'); i += 1)
      sheets.push(readDOMProperty(declared, i))
    for (let i = 0; i < readDOMProperty(adopted, 'length'); i += 1)
      sheets.push(readDOMProperty(adopted, i))
    const result = empty()
    let external = false
    for (let i = 0; i < sheets.length; i += 1) {
      const value = sheets[i]
      const context = sheet(value)
      if (!context) return
      const node = readDOMProperty(value, 'ownerNode')
      const contains = Object.getOwnPropertyDescriptor(
        Node.prototype,
        'contains',
      )?.value
      if (typeof contains !== 'function') return
      if (context.present && (!node || !Reflect.apply(contains, root, [node])))
        external = true
      append(result, context)
    }
    if (!external) return ''
    if (result.anonymous) return
    return result.text
  } catch {
    // Includes opaque cross-origin sheets and unavailable CSSOM capabilities.
    return
  }
}
