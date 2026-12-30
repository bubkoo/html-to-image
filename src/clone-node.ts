import {
  canMatchSelector,
  copyDOMCollection,
  queryCaptureRoot,
  readDOMMethod,
  readDOMProperty,
  readOptionalDOMMethod,
  writeDOMProperty,
} from './dom.js'
import {
  readDocumentMethod,
  readDocumentProperty,
  readOptionalDocumentProperty,
} from './document.js'
import type { Options } from './types.js'
import { rememberEmptyPath } from './style-serialization.js'
import { applyStyle } from './apply-style.js'
import { clonePseudoElements } from './clone-pseudos.js'
import {
  createImage,
  toArray,
  isInstanceOfElement,
  getStyleProperties,
} from './util.js'
import { getMimeType } from './mimes.js'
import { getResourceLoader, resourceToDataURL } from './dataurl.js'
import { rememberFilterImage, rememberResponsiveImage } from './embed-images.js'
import { getTask } from './task.js'
import { freezeVideoRaster } from './webkit-video-raster.js'
import {
  embedSVGReferences,
  getSVGReference,
  svgHrefWriter,
  rememberSVGGroupPaint,
  paintTemplates,
  restoreSVGInstancePaint,
} from './svg-references.js'
import { rewriteSVGStyleURLs } from './svg-style-imports.js'
import { cloneScrollState } from './clone-scroll.js'
import { normalizeDocumentViewport } from './document-viewport.js'
import { cloneFragmentedBlockSize } from './clone-fragments.js'
import { preserveNestedBlockSize } from './nested-block-size.js'
import {
  normalizeRootInsets,
  normalizeRootLayout,
  type RootLayoutPlan,
} from './root-layout.js'
import { rememberFixedHookBaseline } from './root-fixed-origin.js'
import { getStyleParent, nodeProperty, nodeRoot } from './style-parent.js'
import { protectAssignedStyles } from './slot-colors.js'
import { restoreLegacyTextStroke } from './text-stroke.js'
import { restoreNativeProgressAppearance } from './progress-appearance.js'
import { prepareBodyCanvasBackground } from './body-canvas-background.js'
import { bindContentVisibility } from './content-visibility.js'
import {
  prepareInlineStylePriority,
  hasInlinePriority,
  recordCopiedInlineStyle,
  restoreCopiedInlinePriority,
  clearInlineStylePriority,
} from './inline-style-priority.js'
import {
  cloneScrollbarStyles,
  beginScrollbarStyleScope,
  freezeScrollbarPresence,
} from './clone-scrollbars.js'

function createCloneDocument(source: Document) {
  // A detached element in a browsing document can still load resources in
  // WebKit when styles or image loading attributes change.
  const copy = readDOMMethod(
    readDocumentProperty(source, 'implementation'),
    'createHTMLDocument',
  )()
  const base = Reflect.apply(
    readDocumentProperty(copy, 'createElement'),
    copy,
    ['base'],
  ) as HTMLBaseElement
  writeDOMProperty(base, 'href', readDocumentProperty(source, 'baseURI'))
  readDOMMethod(readDocumentProperty(copy, 'head'), 'append')(base)
  return copy
}

async function cloneCanvasElement(canvas: HTMLCanvasElement, options: Options) {
  const dataURL = readDOMMethod(canvas, 'toDataURL')()
  if (dataURL === 'data:,') {
    return readDOMMethod(canvas, 'cloneNode')(false) as HTMLCanvasElement
  }
  return createImage(dataURL, options)
}

async function cloneVideoElement(video: HTMLVideoElement, options: Options) {
  const poster = readDOMProperty(video, 'poster')
  const currentSrc = readDOMProperty(video, 'currentSrc')
  const ready = readDOMProperty(video, 'readyState')
  const width = readDOMProperty(video, 'videoWidth')
  const height = readDOMProperty(video, 'videoHeight')
  const hasCurrentData = ready >= readDOMProperty(video, 'HAVE_CURRENT_DATA')
  const emptyBox =
    ready === readDOMProperty(video, 'HAVE_NOTHING') ||
    (!!currentSrc && hasCurrentData && width === 0 && height === 0)
  // An empty HTML poster attribute can reflect the document's base URL.
  if (
    emptyBox &&
    (!poster ||
      Element.prototype.getAttributeNS.call(video, null, 'poster') === '')
  ) {
    // Pending and audio-only media still have a visible styled box.
    const empty = readDocumentMethod(document, 'createElement')('canvas')
    return createImage(readDOMMethod(empty, 'toDataURL')(), options)
  }
  // A MediaStream can have a decoded frame while currentSrc is empty.
  // Prior playback distinguishes a paused visible frame from the preroll poster.
  if (
    currentSrc ||
    (readDOMProperty(video, 'srcObject') &&
      hasCurrentData &&
      width > 0 &&
      height > 0 &&
      (!poster ||
        !readDOMProperty(video, 'paused') ||
        readDOMProperty(readDOMProperty(video, 'played'), 'length') > 0))
  ) {
    const encodeFrame = (frame: CanvasImageSource, readFrequently = false) => {
      const canvas = readDocumentMethod(document, 'createElement')('canvas')
      const context = readDOMMethod(canvas, 'getContext')
      const ctx = readFrequently
        ? context('2d', { willReadFrequently: true })
        : context('2d')
      if (readFrequently && !ctx) return ''
      writeDOMProperty(canvas, 'width', width)
      writeDOMProperty(canvas, 'height', height)
      ctx?.drawImage(frame, 0, 0, width, height)
      return readDOMMethod(canvas, 'toDataURL')()
    }
    const dataURL =
      freezeVideoRaster(video, options, encodeFrame) ?? encodeFrame(video)
    return createImage(dataURL, options)
  }

  const contentType = getMimeType(poster)
  const dataURL = await resourceToDataURL(
    poster,
    contentType,
    options,
    'poster',
    'reject',
  )
  try {
    return await createImage(dataURL, options)
  } catch (error) {
    if (dataURL) {
      const diagnostic = getResourceLoader(options).reportFailure(
        poster,
        'image',
        error,
        'reject',
        {
          reason: 'decode',
        },
      )
      if (error instanceof Error && Object.isExtensible(error))
        Object.assign(error, { diagnostic })
    }
    throw error
  }
}

async function cloneIFrameElement(
  iframe: HTMLIFrameElement,
  options: Options,
  targetDocument: Document,
  resolveSymbols: boolean,
) {
  let sourceBody: HTMLElement | null = null
  try {
    sourceBody =
      readOptionalDocumentProperty(
        readDOMProperty(iframe, 'contentDocument'),
        'body',
      ) || null
  } catch {
    // Reading an inaccessible document may fail; user clone failures must not.
  }
  if (sourceBody) {
    const body = await cloneNode(
      sourceBody,
      options,
      true,
      resolveSymbols,
      targetDocument,
    )
    const viewport = readDocumentMethod(targetDocument, 'createElement')('div')
    readDOMMethod(viewport, 'appendChild')(body!)
    return viewport
  }

  return readDocumentMethod(targetDocument, 'importNode')(iframe, false)
}

async function cloneSingleNode<T extends HTMLElement>(
  node: T,
  options: Options,
  targetDocument: Document,
  resolveSymbols: boolean,
  isRoot?: boolean,
): Promise<HTMLElement> {
  if (isInstanceOfElement(node, HTMLCanvasElement)) {
    return readDocumentMethod(
      targetDocument,
      'adoptNode',
    )(await cloneCanvasElement(node, options))
  }

  if (isInstanceOfElement(node, HTMLVideoElement)) {
    return readDocumentMethod(
      targetDocument,
      'adoptNode',
    )(await cloneVideoElement(node, options))
  }

  if (isInstanceOfElement(node, HTMLIFrameElement)) {
    return cloneIFrameElement(node, options, targetDocument, resolveSymbols)
  }

  const copy = readDocumentMethod(targetDocument, 'importNode')(node, false)
  if (isInstanceOfElement(node, HTMLImageElement)) {
    // Keep the source document's URL resolution when importing iframe content.
    const image = copy as unknown as HTMLImageElement
    if (readDOMMethod(node, 'getAttribute')('src'))
      writeDOMProperty(image, 'src', readDOMProperty(node, 'src'))
    rememberResponsiveImage(node, image, options, isRoot)
  } else if (isInstanceOfElement(node, SVGImageElement)) {
    const href = getSVGReference(node)
    if (href) {
      try {
        svgHrefWriter(copy)(
          new URL(href, readDOMProperty(node, 'baseURI')).href,
        )
        readDOMMethod(copy, 'removeAttributeNS')(
          'http://www.w3.org/1999/xlink',
          'href',
        )
      } catch {
        // Keep malformed references for the normal resource error path.
      }
    }
  } else {
    const name = readDOMProperty(copy, 'localName')
    if (
      name === 'feImage' &&
      readDOMProperty(copy, 'namespaceURI') === svgNamespace
    ) {
      rememberFilterImage(node, copy)
    } else if (
      paintTemplates.includes(name) &&
      readDOMProperty(copy, 'namespaceURI') === svgNamespace
    ) {
      // A template may move to another tree before resource resolution.
      const task = getTask(options)
      const root = nodeRoot(node)
      if (task && root) {
        task.paintRoots ??= new WeakMap()
        task.paintRoots.set(copy, root)
      }
    }
  }
  return copy
}

const isSlotElement = (node: HTMLElement): node is HTMLSlotElement =>
  readDOMProperty(node, 'tagName') != null &&
  readDOMProperty(node, 'tagName').toUpperCase() === 'SLOT'

const svgNamespace = 'http://www.w3.org/2000/svg'

type StyleDeclarations = {
  properties: readonly string[]
  values: readonly string[]
}

type SiblingPathStyles = {
  parent: Element
  consecutiveMisses: number
  standardProperties?: {
    owner: Document
    names: readonly string[]
  }
  last?: {
    attributes: readonly (readonly [string | null, string])[]
    declarations: StyleDeclarations
    template: HTMLElement
  }
}

type SVGCloneStyles = {
  pathStyles?: SiblingPathStyles
  preserveInstancePaint?: boolean
}

async function cloneChildren<T extends HTMLElement>(
  nativeNode: T,
  clonedNode: T,
  options: Options,
  targetDocument: Document,
  resolveSymbols: boolean,
  rootLayout?: RootLayoutPlan,
  preserveInstancePaint?: boolean,
): Promise<T> {
  let children: T[]
  let shadow: ShadowRoot | null = null

  if (
    isSlotElement(nativeNode) &&
    readDOMProperty(nativeNode, 'assignedNodes')
  ) {
    const assigned = readDOMMethod(nativeNode, 'assignedNodes')()
    children = toArray<T>(
      assigned.length ? assigned : readDOMProperty(nativeNode, 'childNodes'),
    )
  } else if (isInstanceOfElement(nativeNode, HTMLIFrameElement)) {
    // The iframe adapter has already cloned its body and descendants.
    return clonedNode
  } else {
    shadow = readDOMProperty(nativeNode, 'shadowRoot')
    children = toArray<T>(readDOMProperty(shadow ?? nativeNode, 'childNodes'))
  }

  if (
    children.length === 0 ||
    isInstanceOfElement(nativeNode, HTMLVideoElement)
  ) {
    return clonedNode
  }

  const pathStyles: SiblingPathStyles | undefined =
    children.length > 1 &&
    readDOMProperty(nativeNode, 'namespaceURI') === svgNamespace
      ? { parent: nativeNode, consecutiveMisses: 0 }
      : undefined
  const svgStyles =
    pathStyles || preserveInstancePaint
      ? { pathStyles, preserveInstancePaint }
      : undefined
  await children.reduce(
    (deferred, child) =>
      deferred
        .then(() =>
          cloneNode(
            child,
            options,
            false,
            resolveSymbols,
            targetDocument,
            rootLayout,
            svgStyles,
          ),
        )
        .then((clonedChild: HTMLElement | null) => {
          if (clonedChild) {
            readDOMMethod(clonedNode, 'appendChild')(clonedChild)
          }
        }),
    Promise.resolve(),
  )

  if (shadow) protectAssignedStyles(shadow, clonedNode, options)
  return clonedNode
}

function computedStyle(node: Element) {
  return readDOMMethod(
    readDocumentProperty(
      readDOMProperty(node, 'ownerDocument'),
      'defaultView',
    ) || window,
    'getComputedStyle',
  )(node)
}

function cloneCSSStyle<T extends HTMLElement>(
  nativeNode: T,
  clonedNode: T,
  options: Options,
  selected?: readonly string[],
  isRoot?: boolean,
  prepared?: { style: CSSStyleDeclaration; declarations: StyleDeclarations },
) {
  const targetStyle = readDOMProperty(clonedNode, 'style')
  if (!targetStyle) {
    return
  }

  const sourceStyle = prepared?.style ?? computedStyle(nativeNode)
  const declarations = prepared?.declarations
  const task = getTask(options)
  if (task && selected == null && !(clonedNode instanceof HTMLElement))
    rememberSVGGroupPaint(nativeNode, clonedNode)
  const priority = prepareInlineStylePriority(
    Reflect.apply(Element.prototype.getAttribute, nativeNode, ['style']),
    readDOMProperty(clonedNode, 'ownerDocument'),
  )
  try {
    // Keep native cssText declaration order, then restore only copied flags.
    if (readDOMProperty(sourceStyle, 'cssText') && selected == null) {
      writeDOMProperty(
        targetStyle,
        'cssText',
        readDOMProperty(sourceStyle, 'cssText'),
      )
      writeDOMProperty(
        targetStyle,
        'transformOrigin',
        readDOMProperty(sourceStyle, 'transformOrigin'),
      )
      if (priority)
        copyDOMCollection(targetStyle).forEach((name) =>
          recordCopiedInlineStyle(
            priority,
            name,
            readDOMMethod(targetStyle, 'getPropertyValue')(name),
          ),
        )
    } else {
      let inheritedStyle: CSSStyleDeclaration | undefined
      const parent = isRoot ? null : getStyleParent(nativeNode)
      const getValue = readDOMMethod(sourceStyle, 'getPropertyValue')
      const setProperty = readDOMMethod(targetStyle, 'setProperty')
      const properties =
        declarations?.properties ?? getStyleProperties(sourceStyle, selected)
      properties.forEach((name, index) => {
        let value = declarations?.values[index] ?? getValue(name)
        if (
          selected == null &&
          parent &&
          name.startsWith('--') &&
          !(priority && hasInlinePriority(priority, name))
        ) {
          // Equal inherited variables are already available from the copied ancestor.
          if (task) {
            if (value === task.getInheritedStyleValue(parent, name)) return
          } else {
            inheritedStyle ||= readDOMMethod(
              readDocumentProperty(
                readDOMProperty(nativeNode, 'ownerDocument'),
                'defaultView',
              ) || window,
              'getComputedStyle',
            )(parent)
            if (
              value === readDOMMethod(inheritedStyle, 'getPropertyValue')(name)
            )
              return
          }
        }
        if (
          name === 'display' &&
          value === 'inline' &&
          isInstanceOfElement(nativeNode, HTMLIFrameElement)
        ) {
          value = 'block'
        }

        if (name === 'd' && readDOMMethod(clonedNode, 'getAttribute')('d')) {
          value = `path(${readDOMMethod(clonedNode, 'getAttribute')('d')})`
        }

        // Computed styles contain resolved values. Restore authored inline
        // priorities from the source declaration after copying those values.
        if (
          name === 'background-size' &&
          task?.naturalSecondLayers &&
          /^\d+px \d+px, auto(?: auto)?$/.test(value)
        ) {
          // WebKit can serialize a single repeated size as "size, auto".
          // Remember explicit second-layer sizing before writing the clone.
          task.naturalSecondLayers.add(clonedNode)
        }
        setProperty(name, value)
        if (priority) recordCopiedInlineStyle(priority, name, value)
      })
    }
    if (priority) restoreCopiedInlinePriority(priority, targetStyle)
  } finally {
    if (priority) clearInlineStylePriority(priority)
  }
  if (task && (selected == null || task.textStroke.ancestors.has(nativeNode)))
    restoreLegacyTextStroke(nativeNode, targetStyle, task.textStroke)
  if (
    task &&
    selected == null &&
    isInstanceOfElement(nativeNode, HTMLProgressElement)
  ) {
    task.progressAuthorStyles ??= new WeakMap()
    restoreNativeProgressAppearance(
      nativeNode,
      targetStyle,
      task.progressAuthorStyles,
    )
  }
  cloneFragmentedBlockSize(
    nativeNode,
    clonedNode,
    sourceStyle,
    selected,
    isRoot,
  )
  return sourceStyle
}

/** Keep a native styled copy for consecutive ordinary SVG paths with equal styles. */
function cloneSiblingPathStyle<T extends HTMLElement>(
  nativeNode: T,
  clonedNode: T,
  options: Options,
  cache: SiblingPathStyles,
): { copy: T; style: CSSStyleDeclaration } | undefined {
  // A few failed comparisons are enough to identify an unshared sibling group.
  // Let the regular copy loop handle the rest without building more templates.
  if (cache.consecutiveMisses >= 3) return undefined
  if (
    readDOMProperty(clonedNode, 'namespaceURI') !== svgNamespace ||
    readDOMProperty(clonedNode, 'localName') !== 'path' ||
    readDOMProperty(clonedNode, 'prefix') !== null ||
    readDOMProperty(nativeNode, 'firstChild') ||
    getStyleParent(nativeNode) !== cache.parent ||
    readDOMMethod(clonedNode, 'hasAttribute')('style') ||
    !/^\s*[mM]/.test(readDOMMethod(clonedNode, 'getAttribute')('d') ?? '')
  )
    return undefined

  const style = computedStyle(nativeNode)
  if (readDOMProperty(style, 'cssText')) return undefined
  const get = readDOMMethod(style, 'getPropertyValue')
  const owner = readDOMProperty(nativeNode, 'ownerDocument')
  const standard = cache.standardProperties
  // CSSOM enumerates supported properties before any element-specific custom
  // properties. The same length as a standard-only list admits name reuse.
  const properties =
    standard?.owner === owner &&
    standard.names.length === readDOMProperty(style, 'length')
      ? standard.names
      : getStyleProperties(style)
  if (
    standard?.owner !== owner &&
    properties.length &&
    properties.every((name) => !name.startsWith('--'))
  ) {
    cache.standardProperties = { owner, names: properties }
  }
  // An SVG path starting with a moveto is kept in the d attribute. Its
  // unquoted contents are not a CSS path() string.
  const declarations = {
    properties,
    values: properties.map((name) => (name === 'd' ? '' : get(name))),
  }
  const attributes = copyDOMCollection(
    readDOMProperty(clonedNode, 'attributes'),
  )
  const previous = cache.last
  if (
    previous &&
    attributes.length === previous.attributes.length &&
    attributes.every(
      (attribute, index) =>
        readDOMProperty(attribute, 'namespaceURI') ===
          previous.attributes[index][0] &&
        readDOMProperty(attribute, 'name') === previous.attributes[index][1],
    ) &&
    properties.length === previous.declarations.properties.length &&
    properties.every(
      (name, index) =>
        name === previous.declarations.properties[index] &&
        declarations.values[index] === previous.declarations.values[index],
    )
  ) {
    cache.consecutiveMisses = 0
    // The native clone retains the browser's declarations without parsing
    // cssText again, which can change shorthand and longhand order.
    const copy = readDOMMethod(previous.template, 'cloneNode')(false) as T
    const setAttribute = readDOMMethod(copy, 'setAttributeNodeNS')
    attributes.forEach((attribute) =>
      setAttribute(readDOMMethod(attribute, 'cloneNode')(false) as Attr),
    )
    rememberSVGGroupPaint(nativeNode, clonedNode, copy)
    return { copy, style }
  }

  if (previous) cache.consecutiveMisses += 1
  if (cache.consecutiveMisses >= 3) {
    cache.last = undefined
    return undefined
  }

  cloneCSSStyle(nativeNode, clonedNode, options, undefined, false, {
    style,
    declarations,
  })
  cache.last = readDOMMethod(
    readDOMProperty(clonedNode, 'style'),
    'getPropertyValue',
  )('d')
    ? undefined
    : {
        attributes: attributes.map((attribute) => [
          readDOMProperty(attribute, 'namespaceURI'),
          readDOMProperty(attribute, 'name'),
        ]),
        declarations,
        template: readDOMMethod(clonedNode, 'cloneNode')(false) as HTMLElement,
      }
  return { copy: clonedNode, style }
}

function restoreScrollbarBox<T extends HTMLElement>(
  nativeNode: T,
  clonedNode: T,
  sourceStyle: CSSStyleDeclaration,
  selected?: readonly string[],
) {
  const targetStyle = readDOMProperty(clonedNode, 'style')
  if (
    readDOMProperty(sourceStyle, 'boxSizing') === 'content-box' &&
    ['auto', 'scroll', 'hidden'].some(
      (value) =>
        readDOMProperty(sourceStyle, 'overflowX') === value ||
        readDOMProperty(sourceStyle, 'overflowY') === value,
    )
  ) {
    const px = (name: string) =>
      parseFloat(readDOMMethod(sourceStyle, 'getPropertyValue')(name)) || 0
    const restore = (
      dimension: 'width' | 'height',
      offset: number,
      start: string,
      end: string,
    ) => {
      const horizontal =
        readDOMProperty(sourceStyle, 'writingMode') === 'horizontal-tb'
      const logical =
        dimension === 'width'
          ? horizontal
            ? 'inline-size'
            : 'block-size'
          : horizontal
            ? 'block-size'
            : 'inline-size'
      if (
        selected &&
        !selected.includes(dimension) &&
        !selected.includes(logical)
      )
        return
      const axis = dimension === 'width' ? 'overflow-y' : 'overflow-x'
      const targetOverflow =
        readDOMMethod(targetStyle, 'getPropertyValue')(axis) ||
        readDOMMethod(
          targetStyle,
          'getPropertyValue',
        )(logical === 'inline-size' ? 'overflow-block' : 'overflow-inline')
      // Legacy scroll encoding hides the native gutter and uses its content
      // viewport. Restore the outer box only when that gutter is retained.
      const keepsStableGutter =
        targetOverflow === 'hidden' &&
        logical === 'inline-size' &&
        readDOMMethod(
          sourceStyle,
          'getPropertyValue',
        )('scrollbar-gutter').includes('stable')
      if (
        targetOverflow !==
          readDOMMethod(sourceStyle, 'getPropertyValue')(axis) &&
        !keepsStableGutter
      )
        return
      const used = parseFloat(
        readDOMMethod(sourceStyle, 'getPropertyValue')(dimension),
      )
      if (!Number.isFinite(used) || !Number.isFinite(offset)) return
      const edges =
        px(`padding-${start}`) +
        px(`padding-${end}`) +
        px(`border-${start}-width`) +
        px(`border-${end}-width`)
      const gutter = offset - Math.round(used + edges)
      if (gutter <= 0) return
      // CSSOM resolves a content-box dimension after subtracting its gutter.
      // A second scroll container must start from the original box dimension,
      // otherwise it subtracts the same scrollbar space again.
      const property =
        selected && !selected.includes(dimension) ? logical : dimension
      readDOMMethod(targetStyle, 'removeProperty')(property)
      readDOMMethod(targetStyle, 'setProperty')(property, `${used + gutter}px`)
    }
    restore(
      'width',
      readDOMProperty(nativeNode, 'offsetWidth'),
      'left',
      'right',
    )
    restore(
      'height',
      readDOMProperty(nativeNode, 'offsetHeight'),
      'top',
      'bottom',
    )
  }
}

function cloneInputValue<T extends HTMLElement>(nativeNode: T, clonedNode: T) {
  if (isInstanceOfElement(nativeNode, HTMLTextAreaElement)) {
    writeDOMProperty(
      clonedNode,
      'textContent',
      readDOMProperty(nativeNode, 'value'),
    )
  }

  if (isInstanceOfElement(nativeNode, HTMLInputElement)) {
    readDOMMethod(clonedNode, 'setAttribute')(
      'value',
      readDOMProperty(nativeNode, 'value'),
    )
  }
}

function cloneOptionSelection<T extends HTMLElement>(
  nativeNode: T,
  clonedNode: T,
) {
  if (isInstanceOfElement(nativeNode, HTMLOptionElement)) {
    if (readDOMProperty(nativeNode, 'selected')) {
      readDOMMethod(clonedNode, 'setAttribute')('selected', '')
    } else {
      readDOMMethod(clonedNode, 'removeAttribute')('selected')
    }
  }
}

function normalizeClipPathURLs(
  value: string,
  sourceDocument: Document,
): string {
  const normalized = rewriteSVGStyleURLs(value, (reference) => {
    if (!reference || reference.startsWith('#')) return undefined
    try {
      const target = new URL(
        reference,
        readDocumentProperty(sourceDocument, 'baseURI'),
      )
      if (!target.hash) return undefined
      const source = new URL(readDocumentProperty(sourceDocument, 'URL'))
      source.hash = ''
      const fragment = target.hash
      target.hash = ''
      return target.href === source.href ? fragment : undefined
    } catch {
      return undefined
    }
  })
  // Keep the existing short form for simple IDs. Parentheses and quotes
  // need the CSS string produced by the URL tokenizer.
  if (normalized === value) return value
  return normalized.replace(/^url\("(#[^\\()\s'"]+)"\)$/, 'url($1)')
}

function cloneClipPathReferences<T extends HTMLElement>(
  nativeNode: T,
  clonedNode: T,
) {
  const sourceDocument = readDOMProperty(nativeNode, 'ownerDocument')
  const attribute = readDOMMethod(clonedNode, 'getAttribute')('clip-path')
  if (attribute && /url\(/i.test(attribute)) {
    const normalized = normalizeClipPathURLs(attribute, sourceDocument)
    if (normalized !== attribute)
      readDOMMethod(clonedNode, 'setAttribute')('clip-path', normalized)
  }
  const style = readDOMProperty(clonedNode, 'style')
  const value = readOptionalDOMMethod(style, 'getPropertyValue')?.('clip-path')
  if (value?.includes('url(')) {
    const normalized = normalizeClipPathURLs(value, sourceDocument)
    if (normalized !== value) {
      readDOMMethod(style, 'setProperty')(
        'clip-path',
        normalized,
        readDOMMethod(style, 'getPropertyPriority')('clip-path'),
      )
    }
  }
}

// A style directly under svg does not render its text. Chromium and WebKit
// report inline by default. Leave explicit styles and other parents alone.
function unpaintedStyle(node: Element, display: string, copy: string) {
  if (display !== copy) return false
  if (display === 'none') return true
  if (
    display !== 'inline' ||
    typeof SVGStyleElement === 'undefined' ||
    !isInstanceOfElement(node, SVGStyleElement) ||
    Reflect.apply(Element.prototype.hasAttribute, node, ['style'])
  )
    return false
  const parent = nodeProperty(node, 'parentElement')
  return parent !== null && isInstanceOfElement(parent, SVGSVGElement)
}

// Both HTML and SVG styles lose their disabled state on serialization.
// Use native accessors, and preserve text that can affect :dir() matches.
function disabledStyle(node: Element) {
  if (isInstanceOfElement(node, HTMLStyleElement)) {
    return (
      readDOMProperty(node, 'dir') !== 'auto' &&
      Reflect.get(HTMLStyleElement.prototype, 'disabled', node) === true
    )
  }
  return (
    typeof SVGStyleElement !== 'undefined' &&
    isInstanceOfElement(node, SVGStyleElement) &&
    Reflect.apply(Element.prototype.getAttribute, node, ['dir'])?.toLowerCase() !==
      'auto' &&
    Reflect.get(SVGStyleElement.prototype, 'disabled', node) === true
  )
}

async function decorate<T extends HTMLElement>(
  nativeNode: T,
  clonedNode: T,
  options: Options,
  isRoot?: boolean,
  rootLayout?: RootLayoutPlan,
  svgStyles?: SVGCloneStyles,
): Promise<T> {
  if (isInstanceOfElement(clonedNode, Element)) {
    const selected = options.stylePropertiesForNode
      ? options.stylePropertiesForNode(nativeNode)
      : options.includeStyleProperties
    const pathStyles = svgStyles?.pathStyles
    const styledPath =
      selected == null && pathStyles
        ? cloneSiblingPathStyle(nativeNode, clonedNode, options, pathStyles)
        : undefined
    if (styledPath && styledPath.copy !== clonedNode) {
      clonedNode = styledPath.copy
      getTask(options)?.registerClone(clonedNode, nativeNode)
    }
    const sourceStyle =
      styledPath?.style ??
      cloneCSSStyle(nativeNode, clonedNode, options, selected, isRoot)
    // A sibling template deliberately omits d. Check each path after a
    // possible cache hit so it cannot inherit another path's geometry.
    if (
      sourceStyle &&
      selected == null &&
      !options.onImageErrorHandler &&
      readDOMProperty(clonedNode, 'localName') === 'path' &&
      readDOMProperty(clonedNode, 'namespaceURI') === svgNamespace &&
      readDOMMethod(clonedNode, 'getAttribute')('d')
    ) {
      // Reading computed d serializes every point of a long path. A
      // nonempty box already rules out d:none, even for a cached sibling.
      const box = Element.prototype.getBoundingClientRect.call(nativeNode)
      if (
        !box.width &&
        !box.height &&
        readDOMMethod(sourceStyle, 'getPropertyValue')('d') === 'none'
      )
        rememberEmptyPath(clonedNode)
    }
    // Keep background propagation in sync with the copied body style.
    // Stylesheets can change while cloning the body's children.
    const canvas = isRoot ? rootLayout?.bodyCanvas : undefined
    if (canvas) {
      canvas.background = prepareBodyCanvasBackground(
        nativeNode,
        options,
        canvas.width,
        canvas.height,
      )
    }
    if (svgStyles?.preserveInstancePaint && selected == null) {
      restoreSVGInstancePaint(
        nativeNode as unknown as SVGElement,
        clonedNode as unknown as SVGElement,
      )
    }
    const viewport = isRoot ? rootLayout?.documentViewport : undefined
    if (viewport) normalizeDocumentViewport(clonedNode, viewport)
    clonePseudoElements(nativeNode, clonedNode, selected, options)
    const scrollbarClass = await cloneScrollbarStyles(
      nativeNode,
      clonedNode,
      options,
      selected,
      viewport !== undefined,
    )
    if (viewport?.trailingScrollbar)
      viewport.trailingScrollbar.scrollbarClass = scrollbarClass
    // A sheet's disabled flag is lost on serialization. Record only hidden
    // style copies whose text is not exposed to a clone callback.
    if (
      readDOMProperty(nativeNode, 'localName') === 'style' &&
      !isRoot &&
      selected == null &&
      !options.onCloneNode &&
      !options.onClone &&
      !options.onImageErrorHandler &&
      !options.plugins?.some(({ transformClone }) => transformClone) &&
      sourceStyle &&
      unpaintedStyle(
        nativeNode,
        readDOMProperty(sourceStyle, 'display'),
        readDOMProperty(readDOMProperty(clonedNode, 'style'), 'display'),
      ) &&
      !readDOMProperty(clonedNode, 'firstElementChild') &&
      readDOMProperty(clonedNode, 'textContent') &&
      disabledStyle(nativeNode)
    ) {
      getTask(options)?.disabledStyles.push(clonedNode)
    }
    cloneInputValue(nativeNode, clonedNode)
    cloneOptionSelection(nativeNode, clonedNode)
    cloneClipPathReferences(nativeNode, clonedNode)
    if (
      isInstanceOfElement(nativeNode, HTMLIFrameElement) &&
      readDOMProperty(clonedNode, 'tagName') === 'DIV'
    ) {
      let scrollLeft = 0
      let scrollTop = 0
      try {
        scrollLeft = readDOMProperty(
          readDOMProperty(nativeNode, 'contentWindow')!,
          'scrollX',
        )
        scrollTop = readDOMProperty(
          readDOMProperty(nativeNode, 'contentWindow')!,
          'scrollY',
        )
      } catch {
        // The frame may navigate or detach after its body was cloned.
      }
      cloneScrollState(
        nativeNode,
        readDOMProperty(clonedNode, 'firstElementChild') as HTMLElement,
        options,
        scrollLeft,
        scrollTop,
      )
      // The iframe viewport clips its body even when it has not scrolled.
      writeDOMProperty(
        readDOMProperty(clonedNode, 'style'),
        'overflow',
        'hidden',
      )
      // A transformed viewport anchors fixed descendants to this iframe.
      if (
        !readDOMProperty(readDOMProperty(clonedNode, 'style'), 'transform') ||
        readDOMProperty(readDOMProperty(clonedNode, 'style'), 'transform') ===
          'none'
      ) {
        writeDOMProperty(
          readDOMProperty(clonedNode, 'style'),
          'transform',
          'translate(0px, 0px)',
        )
      }
    } else if (!viewport?.trailingScrollbar) {
      cloneScrollState(nativeNode, clonedNode, options)
    }
    if (sourceStyle)
      restoreScrollbarBox(nativeNode, clonedNode, sourceStyle, selected)
    freezeScrollbarPresence(nativeNode, clonedNode, sourceStyle)
    if (viewport?.anchorAbsoluteDescendants) {
      // The original initial containing block scrolls with the document.
      // Place it inside this synthetic scrollport after its snap target exists.
      readDOMMethod(readDOMProperty(clonedNode, 'style'), 'setProperty')(
        'position',
        'relative',
        'important',
      )
    }
    if (rootLayout) {
      normalizeRootLayout(rootLayout, nativeNode, clonedNode, isRoot)
      if (
        isRoot &&
        !viewport &&
        sourceStyle &&
        !options.includeStyleProperties &&
        !options.stylePropertiesForNode
      )
        rootLayout.retainedInsets = normalizeRootInsets(
          nativeNode,
          clonedNode,
          sourceStyle,
          options,
          rootLayout.fixedHooks,
          rootLayout.fractionalFixed,
        )
      if (!isRoot && sourceStyle && !selected) {
        preserveNestedBlockSize(
          rootLayout.nestedBlockSize,
          nativeNode,
          clonedNode,
          sourceStyle,
        )
      }
      bindContentVisibility(
        rootLayout.visibility,
        nativeNode,
        clonedNode,
        selected,
      )
    }
    const animationState = getTask(options)?.cssAnimations
    animationState?.rememberStylesheet(nativeNode, clonedNode)
    if (sourceStyle)
      animationState?.observe(nativeNode, clonedNode, sourceStyle, selected)
    animationState?.sealBaseline(clonedNode)
    // Default viewport dimensions belong to the copy that the hook edits.
    // Explicit dimensions and style options still apply after per-node hooks.
    if (viewport)
      applyStyle(clonedNode, {
        width: options.width == null ? viewport.width : undefined,
        height: options.height == null ? viewport.height : undefined,
      })
    if (!isRoot && rootLayout?.fixedHooks)
      rememberFixedHookBaseline(rootLayout.fixedHooks, nativeNode, clonedNode)
    options.onCloneNode?.(nativeNode, clonedNode)
  }

  return clonedNode
}

export async function ensureSVGSymbols<T extends HTMLElement>(
  source: T,
  clone: T,
  options: Options,
) {
  await embedSVGReferences(
    source,
    clone,
    options,
    (definition, preserveInstancePaint) =>
      cloneNode(
        definition as HTMLElement,
        options,
        true,
        false,
        readDOMProperty(clone, 'ownerDocument'),
        undefined,
        preserveInstancePaint ? { preserveInstancePaint } : undefined,
      ),
  )
  return clone
}

export async function cloneNode<T extends HTMLElement>(
  node: T,
  options: Options,
  isRoot?: boolean,
  resolveSymbols = true,
  targetDocument?: Document,
  rootLayout?: RootLayoutPlan,
  svgStyles?: SVGCloneStyles,
): Promise<T | null> {
  const task = getTask(options)
  task?.check()
  const yieldToBrowser = task?.maybeYieldClone()
  if (yieldToBrowser) await yieldToBrowser
  task?.check()
  // HTML permits comment contents that XML forbids; comments have no pixels.
  if (readDOMProperty(node, 'nodeType') === Node.COMMENT_NODE) return null
  if (
    !isRoot &&
    canMatchSelector(node) &&
    options.exclude?.some((selector) =>
      queryCaptureRoot(node, 'matches', selector),
    )
  ) {
    task?.excludeSource(node)
    return null
  }
  if (!isRoot && options.filter && !options.filter(node)) {
    task?.excludeSource(node)
    return null
  }

  const copyDocument =
    targetDocument ||
    createCloneDocument(readDOMProperty(node, 'ownerDocument'))
  const releaseScrollbarStyles = isRoot
    ? beginScrollbarStyleScope(options)
    : undefined
  const result = Promise.resolve(node)
    .then(
      (clonedNode) =>
        cloneSingleNode(
          clonedNode,
          options,
          copyDocument,
          resolveSymbols,
          isRoot,
        ) as Promise<T>,
    )
    .then((clonedNode) => {
      if (isInstanceOfElement(node, Element)) {
        task?.registerClone(clonedNode, node)
      }
      return cloneChildren(
        node,
        clonedNode,
        options,
        copyDocument,
        resolveSymbols,
        rootLayout,
        svgStyles?.preserveInstancePaint,
      )
    })
    .then((clonedNode) =>
      decorate(node, clonedNode, options, isRoot, rootLayout, svgStyles),
    )
    .then((clonedNode) =>
      isRoot && resolveSymbols
        ? ensureSVGSymbols(node, clonedNode, options)
        : clonedNode,
    )
  if (!releaseScrollbarStyles) return result
  return result.then(
    (clone) => {
      releaseScrollbarStyles()
      return clone
    },
    (error) => {
      releaseScrollbarStyles()
      throw error
    },
  )
}
