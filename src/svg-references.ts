import {
  copyDOMCollection,
  hasDOMProperty,
  queryCaptureRoot,
  queryElements,
  readDOMMethod,
  readDOMProperty,
  readOptionalDOMMethod,
  writeDOMProperty,
} from './dom.js'
import { readDocumentMethod, readDocumentProperty } from './document.js'
import type { Options } from './types.js'
import { getResourceLoader } from './dataurl.js'
import { ResourceResolverError } from './resource-loader.js'
import { elementProperty, nodeProperty } from './style-parent.js'
import { getTask } from './task.js'
import { getMimeType } from './mimes.js'
import { uuid } from './util.js'
import { getSVGStyleFontCSS } from './embed-webfonts.js'
import {
  prepareSVGFileStyle,
  rewriteSVGStyleURLs,
  rewriteSVGStyleURLsAsync,
} from './svg-style-imports.js'
import {
  createSVGStyleEnvironment,
  freezeSVGFragmentStyles,
  svgStyleContextKey,
  snapshotSVGPageStyles,
  type SVGStylePolicy,
} from './svg-style-scope.js'
import { detectStylesheetPaint } from './svg-stylesheet-paint.js'
import { relativePaintRules } from './svg-relative-paint.js'
import {
  detectDirectSVGPatternPaint,
  explicitSVGFill,
} from './svg-pattern-paint.js'
import {
  detectExternalConstantFillSet,
  hasExternalConstantFillSet,
  safeConstantFillDependency,
  svgIgnoresDashedClickTiming,
  type SVGPatternSetPolicy,
} from './svg-smil-policy.js'
import { supportedSafari272 } from './webkit-fractional-grid.js'
import { detectCrossFileSVGUse } from './svg-external-use-paint.js'
import {
  decodeSVGFragment,
  encodeLocalSVGFragment,
  measureSVGFragmentDecoding,
  type SVGFragmentDecoding,
} from './svg-fragment.js'

export const svgNamespace = 'http://www.w3.org/2000/svg'
const xlinkNamespace = 'http://www.w3.org/1999/xlink'
const xmlNamespace = 'http://www.w3.org/XML/1998/namespace'
const instancePaintProperties = ['color', 'fill', 'stroke']
const svgGeometryNames = new Set([
  'circle',
  'ellipse',
  'line',
  'path',
  'polygon',
  'polyline',
  'rect',
])

const unstyledGroupPaint = new WeakSet<Element>()

function usesCurrentColor(node: Element, name: string) {
  const value = Element.prototype.getAttribute.call(node, name)
  // Only CSS whitespace can surround the keyword. String.trim() also
  // removes vertical tabs, which can turn an invalid paint into a live one.
  return value != null && /^[\t\n\f\r ]*currentcolor[\t\n\f\r ]*$/i.test(value)
}

// A same-color override can disappear between cloning and resolving uses.
// Check before computed styles overwrite the imported attributes. A path
// cache hit supplies a separate styled copy for this particular shape.
export function rememberSVGGroupPaint(
  source: Element,
  imported: Element,
  copy = imported,
) {
  const type = elementProperty(imported, 'localName')
  if (
    (type !== 'g' &&
      (!svgGeometryNames.has(type) ||
        Element.prototype.hasAttribute.call(imported, 'id'))) ||
    Element.prototype.hasAttribute.call(imported, 'style')
  )
    return
  try {
    if (
      !usesCurrentColor(imported, 'fill') &&
      !usesCurrentColor(imported, 'stroke') &&
      !Element.prototype.matches.call(
        source,
        type === 'g'
          ? 'defs > g[id], defs > g[id] > g:not([id]):only-child'
          : 'defs > g[id] > *, defs > g[id] > g:not([id]):only-child > *',
      )
    )
      return
    const doc = nodeProperty(source, 'ownerDocument')!
    if (
      !Reflect.get(Document.prototype, 'styleSheets', doc).length &&
      !Reflect.get(Document.prototype, 'adoptedStyleSheets', doc)?.length
    )
      unstyledGroupPaint.add(copy)
  } catch {
    // Retain the computed paint if the source sheets are unavailable.
  }
}

function queueGroupCurrentColor(
  state: SVGReferenceState,
  copy: Element,
  style: CSSStyleDeclaration,
) {
  // Inspect the copied color before its inherited declaration is removed.
  const get = CSSStyleDeclaration.prototype.getPropertyValue.bind(style)
  try {
    const color = get('color')
    const restore = (name: string) => {
      if (color && usesCurrentColor(copy, name) && get(name) === color)
        state.groupPaint.push([style, name, copy])
    }
    restore('fill')
    restore('stroke')
  } catch {
    // A wrapped style may not be a native declaration.
  }
}

function plainFillOpacity(style: CSSStyleDeclaration) {
  const get = CSSStyleDeclaration.prototype.getPropertyValue.bind(style)
  if (
    ['stroke', 'filter', 'marker-start', 'marker-mid', 'marker-end'].every(
      (name) => get(name) === 'none',
    )
  )
    return get('fill-opacity')
  return undefined
}

// A hidden instance can uncover differences in gradient sampling, rounded
// corners or scrollbars. Only restore it in an otherwise empty, flat box.
function isolatedIcon(state: SVGReferenceState) {
  const { root, source } = state
  const svgNode = (node: Element) =>
    elementProperty(node, 'namespaceURI') === svgNamespace
  const plain = (node: Element) => {
    const svg = svgNode(node)
    const proto = svg ? SVGElement.prototype : HTMLElement.prototype
    const get = CSSStyleDeclaration.prototype.getPropertyValue.bind(
      Reflect.get(proto, 'style', node),
    )
    return (
      get('display') === 'block' &&
      get('position') === 'static' &&
      get('overflow') === (svg ? 'hidden' : 'visible') &&
      get('opacity') === '1' &&
      get('mix-blend-mode') === 'normal' &&
      get('background-clip') === 'border-box' &&
      /^(?:rgb\(|rgba\(0, 0, 0, 0\)$)/.test(get('background-color')) &&
      ['margin', 'padding', 'border-width'].every(
        (name) => get(name) === '0px',
      ) &&
      // WebKit omits all four corners when there is no radius.
      ['top-left', 'top-right', 'bottom-left', 'bottom-right'].every((corner) =>
        /^(?:0px)?$/.test(get('border-' + corner + '-radius')),
      ) &&
      [
        'background-image',
        'box-shadow',
        'filter',
        'transform',
        'clip-path',
        'border-image-source',
        'mask-image',
        'outline-style',
        'scale',
        'rotate',
        'translate',
        'perspective',
        'backdrop-filter',
        'resize',
      ].every((name) => get(name) === 'none')
    )
  }
  let svg = root
  if (
    elementProperty(root, 'localName') === 'div' &&
    elementProperty(root, 'namespaceURI') === 'http://www.w3.org/1999/xhtml'
  ) {
    if (elementProperty(root, 'childElementCount') !== 1 || !plain(root))
      return false
    svg = elementProperty(root, 'firstElementChild')!
  }
  if (
    !svgNode(svg) ||
    elementProperty(svg, 'localName') !== 'svg' ||
    !plain(svg)
  )
    return false
  // Root margins were normalized before this pass. Look at the parsed
  // declaration so escaped property names still count.
  const proto = svgNode(source) ? SVGElement.prototype : HTMLElement.prototype
  const original = Reflect.get(proto, 'style', source)
  return (
    !/(?:^|;)\s*margin(?:-|:)/i.test(
      Reflect.get(CSSStyleDeclaration.prototype, 'cssText', original),
    ) &&
    copyDOMCollection(elementProperty(svg, 'children')).every(
      (child) =>
        svgNode(child) &&
        ['defs', 'use'].includes(elementProperty(child, 'localName')),
    ) &&
    !nodeProperty(root, 'textContent')?.trim()
  )
}

// A frozen 1 anywhere in this chain can make a transparent instance opaque.
// Inspect the snapshot before restoring inherited stroke on flat groups.
function rememberGroupOpacity(
  state: SVGReferenceState,
  original: Element,
  layers: Element[],
) {
  const styles: CSSStyleDeclaration[] = []
  let inheritsVisibility = true
  for (let i = 0; i < layers.length; i += 1) {
    const layer = layers[i]
    if (
      elementProperty(layer, 'namespaceURI') !== svgNamespace ||
      !unstyledGroupPaint.has(layer) ||
      (i > 0 && Element.prototype.hasAttribute.call(layer, 'id')) ||
      Element.prototype.hasAttribute.call(layer, 'fill-opacity')
    )
      return
    const style = Reflect.get(SVGElement.prototype, 'style', layer)
    if (plainFillOpacity(style) !== '1') return
    // An explicit visible override can paint inside a hidden instance.
    // It must not block restoration of an unrelated transparent fill.
    if (
      Element.prototype.hasAttribute.call(layer, 'visibility') ||
      CSSStyleDeclaration.prototype.getPropertyValue.call(
        style,
        'visibility',
      ) !== 'visible'
    )
      inheritsVisibility = false
    styles.push(style)
  }
  if (!inheritsVisibility) state.inheritsVisibility = false
  state.groupOpacity.set(original, styles)
}

// A copied visible or opaque stroke can paint even when the sole use
// suppresses it. Limit this to an isolated, stroke-only definition. Another
// use, an exposed fill or a visible source can reveal unrelated pixels.
function restoreIconStroke(
  state: SVGReferenceState,
  use: Element,
  leaf: Element,
) {
  if (
    elementProperty(use, 'namespaceURI') !== svgNamespace ||
    elementProperty(use, 'localName') !== 'use' ||
    (state.options.style && Object.keys(state.options.style).length)
  )
    return
  const style = (node: Element) =>
    Reflect.get(SVGElement.prototype, 'style', node) as CSSStyleDeclaration
  const get = (node: Element, name: string) =>
    CSSStyleDeclaration.prototype.getPropertyValue.call(style(node), name)
  const hidden = get(use, 'visibility') === 'hidden'
  const transparent = get(use, 'stroke-opacity') === '0'
  if ((!hidden && !transparent) || !isolatedIcon(state)) return

  const group = nodeProperty(leaf, 'parentElement')
  if (
    !group ||
    !unstyledGroupPaint.has(group) ||
    !Element.prototype.matches.call(group, 'defs > g[id]') ||
    elementProperty(group, 'childElementCount') !== 1 ||
    elementProperty(leaf, 'childElementCount') ||
    get(leaf, 'fill') !== 'none' ||
    ![group, leaf, use].every((node) =>
      ['filter', 'marker-start', 'marker-mid', 'marker-end'].every(
        (name) => get(node, name) === 'none',
      ),
    )
  )
    return

  const restore = (name: string, initial: string) => {
    if (
      [group, leaf].every(
        (node) =>
          !Element.prototype.hasAttribute.call(node, name) &&
          get(node, name) === initial,
      )
    ) {
      state.groupPaint.push([style(group), name], [style(leaf), name])
    }
  }
  if (hidden) restore('visibility', 'visible')
  if (transparent) restore('stroke-opacity', '1')
}

// Remove a property from all three levels together. An equal-valued
// override on any one of them must still take precedence over the use.
function queueNestedGroupPaint(
  state: SVGReferenceState,
  defs: Element,
  group: Element,
  inner: Element,
) {
  const leaf = elementProperty(inner, 'firstElementChild')
  const has = (node: Element, name: string) =>
    Element.prototype.hasAttribute.call(node, name)
  if (
    !leaf ||
    elementProperty(inner, 'childElementCount') !== 1 ||
    !svgGeometryNames.has(elementProperty(leaf, 'localName')) ||
    has(inner, 'id') ||
    has(leaf, 'id')
  )
    return
  const chain = [group, inner, leaf]
  if (
    !chain.every(
      (node) =>
        elementProperty(node, 'namespaceURI') === svgNamespace &&
        unstyledGroupPaint.has(node),
    )
  )
    return
  const style = (node: Element) =>
    Reflect.get(SVGElement.prototype, 'style', node) as CSSStyleDeclaration
  const inherited = style(defs)
  const styles = chain.map(style)
  const get = CSSStyleDeclaration.prototype.getPropertyValue
  const paint = (name: string) => {
    const value = get.call(inherited, name)
    if (
      value &&
      chain.every(
        (node, i) => !has(node, name) && get.call(styles[i], name) === value,
      )
    )
      styles.forEach((item) => state.groupPaint.push([item, name]))
  }
  paint('fill')
  paint('stroke')
}

export function restoreSVGInstancePaint(
  original: SVGElement,
  copy: SVGElement,
) {
  const source = readDOMProperty(original, 'style')
  const target = readDOMProperty(copy, 'style')
  const getValue = readDOMMethod(source, 'getPropertyValue')
  const getPriority = readDOMMethod(source, 'getPropertyPriority')
  const set = readDOMMethod(target, 'setProperty')
  const remove = readDOMMethod(target, 'removeProperty')
  // Keep presentation attributes and let each <use> supply inherited paint.
  instancePaintProperties.forEach((name) => {
    const value = getValue(name)
    if (value) set(name, value, getPriority(name))
    else remove(name)
  })
}

// A foreign attribute can have the qualified name "href" or "xlink:href".
// Only switch to namespace-aware access in that case. Ordinary nodes keep
// the same DOM method calls, including overrides on the source or clone.
function hasForeignAttribute(node: Element, name: string) {
  const attribute = Element.prototype.getAttributeNode.call(node, name)
  return (
    attribute &&
    attribute !== Element.prototype.getAttributeNodeNS.call(node, null, name)
  )
}

export function readSVGAttribute(node: Element, name: 'href' | 'xlink:href') {
  const value = readDOMMethod(node, 'getAttribute')(name)
  return value != null && hasForeignAttribute(node, name)
    ? readDOMMethod(node, 'getAttributeNS')(null, name)
    : value
}

export function svgHrefWriter(node: Element) {
  const set = readDOMMethod(node, 'setAttribute')
  return (value: string) => {
    // A recovery callback can add metadata while a replacement decodes.
    if (hasForeignAttribute(node, 'href'))
      readDOMMethod(node, 'setAttributeNS')(null, 'href', value)
    else set('href', value)
  }
}

export function getSVGReference(node: Element) {
  return (
    readSVGAttribute(node, 'href') ??
    readDOMMethod(node, 'getAttributeNS')(xlinkNamespace, 'href') ??
    readSVGAttribute(node, 'xlink:href')
  )
}

export function setSVGReference(node: Element, value: string) {
  svgHrefWriter(node)(value)
  const legacy =
    readDOMMethod(node, 'getAttributeNodeNS')(xlinkNamespace, 'href') ||
    (hasForeignAttribute(node, 'xlink:href')
      ? readDOMMethod(node, 'getAttributeNodeNS')(null, 'xlink:href')
      : readDOMMethod(node, 'getAttributeNode')('xlink:href'))
  if (legacy) writeDOMProperty(legacy, 'value', value)
}

const paintProperties = [
  'fill',
  'stroke',
  'filter',
  'clip-path',
  'mask',
  'marker',
  'marker-start',
  'marker-mid',
  'marker-end',
  'cursor',
  'background',
  'background-image',
  'mask-image',
  '-webkit-mask',
  '-webkit-mask-image',
]
const paintPropertySet = new Set(paintProperties)
const svgMotion =
  'animate,animateColor,animateMotion,animateTransform,set,discard'
export const paintTemplates: readonly string[] = [
  'linearGradient',
  'radialGradient',
  'pattern',
]
const definitionLinks = new Set(['use', ...paintTemplates, 'textPath', 'mpath'])

interface Scope {
  root?: Document | DocumentFragment | Element
  url: string
  external: boolean
  ids?: Map<string, Element>
  styleHost?: Element
  stylePolicy?: SVGStylePolicy
  custom?: boolean
  fragmentScope?: Scope
}

interface SVGReferenceInput {
  source?: Element
  root?: Element
  options?: Options
  cloneLocal?: (
    node: Element,
    preserveInstancePaint?: boolean,
  ) => Promise<Element | null>
}
interface SVGPaintInput {
  original?: Element
  scope?: Scope
}

// A cached private callback may outlive this operation. It owns this disposable
// state, rather than keeping the source/clone trees in its lexical environment.
class SVGReferenceState {
  private input?: SVGReferenceInput
  private closed = false
  private reason: unknown
  private cleanupFailure?: { error: unknown }
  private signal?: AbortSignal
  private scopesOwned = new Set<Scope>()
  private held = new Set<SVGPaintInput>()
  private readonly abort = () => this.dispose({ error: this.signal?.reason })

  constructor(input: Required<SVGReferenceInput>) {
    this.input = input
  }

  check() {
    if (this.closed) throw this.reason
  }
  private active() {
    this.check()
    return this.input!
  }
  get source() {
    return this.active().source!
  }
  get root() {
    return this.active().root!
  }
  get options() {
    return this.active().options!
  }
  get cloneLocal() {
    return this.active().cloneLocal!
  }

  targetDocument?: Document
  pageStyles?: ReturnType<typeof snapshotSVGPageStyles>
  styleEnvironment?: ReturnType<typeof createSVGStyleEnvironment>
  scopes = new Map<Node, Scope>()
  external = new Map<string, Promise<Scope>>()
  copies = new Map<Element, Element>()
  origins = new WeakMap<Element, { source: Element; scope: Scope }>()
  aliases = new Map<Element, string>()
  visited = new WeakSet<Element>()
  primary = new WeakSet<Element>()
  groupOpacity = new Map<Element, CSSStyleDeclaration[]>()
  transparentUses = new WeakSet<Element>()
  hiddenUses = new WeakSet<Element>()
  inheritsVisibility = true
  groupPaint: [CSSStyleDeclaration, string, Element?][] = []
  foreignFirst = new Map<string, Element[]>()
  ids = new Set<string>()
  definitions?: SVGDefsElement
  stylePolicy?: Promise<SVGStylePolicy | undefined>
  fragmentDecoding?: Promise<SVGFragmentDecoding>
  stylesheetPaintPolicy?: Promise<boolean | undefined>
  directPatternPaint?: Promise<boolean | undefined>
  crossFileUsePaint?: Promise<boolean | undefined>
  externalSetPaint?: Promise<SVGPatternSetPolicy | undefined>
  styledScopes = new Map<string, Scope>()
  fragmentRoots = new WeakMap<Node, number>()
  activeUses = new Map<string, Element>()
  sourceScope?: Scope

  watch(signal?: AbortSignal) {
    this.signal = signal
    if (signal?.aborted) this.abort()
    else signal?.addEventListener('abort', this.abort, { once: true })
    this.check()
  }
  afterAwait<T>(value: T): T {
    this.check()
    return value
  }
  ownScope(scope: Scope) {
    this.check()
    this.scopesOwned.add(scope)
    return scope
  }
  scopeRoot(scope: Scope) {
    this.check()
    if (!scope.root) throw new Error('Missing active SVG scope root')
    return scope.root
  }
  hold(input: SVGPaintInput) {
    this.check()
    this.held.add(input)
    return input
  }
  read(input: SVGPaintInput): Required<SVGPaintInput> {
    this.check()
    if (!input.original || !input.scope)
      throw new Error('SVG reference callback finished')
    return input as Required<SVGPaintInput>
  }
  release(input: SVGPaintInput) {
    input.original = undefined
    input.scope = undefined
    this.held.delete(input)
  }
  dispose(failure?: { error: unknown }) {
    if (this.closed) return this.cleanupFailure
    this.closed = true
    this.reason = failure
      ? failure.error
      : new DOMException('SVG reference operation finished', 'AbortError')
    this.signal?.removeEventListener('abort', this.abort)
    this.signal = undefined
    try {
      this.styleEnvironment?.dispose()
    } catch (error) {
      this.cleanupFailure = { error }
    }
    this.styleEnvironment = undefined
    if (this.input) {
      this.input.source = undefined
      this.input.root = undefined
      this.input.options = undefined
      this.input.cloneLocal = undefined
    }
    this.input = undefined
    this.held.forEach((input) => this.release(input))
    this.held.clear()
    this.scopesOwned.forEach((scope) => {
      scope.root = undefined
      scope.ids?.clear()
      scope.ids = undefined
      scope.styleHost = undefined
      scope.fragmentScope = undefined
    })
    this.scopesOwned.clear()
    this.scopes.clear()
    this.external.clear()
    this.copies.clear()
    this.aliases.clear()
    this.foreignFirst.clear()
    this.ids.clear()
    this.styledScopes.clear()
    this.activeUses.clear()
    this.groupOpacity.clear()
    this.transparentUses = new WeakSet()
    this.hiddenUses = new WeakSet()
    this.inheritsVisibility = true
    this.groupPaint.length = 0
    this.origins = new WeakMap()
    this.visited = new WeakSet()
    this.primary = new WeakSet()
    this.fragmentRoots = new WeakMap()
    this.sourceScope = undefined
    this.targetDocument = undefined
    this.definitions = undefined
    this.stylePolicy = undefined
    this.fragmentDecoding = undefined
    this.stylesheetPaintPolicy = undefined
    this.directPatternPaint = undefined
    this.crossFileUsePaint = undefined
    this.externalSetPaint = undefined
    this.pageStyles = undefined
    return this.cleanupFailure
  }
}

export async function embedSVGReferences(
  source: Element,
  root: Element,
  options: Options,
  cloneLocal: NonNullable<SVGReferenceInput['cloneLocal']>,
) {
  if (
    readDOMProperty(root, 'namespaceURI') !== svgNamespace &&
    !queryCaptureRoot(root, 'matches', '[style*="url("]') &&
    !queryCaptureRoot(root, 'querySelector', 'svg,[style*="url("]')
  )
    return
  const state = new SVGReferenceState({ source, root, options, cloneLocal })
  let failure: { error: unknown } | undefined
  let cleanup: { error: unknown } | undefined
  try {
    await runSVGReferences(state)
  } catch (error) {
    failure = { error }
    throw error
  } finally {
    cleanup = state.dispose(failure)
  }
  if (cleanup) throw cleanup.error
}

async function runSVGReferences(state: SVGReferenceState) {
  const task = getTask(state.options)
  const loader = getResourceLoader(state.options)
  const loadedFontFamilies: string[] = []
  readOptionalDOMMethod(
    readDocumentProperty(
      readDOMProperty(state.source, 'ownerDocument'),
      'fonts',
    ),
    'forEach',
  )?.((font) => {
    state.check()
    if (readDOMProperty(font, 'status') === 'loaded')
      loadedFontFamilies.push(readDOMProperty(font, 'family'))
  })
  state.targetDocument = readDOMProperty(state.root, 'ownerDocument')
  state.pageStyles = snapshotSVGPageStyles(
    readDOMProperty(state.source, 'ownerDocument'),
    (resource, error) => {
      state.check()
      return loader.reportFailure(resource, 'stylesheet', error, 'omit', {
        prefix: 'Unable to read native page CSS for an external SVG: ',
      })
    },
  )
  state.styleEnvironment = createSVGStyleEnvironment(
    readDOMProperty(state.source, 'ownerDocument'),
    task?.context.signal,
  )
  state.watch(task?.context.signal)
  let fragmentSequence = 0
  const fragmentKey = (scope: Scope | undefined) => {
    state.check()
    if (!scope) return 0
    let key = state.fragmentRoots.get(state.scopeRoot(scope))
    if (!key) {
      key = ++fragmentSequence
      state.fragmentRoots.set(state.scopeRoot(scope), key)
    }
    return key
  }
  const nativeInstance = (instance: Element, value: string) => {
    state.check()
    const original = task?.getCloneSource(instance)
    if (
      !original ||
      !readDOMProperty(original, 'isConnected') ||
      readDOMProperty(original, 'localName') !== 'use'
    )
      return false
    try {
      const href = getSVGReference(original)
      if (
        href == null ||
        new URL(href, readDOMProperty(original, 'baseURI')).href !==
          new URL(value, readDOMProperty(original, 'baseURI')).href
      )
        return false
      const box = readDOMMethod(original as SVGUseElement, 'getBBox')()
      return (
        readDOMProperty(box, 'width') > 0 || readDOMProperty(box, 'height') > 0
      )
    } catch {
      return false
    }
  }
  const nativeStylePolicy = () => {
    state.check()
    state.stylePolicy ||= state
      .styleEnvironment!.measurePolicy(
        () => {
          state.check()
          return task?.check()
        },
        (error) => {
          state.check()
          loader.reportFailure(
            'external-svg-style-import-probe',
            'stylesheet',
            error,
            'preserve',
            {
              prefix:
                'Native SVG import capabilities could not be measured; retaining the measured base stylesheet scope: ',
            },
          )
        },
        (error) => {
          state.check()
          loader.reportFailure(
            'external-svg-fragment-scope-probe',
            'image',
            error,
            'preserve',
            {
              prefix:
                'Native SVG fragment scope could not be measured; retaining existing fragment definitions: ',
            },
          )
        },
        (error) => {
          state.check()
          loader.reportFailure(
            'external-svg-relative-paint-base-probe',
            'image',
            error,
            'preserve',
            {
              prefix:
                'Native SVG relative paint base could not be measured; retaining existing URLs: ',
            },
          )
        },
        true,
      )
      .catch((error) => {
        state.check()
        task?.check()
        // An unavailable optional probe must not discard a valid SVG resource.
        loader.reportFailure(
          'external-svg-style-probe',
          'stylesheet',
          error,
          'preserve',
          {
            prefix:
              'Native SVG stylesheet scope could not be measured; retaining existing definition styles: ',
          },
        )
        return undefined
      })
    return state.stylePolicy
  }
  const nativeStylesheetPaintPolicy = () => {
    state.check()
    state.stylesheetPaintPolicy ||= (async () => {
      // The stylesheet measurement frame has already locked its resources.
      // Give the synthetic paint controls their own short-lived document.
      const probe = createSVGStyleEnvironment(
        readDOMProperty(state.source, 'ownerDocument'),
        task?.context.signal,
        false,
      )
      try {
        const document = state.afterAwait(await probe.getDocument(true))
        return state.afterAwait(
          await detectStylesheetPaint(
            document,
            () => state.check(),
            task?.context.signal,
          ),
        )
      } finally {
        probe.dispose()
      }
    })().catch((error) => {
      state.check()
      loader.reportFailure(
        'external-svg-stylesheet-paint-probe',
        'image',
        error,
        'preserve',
        {
          prefix:
            'Native SVG stylesheet paint could not be measured; retaining existing URLs: ',
        },
      )
      return undefined
    })
    return state.stylesheetPaintPolicy
  }
  const nativeDirectPatternPaint = () => {
    state.check()
    state.directPatternPaint ??= (async () => {
      const probe = createSVGStyleEnvironment(
        readDOMProperty(state.source, 'ownerDocument'),
        task?.context.signal,
        false,
      )
      try {
        const document = state.afterAwait(await probe.getDocument(true))
        return state.afterAwait(
          await detectDirectSVGPatternPaint(document, () => state.check()),
        )
      } finally {
        probe.dispose()
      }
    })().catch(() => {
      state.check()
      return undefined
    })
    return state.directPatternPaint
  }
  const nativeCrossFileUsePaint = () => {
    state.check()
    state.crossFileUsePaint ??= (async () => {
      const probe = createSVGStyleEnvironment(
        readDOMProperty(state.source, 'ownerDocument'),
        task?.context.signal,
        false,
      )
      try {
        const document = state.afterAwait(await probe.getDocument(true))
        return state.afterAwait(
          await detectCrossFileSVGUse(document, () => state.check()),
        )
      } finally {
        probe.dispose()
      }
    })().catch(() => {
      state.check()
      return undefined
    })
    return state.crossFileUsePaint
  }
  const withoutHash = (value: string) => {
    state.check()
    const url = new URL(value)
    url.hash = ''
    return url.href
  }
  const localScope = (node: Element): Scope => {
    state.check()
    const document = readDOMProperty(node, 'ownerDocument')
    const tree = readDOMMethod(node, 'getRootNode')()
    const root = hasDOMProperty('querySelectorAll', tree)
      ? (tree as Document | DocumentFragment | Element)
      : document
    let scope = state.scopes.get(root)
    if (!scope) {
      scope = {
        root,
        url: withoutHash(readDocumentProperty(document, 'URL')),
        external: false,
      }
      state.scopes.set(root, state.ownScope(scope))
    }
    return scope
  }
  const find = (scope: Scope, id: string) => {
    state.check()
    if (!scope.ids) {
      scope.ids = new Map()
      const nodes = copyDOMCollection(
        readDocumentMethod(state.scopeRoot(scope), 'querySelectorAll')('[id]'),
      )
      if (
        readDocumentProperty(state.scopeRoot(scope), 'nodeType') ===
        Node.ELEMENT_NODE
      )
        nodes.unshift(state.scopeRoot(scope) as Element)
      nodes.forEach((node) => {
        state.check()
        if (
          readDOMProperty(node, 'id') &&
          !scope.ids!.has(readDOMProperty(node, 'id'))
        )
          scope.ids!.set(readDOMProperty(node, 'id'), node)
      })
    }
    return scope.ids.get(id)
  }
  state.sourceScope = localScope(state.source)
  ;[
    state.root,
    ...copyDOMCollection(queryCaptureRoot(state.root, 'querySelectorAll', '*')),
  ].forEach((node) => {
    state.check()
    state.primary.add(node)
    const id = readDOMProperty(node, 'id')
    const original = task?.getCloneSource(node)
    if (original) {
      const scope = localScope(original)
      // After flattening, the first match may come from a different tree.
      // An active shadow definition can still receive a private ID later.
      if (id) {
        const earlier = state.foreignFirst.get(id)
        if (earlier) earlier.push(node)
        else if (scope !== state.sourceScope && !state.ids.has(id))
          state.foreignFirst.set(id, [node])
      }
      state.copies.set(original, node)
      state.origins.set(node, { source: original, scope })
    }
    if (id) state.ids.add(id)
  })
  const append = (node: Element) => {
    state.check()
    if (!state.definitions) {
      const holder = readDocumentMethod(
        state.targetDocument!,
        'createElementNS',
      )(svgNamespace, 'svg')
      readDOMMethod(holder, 'setAttribute')('width', '0')
      readDOMMethod(holder, 'setAttribute')('height', '0')
      writeDOMProperty(
        readDOMProperty(holder, 'style'),
        'cssText',
        'position:absolute;overflow:hidden',
      )
      state.definitions = readDocumentMethod(
        state.targetDocument!,
        'createElementNS',
      )(svgNamespace, 'defs')
      readDOMMethod(holder, 'append')(state.definitions)
      readDOMMethod(state.root, 'append')(holder)
    }
    readDOMMethod(state.definitions, 'append')(node)
  }
  const privateId = () => {
    state.check()
    let id = uuid()
    while (state.ids.has(id)) id = uuid()
    state.ids.add(id)
    return id
  }
  const baseFor = (node: Element, scope: Scope) => {
    state.check()
    if (!scope.external) return readDOMProperty(node, 'baseURI')
    const ancestors: Element[] = []
    for (
      let current: Element | null = node;
      current;
      current = readDOMProperty(current, 'parentElement')
    )
      ancestors.unshift(current)
    return ancestors.reduce((base, current) => {
      state.check()
      const value = readDOMMethod(current, 'getAttributeNS')(
        xmlNamespace,
        'base',
      )
      return value ? new URL(value, base).href : base
    }, scope.url)
  }
  const loadScope = (url: string) => {
    state.check()
    let pending = state.external.get(url)
    if (!pending) {
      pending = (async () => {
        state.check()
        const blob = state.afterAwait(
          await loader.load(url, 'image', getMimeType(url)),
        )
        const finalURL = loader.responseURL(url, 'image', getMimeType(url))
        let text = state.afterAwait(await blob.text())
        // Blob.text() can decode either UTF-16 BOM as two UTF-8 replacement
        // characters. Check the bytes only on that invalid XML prefix.
        if (text.startsWith('\ufffd\ufffd')) {
          const bytes = new Uint8Array(state.afterAwait(await blob.arrayBuffer()))
          if (bytes[0] === 0xff && bytes[1] === 0xfe)
            text = new TextDecoder('utf-16le', { fatal: true }).decode(bytes)
          else if (bytes[0] === 0xfe && bytes[1] === 0xff)
            text = new TextDecoder('utf-16be', { fatal: true }).decode(bytes)
        }
        const document = new DOMParser().parseFromString(text, 'image/svg+xml')
        if (
          readDocumentMethod(document, 'querySelector')('parsererror') ||
          readDOMProperty(
            readDocumentProperty(document, 'documentElement'),
            'namespaceURI',
          ) !== svgNamespace
        )
          throw new Error(`Invalid SVG resource: ${url}`)
        if (!state.external.has(finalURL))
          state.external.set(finalURL, pending!)
        return state.ownScope({
          root: document,
          url: finalURL,
          external: true,
          custom: loader.isCustomResponse(url, 'image', getMimeType(url)),
        })
      })()
      state.external.set(url, pending)
    }
    return pending
  }

  const nativeExternalSetPaint = () => {
    state.check()
    state.externalSetPaint ||= (async () => {
      const probe = createSVGStyleEnvironment(
        readDOMProperty(state.source, 'ownerDocument'),
        task?.context.signal,
      )
      try {
        const measure = state.afterAwait(await probe.getDocument(true))
        const appliesExternalSet = state.afterAwait(
          await detectExternalConstantFillSet(
            measure,
            () => state.check(),
            task?.context.signal,
          ),
        )
        if (appliesExternalSet) return undefined
        return svgIgnoresDashedClickTiming(measure)
          ? 'ignores-dashed-click'
          : 'constant'
      } finally {
        probe.dispose()
      }
    })().catch((error) => {
      state.check()
      loader.reportFailure(
        'external-svg-constant-fill-set-probe',
        'image',
        error,
        'preserve',
        { prefix: 'Native SVG constant-set paint could not be measured: ' },
      )
      return undefined
    })
    return state.externalSetPaint
  }

  const mayUseInactiveFill = (original: Element, scope: Scope) =>
    scope.external &&
    scope.stylePolicy?.relativePaint === 'file' &&
    supportedSafari272() &&
    !CSS.supports('-webkit-touch-callout', 'none') &&
    hasExternalConstantFillSet(original, state.scopeRoot(scope))

  const inactiveFillDependenciesSafe = async (
    original: Element,
    scope: Scope,
  ) => {
    const dependencies = new Map<string, Set<string>>()
    const nodes = [
      original,
      ...copyDOMCollection(readDOMMethod(original, 'querySelectorAll')('*')),
    ]
    let valid = true
    nodes.forEach((node) => {
      const inline = readDOMProperty(node as SVGElement, 'style')
      const value =
        readDOMMethod(inline, 'getPropertyValue')('fill') ||
        readDOMMethod(node, 'getAttribute')('fill') ||
        ''
      rewriteSVGStyleURLs(value, (reference) => {
        if (reference.startsWith('#')) return undefined
        try {
          const target = new URL(reference, baseFor(node, scope))
          const id = decodeSVGFragment(target.hash.slice(1))
          if (!id) {
            valid = false
            return undefined
          }
          target.hash = ''
          let ids = dependencies.get(target.href)
          if (!ids) {
            ids = new Set()
            dependencies.set(target.href, ids)
          }
          ids.add(id)
        } catch {
          valid = false
        }
        return undefined
      })
    })
    if (!valid || dependencies.size === 0) return false
    const patternSets = state.afterAwait(await nativeExternalSetPaint())
    if (!patternSets) return false
    const qualified = state.afterAwait(
      await Promise.all(
        Array.from(dependencies, async ([url, ids]) => {
          try {
            const dependency =
              url === scope.url ? scope : state.afterAwait(await loadScope(url))
            // A separate same-origin HTTP paint server renders in WebKit's
            // isolated SVG image document, outside the <use> event tree.
            const isolatedHTTPDocument =
              dependency !== scope &&
              !scope.custom &&
              !dependency.custom &&
              /^https?:/.test(scope.url) &&
              /^https?:/.test(dependency.url) &&
              new URL(dependency.url).origin === new URL(scope.url).origin
            return Array.from(ids).every((id) => {
              state.check()
              // Same-file patterns cannot include the already-qualified sibling
              // set. External files must have no other resource or animation.
              const paint =
                dependency === scope
                  ? find(scope, id)
                  : state.scopeRoot(dependency)
              if (!paint) return false
              const type = readDOMProperty(paint, 'nodeType')
              return (
                (type === Node.DOCUMENT_NODE || type === Node.ELEMENT_NODE) &&
                safeConstantFillDependency(
                  paint as Document | Element,
                  id,
                  patternSets,
                  isolatedHTTPDocument,
                )
              )
            })
          } catch (error) {
            state.check()
            task?.check()
            if (error instanceof ResourceResolverError) throw error
            return false
          }
        }),
      ),
    )
    return qualified.every(Boolean)
  }

  let instancePaintRules: readonly string[] | undefined
  const pageInstancePaintRules = () => {
    if (instancePaintRules) return instancePaintRules
    if (!state.pageStyles?.complete) return instancePaintProperties
    const css = state.pageStyles()
    instancePaintRules = []
    if (css.trim()) {
      try {
        const sheet = new CSSStyleSheet()
        readDOMMethod(sheet, 'replaceSync')(css)
        const rules = relativePaintRules(sheet, instancePaintProperties)
        instancePaintRules = rules.unknown
          ? instancePaintProperties
          : rules.normal
      } catch {
        instancePaintRules = instancePaintProperties
      }
    }
    return instancePaintRules
  }

  const canPreserveInstancePaint = (definition: Element, scope: Scope) => {
    if (
      scope.external ||
      readDOMProperty(definition, 'localName') !== 'symbol' ||
      state.scopeRoot(scope) !== readDOMProperty(definition, 'ownerDocument') ||
      !state.pageStyles?.complete ||
      readDOMMethod(definition, 'querySelector')(svgMotion) ||
      readOptionalDOMMethod(definition, 'getAnimations')?.({ subtree: true })
        .length
    )
      return false

    const nodes = [
      definition,
      ...copyDOMCollection(readDOMMethod(definition, 'querySelectorAll')('*')),
    ]
    let usesCurrentColor = false
    for (let index = 0; index < nodes.length; index += 1) {
      const node = nodes[index]
      if (readDOMProperty(node, 'namespaceURI') !== svgNamespace) return false
      const get = readDOMMethod(
        readDOMProperty(node as SVGElement, 'style'),
        'getPropertyValue',
      )
      if (get('all')) return false
      usesCurrentColor ||= ['fill', 'stroke'].some((name) => {
        const paint = get(name) || readDOMMethod(node, 'getAttribute')(name)
        return paint != null && /^currentcolor$/i.test(paint.trim())
      })
    }
    if (!usesCurrentColor) return false

    // A stylesheet declaration may resolve to the same color as currentColor.
    // Keep the normal computed copy when the stylesheet could supply the paint.
    return pageInstancePaintRules().length === 0
  }

  let hasSVGAnimation: boolean | undefined
  let unsafeGroupStyles: boolean | undefined
  const checkedCapturedPaint = new WeakSet<Element>()
  const restoreCapturedInstancePaint = (
    original: Element,
    copy: Element,
    scope: Scope,
    groupChild = false,
  ) => {
    if (!task) return
    const type = readDOMProperty(groupChild ? copy : original, 'localName')
    if (type !== 'g' && !svgGeometryNames.has(type)) return
    if (checkedCapturedPaint.has(original)) return
    // A directly referenced shape still needs its own animation check,
    // even if we already saw it as a child of a referenced group.
    if (!groupChild) checkedCapturedPaint.add(original)
    const { options } = state
    const group = type === 'g' || groupChild
    // Group inspection is new. Do not invoke application overrides on the
    // source, or consume the checks reserved for a directly referenced shape.
    const owner = group ? nodeProperty : readDOMProperty
    const document = owner(original, 'ownerDocument')
    if (
      scope.external ||
      state.scopeRoot(scope) !== document ||
      owner(state.source, 'ownerDocument') !== document ||
      options.stylePropertiesForNode ||
      options.includeStyleProperties ||
      options.onCloneNode ||
      options.onClone ||
      options.plugins?.some(({ transformClone }) => transformClone) ||
      (!group &&
        (!hasDOMProperty('getAnimations', original) ||
          readDOMMethod(original, 'getAnimations')().length))
    )
      return

    const parent = readDOMProperty(copy, 'parentElement')
    if (
      !parent ||
      task.getCloneSource(parent) !== owner(original, 'parentElement')
    )
      return
    const rules = pageInstancePaintRules()
    if (rules.length === instancePaintProperties.length) return
    if (group) {
      if (
        !state.primary.has(copy) ||
        options.fontEmbedCSS ||
        options.onImageErrorHandler ||
        options.filter ||
        options.onEvent
      )
        return
      // Copied styles can observe [style]. Combining sheets or wrapping a
      // sheet in @media can invalidate namespace rules during replay.
      unsafeGroupStyles ??=
        /@namespace\b/i.test(state.pageStyles!()) ||
        queryElements(state.root, 'style, link[rel~="stylesheet" i]').length >
          0 ||
        Boolean(Document.prototype.querySelector.call(document, svgMotion))
      if (unsafeGroupStyles) return
    } else {
      hasSVGAnimation ??= Boolean(
        readDocumentMethod(document, 'querySelector')(svgMotion),
      )
      if (hasSVGAnimation) return
    }

    const source = group
      ? Reflect.get(SVGElement.prototype, 'style', original)
      : readDOMProperty(original as SVGElement, 'style')
    const target = readDOMProperty(copy as SVGElement, 'style')
    const parentStyle = readDOMProperty(parent as HTMLElement, 'style')
    const getSource = group
      ? CSSStyleDeclaration.prototype.getPropertyValue.bind(source)
      : readDOMMethod(source, 'getPropertyValue')
    if (!parentStyle || getSource('all')) return
    if (type === 'g') {
      if (
        Element.prototype.getAnimations?.call(original, { subtree: true })
          .length !== 0
      )
        return
      const children = copyDOMCollection(readDOMProperty(copy, 'children'))
      const definition =
        !rules.length &&
        elementProperty(parent, 'localName') === 'defs' &&
        elementProperty(parent, 'namespaceURI') === svgNamespace
      if (
        definition &&
        children.length === 1 &&
        elementProperty(children[0], 'localName') === 'g'
      ) {
        const shapes = copyDOMCollection(
          elementProperty(children[0], 'children'),
        )
        if (
          shapes.length &&
          shapes.every((shape) =>
            svgGeometryNames.has(elementProperty(shape, 'localName')),
          )
        )
          rememberGroupOpacity(state, original, [copy, children[0], ...shapes])
        queueNestedGroupPaint(state, parent, copy, children[0])
        return
      }
      if (
        !children.length ||
        !children.every(
          (child) =>
            readDOMProperty(child, 'namespaceURI') === svgNamespace &&
            svgGeometryNames.has(readDOMProperty(child, 'localName')),
        )
      )
        return
      if (definition) rememberGroupOpacity(state, original, [copy, ...children])
      // Compare each shape with the group's frozen paint before removing it.
      children.forEach((child) => {
        const shape = task.getCloneSource(child)
        if (shape) restoreCapturedInstancePaint(shape, child, scope, true)
      })
    }
    if (groupChild && !rules.length && unstyledGroupPaint.has(copy))
      queueGroupCurrentColor(state, copy, target)
    const getTarget = readDOMMethod(target, 'getPropertyValue')
    const getParent = readDOMMethod(parentStyle, 'getPropertyValue')
    const hasAttribute = group
      ? Element.prototype.hasAttribute.bind(original)
      : readDOMMethod(original, 'hasAttribute')
    // The visible shape inherits from its copied parent. Its instances inherit
    // from their own <use>, so the inherited snapshot must stay out of the shape.
    instancePaintProperties.forEach((name) => {
      if (
        !rules.includes(name) &&
        !hasAttribute(name) &&
        !getSource(name) &&
        getTarget(name) === getParent(name)
      )
        readDOMMethod(target, 'removeProperty')(name)
    })
  }

  // Replayed selectors can match the rewritten ID or href. Keep explicit
  // clone transformations and snapshots that carry author rules unchanged.
  let canIsolate: boolean | undefined
  const canIsolateLocalIDs = () => {
    const { options } = state
    canIsolate ??=
      !options.onClone &&
      !options.onCloneNode &&
      !options.fontEmbedCSS &&
      !options.plugins?.some(({ transformClone }) => transformClone) &&
      !queryElements(state.root, 'style,link[rel~="stylesheet" i],' + svgMotion)
        .length
    return canIsolate
  }
  const shadowed = (id: string, target: Element) => {
    const named = state.foreignFirst.get(id)
    if (!named || !canIsolateLocalIDs()) return false
    return named.find((node) => elementProperty(node, 'id') === id) !== target
  }
  const copyDefinition = async (
    original: Element,
    scope: Scope,
    fromUse: boolean,
  ): Promise<string | undefined> => {
    state.check()
    const existing = state.copies.get(original)
    const previous = state.aliases.get(original)
    if (previous) {
      if (fromUse && existing)
        restoreCapturedInstancePaint(original, existing, scope)
      return previous
    }
    if (task?.isExcludedSource(original)) {
      const missing = privateId()
      state.aliases.set(original, missing)
      return missing
    }
    if (existing) {
      if (fromUse) restoreCapturedInstancePaint(original, existing, scope)
      // Referenced SVG targets from flattened source trees need a private
      // identity. Preserve unrelated IDs and explicit clone-time ID changes.
      const current = readDOMProperty(existing, 'id')
      const keep =
        current &&
        (state.scopeRoot(scope) === state.scopeRoot(state.sourceScope!)
          ? !shadowed(current, existing)
          : current !== readDOMProperty(original, 'id'))
      const id = keep ? current : privateId()
      writeDOMProperty(existing, 'id', id)
      state.aliases.set(original, id)
      state.afterAwait(await visit(existing, scope))
      return id
    }
    const id =
      !scope.external && !state.ids.has(readDOMProperty(original, 'id'))
        ? readDOMProperty(original, 'id')
        : privateId()
    state.ids.add(id)
    // Reserve the identity before following edges, so cycles cannot recurse.
    state.aliases.set(original, id)
    const copy = scope.external
      ? readDocumentMethod(state.targetDocument!, 'importNode')(original, true)
      : state.afterAwait(
          await (0, state.cloneLocal)(
            original,
            fromUse && canPreserveInstancePaint(original, scope),
          ),
        )
    if (!copy) return undefined
    if (scope.styleHost && scope.stylePolicy) {
      state.afterAwait(
        await freezeSVGFragmentStyles(
          original,
          copy,
          state.scopeRoot(scope),
          scope.styleHost,
          state.afterAwait(await state.styleEnvironment!.getDocument()),
          scope.stylePolicy,
          (text, style) => {
            state.check()
            return rewriteSVGStyleURLs(text, (value) => {
              state.check()
              if (value.startsWith('#')) return undefined
              try {
                return new URL(value, baseFor(style, scope)).href
              } catch {
                // Keep invalid URLs and their native CSS fallback values intact.
                return undefined
              }
            })
          },
          state.pageStyles!,
          (families) => {
            state.check()
            return state.options.fontEmbedCSS != null
              ? Promise.resolve(state.options.fontEmbedCSS)
              : state.options.skipFonts
                ? Promise.resolve('')
                : getSVGStyleFontCSS(
                    families,
                    loadedFontFamilies,
                    state.source,
                    state.options,
                  )
          },
          (error) => {
            state.check()
            task?.check()
            loader.reportFailure(
              'external-svg-font-metrics',
              'font',
              error,
              'preserve',
              { prefix: 'Unable to load a source font for SVG measurement: ' },
            )
          },
          async (text) => {
            state.check()
            let complete = true
            const prepared = state.afterAwait(
              await prepareSVGFileStyle(
                text,
                state.afterAwait(await state.styleEnvironment!.getDocument()),
                scope.stylePolicy!,
                (url) => {
                  state.check()
                  return loader.load(url, 'stylesheet', 'text/css')
                },
                async () => {
                  state.check()
                  task?.check()
                  state.afterAwait(await task?.maybeYieldClone())
                },
                (url, error) => {
                  state.check()
                  complete = false
                  task?.check()
                  if (error instanceof ResourceResolverError) throw error
                  loader.reportFailure(url, 'stylesheet', error, 'omit')
                },
              ),
            )
            return { text: prepared, complete }
          },
          (node) => baseFor(node, scope),
          scope.url,
          nativeStylesheetPaintPolicy,
          mayUseInactiveFill(original, scope)
            ? state.afterAwait(
                await inactiveFillDependenciesSafe(original, scope),
              )
            : false,
        ),
      )
    }
    readDOMMethod(copy, 'setAttribute')('id', id)
    const register = (native: Element, node: Element) => {
      state.check()
      const old = state.copies.get(native)
      if (old && !state.primary.has(old)) {
        readDOMMethod(node, 'replaceWith')(old)
        return
      }
      state.origins.set(node, { source: native, scope })
      if (!old) state.copies.set(native, node)
      if (readDOMProperty(native, 'id') && node !== copy) {
        const alias =
          old && state.primary.has(old)
            ? privateId()
            : state.aliases.get(native) ||
              (scope.external || state.ids.has(readDOMProperty(native, 'id'))
                ? privateId()
                : readDOMProperty(native, 'id'))
        state.ids.add(alias)
        if (!old || !state.primary.has(old)) state.aliases.set(native, alias)
        readDOMMethod(node, 'setAttribute')('id', alias)
      }
      if (scope.external) {
        copyDOMCollection(readDOMProperty(native, 'children')).forEach(
          (child, index) => {
            state.check()
            return register(
              child,
              readDOMProperty(readDOMProperty(node, 'children'), index),
            )
          },
        )
      }
    }
    register(original, copy)
    if (!scope.external) {
      copyDOMCollection(readDOMMethod(copy, 'querySelectorAll')('*')).forEach(
        (node) => {
          state.check()
          const native = task?.getCloneSource(node)
          if (native && readDOMMethod(copy, 'contains')(node))
            register(native, node)
        },
      )
    }
    append(copy)
    state.afterAwait(await visit(copy, scope))
    return id
  }
  const fragmentMode = async (kind: keyof SVGFragmentDecoding) => {
    state.check()
    state.fragmentDecoding ||= measureSVGFragmentDecoding(
      state.targetDocument!,
      state.options,
    )
    return state.afterAwait(await state.fragmentDecoding)[kind]
  }
  const localReference = async (
    id: string,
    kind: keyof SVGFragmentDecoding,
  ) => {
    const escaped = encodeURIComponent(id)
    if (escaped === id) return '#' + escaped
    return '#' + encodeLocalSVGFragment(id, escaped, await fragmentMode(kind))
  }
  // A native observation only applies when neither the external carrier nor
  // its target receives a cache buster. Object URLs keep their original keys.
  const changesRequest = (scope: Scope, href: string) =>
    state.options.cacheBust &&
    (!href.startsWith('blob:') ||
      (scope.external && !scope.url.startsWith('blob:')))
  const reference = async (
    value: string,
    original: Element,
    scope: Scope,
    link?: Element,
    directFill = false,
  ) => {
    state.check()
    if (!value.trim()) return value
    const instance =
      link && readDOMProperty(link, 'localName') === 'use' ? link : undefined
    const kind = link ? 'link' : 'paint'
    let target: URL
    let id: string | undefined
    try {
      target = new URL(value, baseFor(original, scope))
      const fragment = target.hash.slice(1)
      id = decodeSVGFragment(fragment)
      const authoredFragment = value.startsWith('#')
        ? value.slice(1)
        : undefined
      if (fragment.includes('%') || authoredFragment?.includes('%')) {
        const charset = readDocumentProperty(
          readDOMProperty(original, 'ownerDocument'),
          'characterSet',
        )
        if (
          id === undefined ||
          authoredFragment?.includes('%') ||
          charset !== 'UTF-8'
        ) {
          // A short fragment and a full URL can use different decoders.
          id = decodeSVGFragment(
            fragment,
            authoredFragment,
            await fragmentMode(kind),
            charset,
          )
        }
      }
    } catch {
      state.check()
      return value
    }
    if (id === undefined) return value
    if (!target.hash && !instance) return scope.external ? target.href : value
    target.hash = ''
    const local = value.startsWith('#') || target.href === scope.url
    const edgeKey = JSON.stringify([target.href, id])
    const active = instance && state.activeUses.get(edgeKey)
    if (active) {
      const alias = state.aliases.get(active)
      if (alias) return localReference(alias, kind)
    }
    let owner: Scope
    let definition: Element | undefined
    try {
      if (instance && !id && !local) {
        const policy = state.afterAwait(await nativeStylePolicy())
        if (policy && !policy.whole) return ''
      }
      owner = local
        ? scope
        : target.href === state.sourceScope!.url
          ? state.sourceScope!
          : state.afterAwait(await loadScope(target.href))
      // Nested instances can inherit different styles within the same SVG file.
      if (owner.external && instance) {
        const policy = state.afterAwait(await nativeStylePolicy())
        if (policy) {
          const fragmentScope = scope.external
            ? scope.fragmentScope
            : !owner.custom || nativeInstance(instance, value)
              ? scope
              : undefined
          const key = JSON.stringify([
            owner.url,
            svgStyleContextKey(instance),
            fragmentKey(fragmentScope),
          ])
          let styled = state.styledScopes.get(key)
          if (!styled) {
            styled = {
              ...owner,
              root: readDocumentMethod(
                state.scopeRoot(owner),
                'cloneNode',
              )(true) as Document,
              ids: undefined,
              styleHost: instance,
              stylePolicy: policy,
              fragmentScope,
            }
            state.styledScopes.set(key, state.ownScope(styled))
          }
          owner = styled
        }
      }
      definition = id
        ? find(owner, id)
        : readDocumentProperty(state.scopeRoot(owner), 'nodeType') ===
            Node.DOCUMENT_NODE
          ? readDocumentProperty(
              state.scopeRoot(owner) as Document,
              'documentElement',
            )
          : readDocumentProperty(state.scopeRoot(owner), 'nodeType') ===
              Node.ELEMENT_NODE
            ? (state.scopeRoot(owner) as Element)
            : undefined
      if (
        !definition ||
        readDOMProperty(definition, 'namespaceURI') !== svgNamespace
      )
        definition = undefined
      if (!definition && owner.external)
        throw new Error(`SVG symbol not found: ${target.href}#${id}`)
    } catch (error) {
      state.check()
      task?.check()
      if (error instanceof ResourceResolverError) throw error
      loader.reportFailure(target.href, 'image', error, 'preserve')
      return value
    }
    if (!definition) {
      // A missing use target or paint template must stay unresolved after
      // flattening. Preserve already localized iframe aliases.
      const paintRoot = link && task?.paintRoots?.get(link)
      if (
        (instance || (paintRoot && paintRoot === state.scopeRoot(scope))) &&
        value.startsWith('#') &&
        state.ids.has(id) &&
        canIsolateLocalIDs()
      ) {
        const href =
          Element.prototype.getAttributeNS.call(original, null, 'href') ??
          Element.prototype.getAttributeNS.call(
            original,
            xlinkNamespace,
            'href',
          ) ??
          Element.prototype.getAttributeNS.call(original, null, 'xlink:href')
        if (value === href) {
          // A source may have been renamed since cloning. A matching
          // snapshot node in this scope is not evidence of a missing target.
          const matches = copyDOMCollection(
            queryElements(state.root, '#' + CSS.escape(id)),
          )
          if (
            matches.length &&
            matches.every((node) => {
              const origin = state.origins.get(node)
              return (
                origin &&
                origin.scope !== scope &&
                (instance ||
                  task?.paintRoots?.get(node) === state.scopeRoot(origin.scope))
              )
            })
          )
            return '#' + privateId()
        }
      }
      if (
        link &&
        readDOMProperty(link, 'localName') === 'feImage' &&
        state.ids.has(id) &&
        getSVGReference(original) === value
      ) {
        const collision = queryCaptureRoot(
          state.root,
          'querySelector',
          '#' + CSS.escape(id),
        )
        const origin = collision && state.origins.get(collision)
        if (origin && origin.scope !== scope) return '#' + privateId()
      }
      // A previous iframe pass may already have localized this reference.
      return value
    }
    // A file loaded for <use> may expand local fragments while declining a
    // second file. Retain the resolver result for explicitly supplied content.
    if (
      instance &&
      scope.external &&
      scope.stylePolicy &&
      owner.external &&
      owner.url !== scope.url &&
      owner.url === target.href &&
      !scope.custom &&
      !owner.custom &&
      ['http:', 'https:', 'blob:'].includes(target.protocol) &&
      target.origin === new URL(scope.url).origin &&
      target.origin === new URL(state.sourceScope!.url).origin &&
      supportedSafari272() &&
      !state.options.onClone &&
      !state.options.onCloneNode &&
      !state.options.fetchRequestInit &&
      !changesRequest(scope, target.href) &&
      state.options.includeQueryParams !== false &&
      !state.options.plugins?.some(({ transformClone }) => transformClone) &&
      !readDocumentMethod(state.scopeRoot(scope), 'querySelector')(svgMotion) &&
      state.afterAwait(await nativeCrossFileUsePaint()) === false
    )
      return ''
    if (
      directFill &&
      owner.external &&
      !owner.custom &&
      owner.url === target.href &&
      (target.protocol === 'http:' ||
        target.protocol === 'https:' ||
        (target.protocol === 'blob:' &&
          target.origin !== 'null' &&
          target.href !== scope.url)) &&
      target.origin === new URL(scope.url).origin &&
      readDOMProperty(definition, 'localName') === 'pattern' &&
      !getSVGReference(definition) &&
      !readDocumentMethod(state.scopeRoot(owner), 'querySelector')(svgMotion)
    ) {
      const nativePaint = state.afterAwait(await nativeDirectPatternPaint())
      if (
        nativePaint !== undefined &&
        task?.svgShapeGrid &&
        readDOMProperty(original, 'localName') !== 'rect'
      )
        task.svgShapePaint = true
      if (nativePaint === false) return ''
    }
    // Context-specific copies still share a reserved identity on a cyclic path.
    if (instance) state.activeUses.set(edgeKey, definition)
    try {
      const alias = state.afterAwait(
        await copyDefinition(definition, owner, instance !== undefined),
      )
      if (instance && state.groupOpacity.has(definition)) {
        const style = Reflect.get(SVGElement.prototype, 'style', instance)
        const opacity = plainFillOpacity(style)
        if (opacity === '0') state.transparentUses.add(instance)
        if (
          opacity === '1' &&
          CSSStyleDeclaration.prototype.getPropertyValue.call(
            style,
            'visibility',
          ) === 'hidden'
        )
          state.hiddenUses.add(instance)
      }
      return alias ? localReference(alias, kind) : value
    } finally {
      if (instance) state.activeUses.delete(edgeKey)
    }
  }
  const patternFillFallback = (value: string, paint: SVGPaintInput) => {
    const { original, scope } = state.read(paint)
    const name = readDOMProperty(original, 'localName')
    if (
      readDOMProperty(original, 'namespaceURI') !== svgNamespace ||
      (name !== 'rect' &&
        (!task?.svgShapeGrid ||
          !['circle', 'ellipse', 'path', 'polygon', 'polyline'].includes(
            name,
          ))) ||
      state.options.onClone ||
      state.options.onCloneNode ||
      state.options.style?.fill !== undefined ||
      state.options.fetchRequestInit ||
      state.options.includeQueryParams === false ||
      state.options.plugins?.some(({ transformClone }) => transformClone)
    )
      return undefined
    const fill = explicitSVGFill(value)
    if (!fill || fill.url.startsWith('#')) return undefined
    const style = readDOMProperty(original as SVGElement, 'style')
    const authored = explicitSVGFill(
      readDOMMethod(style, 'getPropertyValue')('fill') ||
        readDOMMethod(original, 'getAttribute')('fill') ||
        '',
    )
    if (!authored || authored.url.startsWith('#')) return undefined
    try {
      const base = baseFor(original, scope)
      const href = new URL(fill.url, base).href
      if (changesRequest(scope, href) || new URL(authored.url, base).href !== href)
        return undefined
      if (scope.external) {
        const host = scope.styleHost
        const native = host && task?.getCloneSource(host)
        const nativeHref = native && getSVGReference(native)
        const owner = state.scopeRoot(scope)
        const carrier = new URL(scope.url)
        // On a native <use> instance an absolute paint URL is resolved from
        // the page, even when it identifies the file that declared the paint.
        // A fragment-only reference still goes through native SVG scope rules.
        if (
          !scope.stylePolicy ||
          scope.stylePolicy.page ||
          scope.custom ||
          !['http:', 'https:', 'blob:'].includes(carrier.protocol) ||
          carrier.origin === 'null' ||
          carrier.origin !== new URL(state.sourceScope!.url).origin ||
          !/^(?:https?:\/\/|blob:|\/)/i.test(authored.url) ||
          !host ||
          !native ||
          !nativeHref ||
          !nativeInstance(host, nativeHref) ||
          withoutHash(
            new URL(nativeHref, readDOMProperty(native, 'baseURI')).href,
          ) !== scope.url ||
          readDOMMethod(original, 'closest')('pattern,mask,marker,clipPath') ||
          readDocumentMethod(
            owner,
            'querySelector',
          )(svgMotion + ',style,link') ||
          copyDOMCollection(readDOMProperty(owner, 'childNodes')).some(
            (node) =>
              readDOMProperty(node, 'nodeType') ===
              Node.PROCESSING_INSTRUCTION_NODE,
          )
        )
          return undefined
        return fill.fallback
      }
      const document = readDOMProperty(original, 'ownerDocument')
      const view = readDocumentProperty(document, 'defaultView')
      const getAnimations = readDOMProperty(original, 'getAnimations')
      if (
        !view ||
        !readDOMProperty(original, 'isConnected') ||
        document !== readDOMProperty(state.source, 'ownerDocument') ||
        document !== state.scopeRoot(scope) ||
        readDOMMethod(
          original,
          'closest',
        )('defs,symbol,pattern,mask,marker,clipPath') ||
        typeof getAnimations !== 'function' ||
        Reflect.apply(getAnimations, original, []).length !== 0 ||
        readDocumentMethod(document, 'querySelector')(svgMotion)
      )
        return undefined
      const computed = explicitSVGFill(
        readDOMMethod(
          readDOMMethod(view, 'getComputedStyle')(original),
          'getPropertyValue',
        )('fill'),
      )
      if (
        computed &&
        !computed.url.startsWith('#') &&
        new URL(computed.url, base).href === href
      )
        return fill.fallback
    } catch {
      // The ordinary reference path handles unresolvable paint URLs.
    }
    return undefined
  }
  function paintValue(
    value: string,
    original: Element,
    scope: Scope,
    property: string,
  ) {
    state.check()
    return paintScope(value, state.hold({ original, scope }), property)
  }
  async function paintScope(
    value: string,
    paint: SVGPaintInput,
    property: string,
  ) {
    state.check()
    try {
      const fallback =
        property === 'fill' ? patternFillFallback(value, paint) : undefined
      let frozenFill: string | undefined
      const resolvedValue = state.afterAwait(
        await rewriteSVGStyleURLsAsync(value, async (url) => {
          state.check()
          let resolved = url
          if (property.startsWith('background') || property === 'cursor') {
            if (state.read(paint).scope.external)
              resolved = new URL(
                resolved,
                baseFor(state.read(paint).original, state.read(paint).scope),
              ).href
          } else {
            resolved = state.afterAwait(
              await reference(
                resolved,
                state.read(paint).original,
                state.read(paint).scope.external &&
                  state.read(paint).scope.stylePolicy?.fragment === 'page' &&
                  resolved.startsWith('#')
                  ? state.read(paint).scope.fragmentScope ||
                      state.read(paint).scope
                  : state.read(paint).scope,
                undefined,
                fallback !== undefined,
              ),
            )
            if (resolved === '') frozenFill = fallback
          }
          return resolved === url ? undefined : resolved
        }),
      )
      return frozenFill ?? resolvedValue
    } finally {
      state.release(paint)
    }
  }
  // A same-document feImage URL can paint a local SVG element. Loading
  // the page as an image instead makes the decoder receive HTML.
  function filterImageHref(
    href: string,
    node: Element,
    original: Element,
    scope: Scope,
  ) {
    if (
      href.startsWith('#') ||
      !href.includes('#') ||
      scope.external ||
      !/^https?:/.test(scope.url) ||
      /\s$/.test(href) ||
      !canIsolateLocalIDs()
    )
      return href
    const base = baseFor(original, scope)
    if (base !== readDOMProperty(node, 'baseURI')) return href
    let target: URL
    try {
      target = new URL(href, base)
    } catch {
      return href
    }
    const fragment = target.hash
    target.hash = ''
    // Keep ambiguous decoders, missing targets and other URLs (including
    // different queries) on the normal resolver and error handling path.
    if (!fragment || fragment.includes('%') || target.href !== scope.url)
      return href
    const tile = find(scope, fragment.slice(1))
    return tile && readDOMProperty(tile, 'namespaceURI') === svgNamespace
      ? fragment
      : href
  }
  async function visit(node: Element, fallback: Scope): Promise<void> {
    state.check()
    if (state.visited.has(node)) return
    state.visited.add(node)
    task?.check()
    state.afterAwait(await task?.maybeYieldClone())
    const origin = state.origins.get(node)
    const original = origin?.source || state.source
    const scope = origin?.scope || fallback
    if (readDOMProperty(node, 'namespaceURI') === svgNamespace) {
      let href = getSVGReference(node)
      const name = readDOMProperty(node, 'localName')
      if (href && name === 'feImage' && origin)
        href = filterImageHref(href, node, original, scope)
      if (
        href &&
        (definitionLinks.has(name) ||
          (name === 'feImage' && href.startsWith('#')))
      )
        setSVGReference(
          node,
          state.afterAwait(await reference(href, original, scope, node)),
        )
      else if (href && scope.external && ['image', 'feImage'].includes(name))
        setSVGReference(node, new URL(href, baseFor(original, scope)).href)
      const attributes = copyDOMCollection(readDOMProperty(node, 'attributes'))
      for (let index = 0; index < attributes.length; index += 1) {
        const attribute = attributes[index]
        if (paintPropertySet.has(readDOMProperty(attribute, 'localName'))) {
          writeDOMProperty(
            attribute,
            'value',
            state.afterAwait(
              // eslint-disable-next-line no-await-in-loop
              await paintValue(
                readDOMProperty(attribute, 'value'),
                original,
                scope,
                readDOMProperty(attribute, 'localName'),
              ),
            ),
          )
        }
      }
    }
    const style = readDOMProperty(node as HTMLElement, 'style')
    if (style) {
      for (let index = 0; index < paintProperties.length; index += 1) {
        const property = paintProperties[index]
        if (
          readDOMMethod(style, 'getPropertyValue')(property).includes('url(')
        ) {
          const value = state.afterAwait(
            // eslint-disable-next-line no-await-in-loop
            await paintValue(
              readDOMMethod(style, 'getPropertyValue')(property),
              original,
              scope,
              property,
            ),
          )
          readDOMMethod(style, 'setProperty')(
            property,
            value,
            readDOMMethod(style, 'getPropertyPriority')(property),
          )
        }
      }
    }
    const children = copyDOMCollection(readDOMProperty(node, 'children'))
    for (let index = 0; index < children.length; index += 1) {
      // eslint-disable-next-line no-await-in-loop
      state.afterAwait(await visit(children[index], scope))
    }
  }
  state.afterAwait(await visit(state.root, state.sourceScope!))
  // A nested use can carry its definition parent's computed color into an
  // instance. Check the completed graph, including definitions added by visit,
  // and only unfreeze paint for direct uses in anonymous top-level SVGs.
  if (
    (state.groupPaint.length || state.groupOpacity.size) &&
    !queryElements(
      state.root,
      'use[id], :not(svg) > use, svg[id] > use, svg svg > use',
    ).length
  ) {
    // Invisible layers can expose a mispainted use underneath, even
    // from a different definition. Leave mixed or shared graphs unchanged.
    // Use the actual queued shape, independent of unrelated defs order.
    const stroke = state.groupPaint.find(
      ([, paint, node]) => node && paint === 'stroke',
    )?.[2]
    if (state.groupOpacity.size || stroke) {
      const uses = copyDOMCollection(queryElements(state.root, 'use, feImage'))
      if (stroke && uses.length === 1) restoreIconStroke(state, uses[0], stroke)
      const restore = (name: string) => {
        state.groupOpacity.forEach((styles) => {
          styles.forEach((style) => state.groupPaint.push([style, name]))
        })
      }
      if (uses.every((node) => state.transparentUses.has(node)))
        restore('fill-opacity')
      if (
        uses.length &&
        state.inheritsVisibility &&
        uses.every((node) => state.hiddenUses.has(node)) &&
        !Object.keys(state.options.style ?? {}).length &&
        isolatedIcon(state)
      )
        restore('visibility')
    }
    state.groupPaint.forEach(([style, name]) => {
      CSSStyleDeclaration.prototype.removeProperty.call(style, name)
    })
  }
}
