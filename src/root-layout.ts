import {
  copyDOMCollection,
  readDOMMethod,
  readDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readDocumentProperty } from './document.js'
import type { NestedBlockSizePlan } from './nested-block-size.js'
import type { DocumentViewport } from './document-viewport.js'
import type { Options } from './types.js'
import type { CanvasBackground } from './body-canvas-background.js'
import {
  allowsExternalFixedOffsets,
  externalFixedOffsets,
  fixedLayoutKey,
  fixedOriginBox,
  fixedOriginBoxKey,
  type ExternalFixedHooks,
  type FractionalFixedTransform,
} from './root-fixed-origin.js'
import {
  clearRootInsetProperties,
  prepareRetainedInsets,
  type RetainedInsetPlan,
} from './root-inset-cascade.js'
import {
  prepareContentVisibility,
  type ContentVisibilityPlan,
} from './content-visibility.js'
import {
  bindMarginStyle,
  bindMarginTarget,
  prepareMarginCascade,
  type MarginCascadePlan,
} from './root-margin-cascade.js'
import {
  elementProperty,
  elementStyle,
  getStyleParent,
  nodeProperty,
} from './style-parent.js'

interface Facts {
  block: boolean
  inFlow: boolean
  boundary: boolean
  pseudo: boolean
  whiteSpace: string
  marginTop: number
  marginBottom: number
  topEdges: boolean
  bottomEdges: boolean
  throughHeight: boolean
  item: boolean
}

function insetDescendants(clone: HTMLElement) {
  const descendants = copyDOMCollection<Element>(
    Reflect.apply(Element.prototype.querySelectorAll, clone, [
      'style,link[rel~="stylesheet" i],[style*="fixed" i]',
    ]),
  )
  const styleNodes = descendants.filter((node) =>
    ['style', 'link'].includes(elementProperty(node, 'localName')),
  )
  const fixed = descendants.filter(
    (node) =>
      (elementProperty(node, 'namespaceURI') === 'http://www.w3.org/1999/xhtml'
        ? elementStyle(node as HTMLElement)
        : readDOMProperty(node as SVGElement, 'style')
      )?.position === 'fixed',
  )
  return { styleNodes, fixed }
}

export function normalizeRootInsets(
  source: HTMLElement,
  clone: HTMLElement,
  computed: CSSStyleDeclaration,
  options: Options,
  fixedHooks?: ExternalFixedHooks,
  fractionalFixed?: Map<string, FractionalFixedTransform>,
) {
  const value = readDOMMethod(computed, 'getPropertyValue')
  const tag = elementProperty(source, 'localName')
  if (
    !['absolute', 'relative', 'fixed'].includes(value('position')) ||
    !/^(block|flow-root|flex|grid)$/.test(value('display')) ||
    /^(html|body|canvas|iframe|img|video|input|select|textarea|embed|object)$/.test(
      tag,
    ) ||
    value('transform') !== 'none' ||
    ['translate', 'rotate', 'scale'].some(
      (name) => !['', 'none'].includes(value(name)),
    ) ||
    !['left', 'right', 'top', 'bottom'].some(
      (side) => Math.abs(parseFloat(value(side))) > 0,
    )
  )
    return
  const box = fixedOriginBox(source)
  if (!box || !readDOMProperty(box, 'width') || !readDOMProperty(box, 'height'))
    return
  const animations = Element.prototype.getAnimations
  if (animations && Reflect.apply(animations, source, []).length) return
  const { styleNodes, fixed } = insetDescendants(clone)
  if (styleNodes.length)
    return fixed.length ||
      !(['left', 'top', 'width', 'height'] as const).every((key) =>
        Number.isInteger(readDOMProperty(box, key)),
      )
      ? undefined
      : prepareRetainedInsets(source, clone, styleNodes, options, computed)
  if (fixedHooks && fixed.length) {
    if (
      fixedHooks.baseline.size !== fixed.length ||
      fixed.some((node) => !fixedHooks.baseline.has(node))
    )
      return
    fixedHooks.root = {
      layout: fixedLayoutKey(elementStyle(clone)),
      sourceBox: fixedOriginBoxKey(box),
    }
    return
  }
  rebaseRootInsets(
    clone,
    fixed.length
      ? externalFixedOffsets(
          source,
          clone,
          fixed,
          box,
          options,
          undefined,
          fractionalFixed,
        )
      : [],
  )
}

export function finishFixedHookInsets(
  hooks: ExternalFixedHooks,
  source: HTMLElement,
  clone: HTMLElement,
  options: Options,
) {
  const root = hooks.root
  try {
    if (!root) return
    const current = fixedOriginBox(source)
    if (
      !current ||
      root.sourceBox !== fixedOriginBoxKey(current) ||
      root.layout !== fixedLayoutKey(elementStyle(clone))
    )
      return
    const { styleNodes, fixed } = insetDescendants(clone)
    if (styleNodes.length) return
    rebaseRootInsets(
      clone,
      externalFixedOffsets(
        source,
        clone,
        fixed,
        current,
        options,
        hooks.baseline,
        hooks.fractional,
      ),
    )
  } finally {
    hooks.root = undefined
    hooks.baseline.clear()
  }
}

function rebaseRootInsets(
  clone: HTMLElement,
  offsets: ReturnType<typeof externalFixedOffsets>,
) {
  if (!offsets) return
  // Rebase all eligible viewport-fixed boxes before moving the root. A failed
  // lookup leaves the whole subtree on the original placement path.
  offsets.forEach(({ style, left, top }) => {
    clearRootInsetProperties(style)
    const set = readDOMMethod(style, 'setProperty')
    set('left', `${left}px`)
    set('top', `${top}px`)
  })

  // The snapshot starts at the source border box. The copied insets located
  // that box in its old parent. Auto restores the new origin while preserving
  // positioning for descendants and leaving both sides open to clone authors.
  clearRootInsetProperties(elementStyle(clone))
}

// Source keys are weak. Fixed callback records hold clone children until hooks finish.
export interface RootLayoutPlan {
  readonly margins: WeakMap<Element, { top?: boolean; bottom?: boolean }>
  readonly independentRoot: boolean
  readonly nestedBlockSize: NestedBlockSizePlan
  readonly documentViewport?: DocumentViewport
  readonly cascade?: MarginCascadePlan
  readonly visibility?: ContentVisibilityPlan
  readonly fixedHooks?: ExternalFixedHooks
  readonly fractionalFixed?: Map<string, FractionalFixedTransform>
  bodyCanvas?: { width: number; height: number; background?: CanvasBackground }
  retainedInsets?: RetainedInsetPlan
}

/**
 * Record the source's leading adjoining-margin chain before clone callbacks.
 * This is deliberately limited to ordinary horizontal block flow. It is not a
 * layout engine: unknown formatting boundaries stop the child walk, while the
 * copied inline root margin baseline is reset before user transforms. Retained
 * author important rules may still win; this does not override their cascade.
 */
export function prepareRootLayout(
  source: HTMLElement,
  options: Options,
  documentViewport?: DocumentViewport,
  allowFractionalFixed = false,
): RootLayoutPlan {
  const margins = new WeakMap<Element, { top?: boolean; bottom?: boolean }>()
  const targets = new Map<
    Element,
    ('margin-top' | 'margin-right' | 'margin-bottom' | 'margin-left')[]
  >([[source, ['margin-top', 'margin-right', 'margin-bottom', 'margin-left']]])
  const cache = new WeakMap<Element, Facts>()
  const empty = new WeakMap<Element, boolean>()
  const sourceDocument = nodeProperty(source, 'ownerDocument')!
  const view = readDocumentProperty(sourceDocument, 'defaultView') || window
  const computed = (node: Element, pseudo?: string) =>
    readDOMMethod(view, 'getComputedStyle')(node, pseudo)
  const facts = (node: Element, sourceStyle?: CSSStyleDeclaration): Facts => {
    const saved = cache.get(node)
    if (saved) return saved
    const style = sourceStyle ?? computed(node)
    const value = (name: string) =>
      readDOMMethod(style, 'getPropertyValue')(name)
    const zero = (name: string) => parseFloat(value(name)) === 0
    const display = value('display')
    const position = value('position')
    let parent = getStyleParent(node)
    let parentDisplay = ''
    while (parent) {
      parentDisplay = readDOMMethod(
        computed(parent),
        'getPropertyValue',
      )('display')
      if (parentDisplay !== 'contents') break
      parent = getStyleParent(parent)
    }
    const item = /^(inline-)?(flex|grid)$/.test(parentDisplay)
    const pseudoContent = (selector: string) =>
      readDOMMethod(computed(node, selector), 'getPropertyValue')('content')
    const ownChildren =
      elementProperty(node, 'namespaceURI') ===
        'http://www.w3.org/1999/xhtml' &&
      !elementProperty(node, 'shadowRoot') &&
      elementProperty(node, 'localName') !== 'slot'
    const result: Facts = {
      block:
        ownChildren &&
        display === 'block' &&
        value('writing-mode') === 'horizontal-tb' &&
        value('clear') === 'none',
      inFlow:
        display !== 'none' &&
        value('float') === 'none' &&
        !/^(absolute|fixed)$/.test(position),
      boundary:
        item ||
        // HTML's anonymous fieldset/button content and rendered legend have
        // formatting boundaries which computed display alone does not expose.
        /^(fieldset|legend|button|img|canvas|video|iframe|embed|object|input|select|textarea)$/.test(
          elementProperty(node, 'localName'),
        ) ||
        /flex|grid|flow-root|inline-block|table/.test(display) ||
        value('float') !== 'none' ||
        /^(absolute|fixed)$/.test(position) ||
        value('overflow-x') !== 'visible' ||
        value('overflow-y') !== 'visible' ||
        value('contain') !== 'none' ||
        !['', 'normal'].includes(value('container-type')) ||
        !['', 'visible'].includes(value('content-visibility')) ||
        !['', 'auto'].includes(value('column-count')) ||
        !['', 'auto'].includes(value('column-width')) ||
        !['', 'none'].includes(value('column-span')),
      pseudo: [pseudoContent('::before'), pseudoContent('::after')].some(
        (content) => content !== 'none' && content !== 'normal',
      ),
      whiteSpace: value('white-space'),
      marginTop: parseFloat(value('margin-top')),
      marginBottom: parseFloat(value('margin-bottom')),
      topEdges: zero('border-top-width') && zero('padding-top'),
      bottomEdges: zero('border-bottom-width') && zero('padding-bottom'),
      throughHeight:
        zero('min-height') && (value('height') === 'auto' || zero('height')),
      item,
    }
    cache.set(node, result)
    return result
  }
  const textBarrier = (node: Node, parent: Facts) => {
    if (nodeProperty(node, 'nodeType') !== Node.TEXT_NODE) return false
    const text = nodeProperty(node, 'textContent') || ''
    return text.trim() !== '' || (text !== '' && parent.whiteSpace !== 'normal')
  }
  const through = (node: Element): boolean => {
    const pending = [{ node, visited: false }]
    while (pending.length) {
      const frame = pending.pop()!
      if (empty.has(frame.node)) continue
      const f = facts(frame.node)
      if (
        !f.block ||
        f.boundary ||
        f.pseudo ||
        !f.topEdges ||
        !f.bottomEdges ||
        !f.throughHeight
      ) {
        empty.set(frame.node, false)
        continue
      }
      const children = nodeProperty(frame.node, 'childNodes')
      if (!frame.visited) pending.push({ node: frame.node, visited: true })
      let result = true
      for (let i = 0; i < readDOMProperty(children, 'length'); i += 1) {
        const child = readDOMProperty(children, i)
        if (textBarrier(child, f)) {
          result = false
          break
        }
        if (nodeProperty(child, 'nodeType') !== Node.ELEMENT_NODE) continue
        const element = child as Element
        if (!facts(element).inFlow) continue
        if (frame.visited) result = result && empty.get(element) === true
        else pending.push({ node: element, visited: false })
      }
      if (frame.visited || !result) empty.set(frame.node, result)
    }
    return empty.get(node) === true
  }
  const connect = (node: Element, edge: 'top' | 'bottom') => {
    const f = facts(node)
    const margin = edge === 'top' ? f.marginTop : f.marginBottom
    // Do not invent a child margin when a selected-style clone omits a source
    // zero. Its eventual UA/layout defaults are outside this source proof.
    if (Number.isFinite(margin) && margin !== 0) {
      margins.set(node, { ...margins.get(node), [edge]: true })
      const values = targets.get(node) || []
      const property = edge === 'top' ? 'margin-top' : 'margin-bottom'
      if (!values.includes(property)) values.push(property)
      targets.set(node, values)
    }
  }
  const scan = (sourceRoot: Element) => {
    const pending = [sourceRoot]
    while (pending.length) {
      const node = pending.pop()!
      const f = facts(node)
      if (!f.block || f.boundary || f.pseudo || !f.topEdges) continue
      const children = nodeProperty(node, 'childNodes')
      for (let i = 0; i < readDOMProperty(children, 'length'); i += 1) {
        const child = readDOMProperty(children, i)
        if (textBarrier(child, f)) break
        if (nodeProperty(child, 'nodeType') !== Node.ELEMENT_NODE) continue
        const element = child as Element
        const childFacts = facts(element)
        if (!childFacts.inFlow) continue
        if (!childFacts.block) break
        connect(element, 'top')
        pending.push(element)
        if (!through(element)) break
        connect(element, 'bottom')
      }
    }
  }
  const rootStyle = computed(source)
  const root = facts(source, rootStyle)
  if (source !== readDocumentProperty(sourceDocument, 'documentElement'))
    scan(source)
  const cascade = prepareMarginCascade(
    source,
    Array.from(targets).map(([node, properties]) => ({
      source: node,
      properties,
    })),
  )
  targets.clear()
  const fractionalFixed =
    allowFractionalFixed &&
    !documentViewport &&
    allowsExternalFixedOffsets(options) &&
    (options.onClone || options.onCloneNode)
      ? new Map<string, FractionalFixedTransform>()
      : undefined
  return {
    margins,
    documentViewport,
    independentRoot: root.item && root.block,
    nestedBlockSize: {
      ends: new WeakMap(),
      roots: new WeakSet([source]),
    },
    cascade,
    visibility: prepareContentVisibility(source),
    fixedHooks:
      !documentViewport &&
      (options.onClone || options.onCloneNode) &&
      !options.includeStyleProperties &&
      !options.stylePropertiesForNode &&
      !options.fontEmbedCSS &&
      ['absolute', 'relative', 'fixed'].includes(
        readDOMMethod(rootStyle, 'getPropertyValue')('position'),
      ) &&
      allowsExternalFixedOffsets(options)
        ? { baseline: new Map(), fractional: fractionalFixed }
        : undefined,
    fractionalFixed,
  }
}

export function normalizeRootLayout(
  plan: RootLayoutPlan,
  source: Element,
  clone: HTMLElement,
  isRoot?: boolean,
) {
  bindMarginStyle(plan.cascade, source, clone)
  const edges = plan.margins.get(source)
  // SVG and unrelated descendants are not HTML margin-normalization targets.
  if (!isRoot && !edges) return
  const style = elementStyle(clone)
  if (!style) return
  const set = (property: string, value: string) =>
    readDOMMethod(style, 'setProperty')(property, value)
  if (edges) {
    const value = (name: string) =>
      readDOMMethod(style, 'getPropertyValue')(name)
    const priority = (name: string) =>
      readDOMMethod(style, 'getPropertyPriority')(name)
    const preserved: { property: string; value: string; priority: string }[] =
      []
    let ambiguous = false
    let retainEndAliases = false
    ;(['top', 'bottom'] as const).forEach((edge) => {
      if (edges[edge]) return
      const physical = `margin-${edge}`
      const logical = `margin-block-${edge === 'top' ? 'start' : 'end'}`
      const physicalValue = value(physical)
      const logicalValue = value(logical)
      if (
        physicalValue &&
        logicalValue &&
        (physicalValue !== logicalValue ||
          priority(physical) !== priority(logical))
      ) {
        const physicalPriority = priority(physical)
        const logicalPriority = priority(logical)
        if (physicalPriority === logicalPriority) {
          // Equal-priority aliases still require declaration-order knowledge.
          ambiguous = true
          return
        }
        // Keep the original owner of !important. Moving a logical priority to
        // a physical alias would prevent a later logical setter clearing it.
        retainEndAliases = true
        return
      }
      const property = physicalValue ? physical : logical
      if (value(property))
        preserved.push({
          property: physical,
          value: value(property),
          priority: priority(property),
        })
    })
    if (!ambiguous) {
      // The ordinary path canonicalizes both ends to avoid an earlier logical
      // shorthand slot overriding the zero. Mixed authored priorities retain
      // their owners instead; their baseline zeros are ordered first below.
      if (!retainEndAliases || edges.top)
        readDOMMethod(style, 'removeProperty')('margin-block-start')
      if (!retainEndAliases || edges.bottom)
        readDOMMethod(style, 'removeProperty')('margin-block-end')
      preserved.forEach((item) =>
        readDOMMethod(style, 'setProperty')(
          item.property,
          item.value,
          item.priority,
        ),
      )
      const properties: ('margin-top' | 'margin-bottom')[] = []
      if (edges.top) properties.push('margin-top')
      if (edges.bottom) properties.push('margin-bottom')
      const deferred = bindMarginTarget(plan.cascade, source, clone, properties)
      if (retainEndAliases && !deferred) {
        properties.forEach((property) =>
          readDOMMethod(style, 'removeProperty')(property),
        )
        // A later logical setter can coalesce with the retained end's slot.
        // Put baseline zeros first so that authored shorthand still wins.
        writeDOMProperty(
          style,
          'cssText',
          properties.map((property) => `${property}:0px;`).join('') +
            readDOMProperty(style, 'cssText'),
        )
      } else
        properties.forEach((property) => {
          if (deferred) readDOMMethod(style, 'removeProperty')(property)
          else set(property, '0px')
        })
    }
  }
  if (isRoot) {
    // These are baseline external margins. User style and clone hooks run
    // afterwards and may deliberately introduce new margins or transforms.
    const logical = ['block-start', 'block-end', 'inline-start', 'inline-end']
    logical.forEach((edge) =>
      readDOMMethod(style, 'removeProperty')(`margin-${edge}`),
    )
    if (
      bindMarginTarget(plan.cascade, source, clone, [
        'margin-top',
        'margin-right',
        'margin-bottom',
        'margin-left',
      ])
    )
      readDOMMethod(style, 'removeProperty')('margin')
    else set('margin', '0px')
    // A source block flex/grid item has an independent FC even though its
    // computed display is block. Detaching it must not introduce new collapse.
    if (plan.independentRoot) set('display', 'flow-root')
  }
}
