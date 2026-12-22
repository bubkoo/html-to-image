import { copyDOMCollection, readDOMMethod, readDOMProperty } from './dom.js'
import { readDocumentProperty } from './document.js'
import { elementStyle, getStyleParent, nodeRoot } from './style-parent.js'
import { relativePaintRules } from './svg-relative-paint.js'

const htmlNamespace = 'http://www.w3.org/1999/xhtml'
const strokeColor = 'stroke-color'
const strokeProperties = [strokeColor]
const textClip = /(?:^|,)\s*text\s*(?:,|$)/

interface TextStrokeState {
  rules: WeakMap<Node, boolean>
  ancestors: WeakSet<Element>
}

function mayDeclareStrokeColor(root: Node, cache: WeakMap<Node, boolean>) {
  const cached = cache.get(root)
  if (cached !== undefined) return cached
  let declared = true
  try {
    const scope = root as Document | ShadowRoot
    const document = readDOMProperty(root, 'nodeType') === Node.DOCUMENT_NODE
    const sheets = document
      ? readDocumentProperty(scope as Document, 'styleSheets')
      : readDOMProperty(scope, 'styleSheets')
    const adopted = document
      ? readDocumentProperty(scope as Document, 'adoptedStyleSheets')
      : readDOMProperty(scope, 'adoptedStyleSheets')
    if (sheets) {
      declared = [
        ...copyDOMCollection(sheets),
        ...copyDOMCollection(adopted || []),
      ].some((sheet) => {
        if (readDOMProperty(sheet, 'disabled')) return false
        const rules = relativePaintRules(sheet, strokeProperties)
        return rules.unknown || rules.normal.length > 0
      })
    }
  } catch {
    // An unreadable sheet may provide an explicit transparent stroke.
  }
  cache.set(root, declared)
  return declared
}

export function restoreLegacyTextStroke(
  source: Element,
  style: CSSStyleDeclaration,
  state: TextStrokeState,
) {
  const inherited = state.ancestors.has(source)
  if (!inherited && readDOMProperty(source, 'namespaceURI') !== htmlNamespace)
    return
  const value = readDOMMethod(style, 'getPropertyValue')
  const color = value(strokeColor)
  if (
    (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') ||
    (!inherited &&
      !(parseFloat(value('-webkit-text-stroke-width')) > 0) &&
      !textClip.test(value('background-clip')) &&
      !textClip.test(value('-webkit-background-clip')))
  )
    return

  if (!inherited) {
    const ancestors: Element[] = []
    const getAnimations = readDOMProperty(Element.prototype, 'getAnimations')
    for (let node: Element | null = source; node; node = getStyleParent(node)) {
      if (state.ancestors.has(node)) break
      const root = nodeRoot(node)
      if (!root || mayDeclareStrokeColor(root, state.rules)) return
      const inline =
        readDOMProperty(node, 'namespaceURI') === htmlNamespace
          ? elementStyle(node as HTMLElement)
          : readDOMProperty(node as SVGElement, 'style')
      const authored =
        inline && readDOMMethod(inline, 'getPropertyValue')(strokeColor)
      if (authored && authored !== 'initial') return
      if (
        typeof getAnimations === 'function' &&
        Reflect.apply(getAnimations, node, []).length
      )
        return
      if (node !== source) ancestors.push(node)
    }
    ancestors.forEach((node) => state.ancestors.add(node))
  }

  // WebKit inherits the decision to use stroke-color. An explicit transparent
  // stroke can also change the glyph mask for a background clipped to text.
  readDOMMethod(style, 'setProperty')(strokeColor, 'initial')
}
