import { readDOMMethod, readDOMProperty, writeDOMProperty } from './dom.js'
import { readDocumentMethod, readDocumentProperty } from './document.js'
import type { Options } from './types.js'
import { supportedSafari272 } from './webkit-fractional-grid.js'

function setOverflow(style: CSSStyleDeclaration, x: string, y: string) {
  // The viewport uses physical axes. Remove the copied logical aliases so a
  // later explicit physical style does not compete with a stale declaration.
  const remove = readDOMMethod(style, 'removeProperty')
  remove('overflow-inline')
  remove('overflow-block')
  // Retained author styles can declare the pre-propagation values important.
  // A later inline option or callback can still replace these declarations.
  const set = readDOMMethod(style, 'setProperty')
  set('overflow-x', x, 'important')
  set('overflow-y', y, 'important')
}

function viewportOverflow(value: string) {
  return value === 'visible' ? 'auto' : value === 'clip' ? 'hidden' : value
}

interface TrailingScrollbarViewport {
  rtl: boolean
  topLevel: boolean
  left: number
  inlineSnapInset: number
  contentWidth: number
  documentHeight: number
  clientWidth: number
  clientHeight: number
  scrollWidth: number
  scrollHeight: number
  scrollX: number
  scrollY: number
  gutter: string
  scrollbarClass?: string
}

export interface DocumentViewport {
  width: number
  height: number
  overflowX: string
  overflowY: string
  bodyNeedsReset: boolean
  bodyMarginRight?: number
  anchorAbsoluteDescendants: boolean
  fixedViewport?: { left: number; width: number; height: number }
  backgroundColor?: string
  trailingScrollbar?: TrailingScrollbarViewport
}

export function prepareDocumentViewport(
  source: HTMLElement,
  options: Options,
): DocumentViewport | undefined {
  if (options.includeStyleProperties || options.stylePropertiesForNode) return

  const owner = readDOMProperty(source, 'ownerDocument')
  if (
    source !== readDocumentProperty(owner, 'documentElement') ||
    source !== readDocumentProperty(owner, 'scrollingElement') ||
    readDocumentProperty(owner, 'compatMode') !== 'CSS1Compat'
  ) {
    return
  }

  const view = readDocumentProperty(owner, 'defaultView')
  const body = readDocumentProperty(owner, 'body')
  if (!view || !body || readDOMProperty(body, 'parentElement') !== source) {
    return
  }

  const width = readDOMProperty(view, 'innerWidth')
  const height = readDOMProperty(view, 'innerHeight')
  if (
    (options.width != null && options.width !== width) ||
    (options.height != null && options.height !== height)
  ) {
    return
  }

  const computed = readDOMMethod(view, 'getComputedStyle')
  const rootValue = readDOMMethod(computed(source), 'getPropertyValue')
  const bodyValue = readDOMMethod(computed(body), 'getPropertyValue')
  const direction = rootValue('direction')
  const clientWidth = readDOMProperty(source, 'clientWidth')
  const clientHeight = readDOMProperty(source, 'clientHeight')
  const rootX = rootValue('overflow-x')
  const rootY = rootValue('overflow-y')
  const gutter = rootValue('scrollbar-gutter')
  const stable = gutter.includes('stable')
  const contentWidth = parseFloat(rootValue('width'))
  const overflowFromBody = rootX === 'visible' && rootY === 'visible'
  const bodyX = bodyValue('overflow-x')
  const bodyY = bodyValue('overflow-y')
  const bodyNeedsReset =
    overflowFromBody && (bodyX !== 'visible' || bodyY !== 'visible')
  const untransformed = (value: (name: string) => string) =>
    ['transform', 'translate', 'rotate', 'scale'].every((name) =>
      ['', 'none'].includes(value(name)),
    )
  if (
    rootValue('display') !== 'block' ||
    bodyValue('display') !== 'block' ||
    rootValue('writing-mode') !== 'horizontal-tb' ||
    rootValue('contain') !== 'none' ||
    bodyValue('contain') !== 'none' ||
    rootValue('background-image') !== 'none' ||
    bodyValue('background-image') !== 'none' ||
    !untransformed(rootValue) ||
    !['', 'normal', '1'].includes(rootValue('zoom')) ||
    ['margin', 'padding', 'border-width', 'border-radius'].some(
      (name) => rootValue(name) !== '0px',
    )
  ) {
    return
  }

  const scrollHeight = readDOMProperty(source, 'scrollHeight')
  const scrollWidth = readDOMProperty(source, 'scrollWidth')
  const scrollX = readDOMProperty(view, 'scrollX')
  const scrollY = readDOMProperty(view, 'scrollY')
  const rootBox = readDOMMethod(source, 'getBoundingClientRect')()
  const initialLeft = readDOMProperty(rootBox, 'left') + scrollX
  const initialTop = readDOMProperty(rootBox, 'top') + scrollY
  const documentHeight = parseFloat(rootValue('height'))
  const topLevel = readDOMProperty(view, 'top') === view
  const rtl = direction === 'rtl'
  const authorChangesClone = Boolean(
    options.onClone ||
    options.onCloneNode ||
    options.plugins?.some(({ transformClone }) => transformClone) ||
    Object.keys(options.style || {}).length ||
    options.backgroundColor,
  )
  const navigator = readDOMProperty(view, 'navigator')
  const userAgent = readDOMProperty(navigator, 'userAgent')
  const visualViewport = readDOMProperty(view, 'visualViewport')
  const staticRoot =
    rootValue('position') === 'static' &&
    ['top', 'right', 'bottom', 'left'].every(
      (name) => rootValue(name) === 'auto',
    )
  // With no horizontal scroll range the viewport gutter follows the root
  // direction, including when the body has a different direction.
  const noHorizontalRange =
    height === clientHeight && scrollWidth === clientWidth && scrollX === 0
  const noVerticalRange =
    width === clientWidth && scrollHeight === clientHeight && scrollY === 0
  const sameDirectionWithHorizontalScrollbar =
    height > clientHeight &&
    scrollWidth > clientWidth &&
    bodyValue('direction') === direction
  const macWebKitClassicViewport =
    topLevel &&
    stable &&
    initialLeft === 0 &&
    contentWidth === clientWidth &&
    ((width > clientWidth &&
      scrollHeight > clientHeight &&
      (noHorizontalRange || sameDirectionWithHorizontalScrollbar)) ||
      (noVerticalRange && sameDirectionWithHorizontalScrollbar)) &&
    visualViewport &&
    readDOMProperty(visualViewport, 'scale') === 1 &&
    readDOMProperty(visualViewport, 'offsetLeft') === 0 &&
    readDOMProperty(visualViewport, 'offsetTop') === 0 &&
    readDOMProperty(navigator, 'platform').startsWith('Mac') &&
    readDOMProperty(navigator, 'maxTouchPoints') === 0 &&
    supportedSafari272(userAgent, readDOMProperty(navigator, 'vendor'))
  const macWebKitBothEdges =
    macWebKitClassicViewport &&
    gutter === 'stable both-edges' &&
    width > clientWidth &&
    (width - clientWidth) % 2 === 0
  // WebKit reports a zero inline origin even with gutters on both sides.
  // Each side reserves half the measured inline gap.
  const trailingLeft = macWebKitBothEdges
    ? (width - clientWidth) / 2
    : initialLeft
  // Chromium's outermost viewport keeps the scrollbar on the right by
  // default. An ordinary RTL box in the SVG puts it on the opposite side.
  // The measured root origin distinguishes those sides with a single gutter.
  // Two propagated auto axes also retain the measured double-sided gutter.
  // The cloned body returns to visible overflow before the outer scroll box
  // takes over, preserving its original position and dimensions.
  const trailingScrollbar =
    (macWebKitBothEdges ||
      ((topLevel
        ? rtl || stable
        : stable && !rtl && bodyValue('direction') === 'ltr') &&
        /\b(?:HeadlessChrome|Chrome)\/\d+/.test(userAgent))) &&
    !authorChangesClone &&
    (!bodyNeedsReset ||
      (gutter === 'stable both-edges' &&
        bodyX === 'auto' &&
        bodyY === 'auto')) &&
    staticRoot &&
    [contentWidth, documentHeight, initialLeft, scrollX, scrollY].every(
      Number.isInteger,
    ) &&
    contentWidth > 0 &&
    contentWidth < width &&
    scrollWidth >= clientWidth &&
    scrollHeight >= clientHeight &&
    (rtl ? scrollX <= 0 : scrollX >= 0) &&
    scrollY >= 0 &&
    initialTop === 0 &&
    (gutter === 'stable both-edges'
      ? trailingLeft > 0 && contentWidth + trailingLeft * 2 === width
      : initialLeft === 0 &&
        (stable ? contentWidth <= clientWidth : contentWidth === clientWidth))
      ? {
          rtl,
          topLevel,
          left: trailingLeft,
          inlineSnapInset: macWebKitBothEdges ? 0 : trailingLeft,
          contentWidth,
          documentHeight,
          clientWidth,
          clientHeight,
          scrollWidth,
          scrollHeight,
          scrollX,
          scrollY,
          gutter,
        }
      : undefined
  // A single inline gutter and an unreserved inline axis use the ordinary
  // viewport. The RTL wrapper offsets the fixed layer by the left gutter.
  const macWebKitOrdinaryGutter =
    macWebKitClassicViewport &&
    (gutter === 'stable' || noVerticalRange) &&
    staticRoot &&
    (!bodyNeedsReset || (bodyX === 'auto' && bodyY === 'auto'))
  // With no occupied gutter the ordinary viewport also retains its geometry.
  // Leave author clone geometry on its existing path.
  const stableUsesOrdinaryViewport =
    stable &&
    !authorChangesClone &&
    initialLeft === 0 &&
    initialTop === 0 &&
    (macWebKitOrdinaryGutter ||
      (contentWidth === width &&
        clientWidth === width &&
        clientHeight === height))
  if (
    !trailingScrollbar &&
    ((stable && !stableUsesOrdinaryViewport) ||
      Math.round(contentWidth) !== clientWidth)
  )
    return

  const scrollsVertically = scrollHeight > clientHeight

  // A shorter HTML box can have overflowing content without representing an
  // ordinary viewport-sized source. Replacing its height would change layout.
  if (
    !bodyNeedsReset &&
    scrollsVertically &&
    Math.round(parseFloat(rootValue('height'))) < scrollHeight
  ) {
    return
  }
  // A body onCloneNode hook has already run when the root is decorated.
  if (bodyNeedsReset && options.onCloneNode) return

  const marginRight = parseFloat(bodyValue('margin-right'))
  let bodyMarginRight: number | undefined
  if (
    direction === 'ltr' &&
    marginRight > 0 &&
    !options.onCloneNode &&
    bodyValue('position') === 'static' &&
    untransformed(bodyValue) &&
    ['', 'normal', '1'].includes(bodyValue('zoom'))
  ) {
    // A native document can exclude the body's trailing margin from its
    // scroll range. Keep only the margin within that measured range when
    // the clone scrolls as an ordinary HTML box.
    const box = readDOMMethod(body, 'getBoundingClientRect')()
    const bodyRight = readDOMProperty(box, 'right') + scrollX
    if (
      bodyRight <= scrollWidth &&
      Math.round(bodyRight + marginRight) > scrollWidth
    ) {
      bodyMarginRight = scrollWidth - bodyRight
    }
  }

  // A transparent HTML root propagates a solid body background to the canvas.
  // Preserve an explicitly styled or transformed clone's body background.
  const bodyColor = bodyValue('background-color')
  const useBodyColor =
    rootValue('background-color') === 'rgba(0, 0, 0, 0)' &&
    bodyColor !== 'rgba(0, 0, 0, 0)' &&
    !options.backgroundColor &&
    !options.onClone &&
    !options.onCloneNode &&
    !options.plugins?.some(({ transformClone }) => transformClone) &&
    !Object.keys(options.style || {}).some((name) =>
      name.startsWith('background'),
    )

  const fixedViewport =
    direction === 'rtl' && width > clientWidth
      ? { left: width - clientWidth, width: clientWidth, height: clientHeight }
      : undefined

  return {
    width,
    height,
    overflowX: viewportOverflow(overflowFromBody ? bodyX : rootX),
    overflowY: viewportOverflow(overflowFromBody ? bodyY : rootY),
    bodyNeedsReset,
    bodyMarginRight,
    fixedViewport,
    trailingScrollbar,
    anchorAbsoluteDescendants:
      (!!fixedViewport || scrollX !== 0 || scrollY !== 0) && staticRoot,
    backgroundColor: useBodyColor ? bodyColor : undefined,
  }
}

export function normalizeDocumentViewport(
  copy: HTMLElement,
  viewport: DocumentViewport,
) {
  const body = readDOMMethod(copy, 'querySelector')('body')
  if (!body || readDOMProperty(body, 'parentElement') !== copy) return

  const rootStyle = readDOMProperty(copy, 'style')
  const bodyStyle = readDOMProperty(body, 'style')
  setOverflow(rootStyle, viewport.overflowX, viewport.overflowY)
  if (viewport.bodyNeedsReset) {
    setOverflow(bodyStyle, 'visible', 'visible')
  }
  if (viewport.bodyMarginRight != null) {
    readDOMMethod(bodyStyle, 'removeProperty')('margin-right')
    readDOMMethod(bodyStyle, 'setProperty')(
      'margin-right',
      `${viewport.bodyMarginRight}px`,
      'important',
    )
  }
  if (viewport.backgroundColor) {
    readDOMMethod(rootStyle, 'setProperty')(
      'background-color',
      viewport.backgroundColor,
      'important',
    )
    readDOMMethod(bodyStyle, 'setProperty')(
      'background-color',
      'transparent',
      'important',
    )
  }
}

export function wrapDocumentViewport(
  copy: HTMLElement,
  viewport: DocumentViewport | undefined,
): HTMLElement {
  if (viewport?.trailingScrollbar) return wrapTrailingScrollbar(copy, viewport)
  if (!viewport?.fixedViewport) return copy

  // A leading scrollbar offsets the native RTL fixed containing block.
  // Keep that block inside the gutter while the scroll box starts at x=0.
  const { left, width, height } = viewport.fixedViewport
  const create = readDocumentMethod(
    readDOMProperty(copy, 'ownerDocument'),
    'createElementNS',
  )
  const namespace = 'http://www.w3.org/1999/xhtml'
  const fixed = create(namespace, 'div') as HTMLElement
  const scroll = create(namespace, 'div') as HTMLElement
  const reset =
    'all:initial!important;display:block!important;direction:ltr!important;'
  writeDOMProperty(
    readDOMProperty(fixed, 'style'),
    'cssText',
    `${reset}position:relative!important;left:${left}px!important;transform:translate(0px,0px)!important;width:${width}px!important;height:${height}px!important;`,
  )
  writeDOMProperty(
    readDOMProperty(scroll, 'style'),
    'cssText',
    `${reset}margin-left:${-left}px!important;width:${viewport.width}px!important;height:${viewport.height}px!important;`,
  )
  readDOMMethod(scroll, 'appendChild')(copy)
  readDOMMethod(fixed, 'appendChild')(scroll)
  return fixed
}

function wrapTrailingScrollbar(copy: HTMLElement, viewport: DocumentViewport) {
  const measure = viewport.trailingScrollbar!
  const { width, height, overflowX, overflowY } = viewport
  const {
    rtl,
    topLevel,
    left,
    inlineSnapInset,
    contentWidth,
    documentHeight,
    clientWidth,
    clientHeight,
    scrollWidth,
    scrollHeight,
    scrollX,
    scrollY,
    gutter,
    scrollbarClass,
  } = measure
  const create = readDocumentMethod(
    readDOMProperty(copy, 'ownerDocument'),
    'createElementNS',
  )
  const make = (css: string) => {
    const node = create('http://www.w3.org/1999/xhtml', 'div') as HTMLElement
    writeDOMProperty(readDOMProperty(node, 'style'), 'cssText', css)
    return node
  }
  const reset =
    'all:initial!important;display:block!important;direction:ltr!important;'
  const fixed = make(
    `${reset}position:relative!important;left:${left}px!important;transform:translate(0,0)!important;width:${contentWidth}px!important;height:${clientHeight}px!important;`,
  )
  const backdrop = make(
    `${reset}position:relative!important;left:${-left}px!important;width:${width}px!important;height:${height}px!important;`,
  )
  const rootStyle = readDOMProperty(copy, 'style')
  const read = readDOMMethod(rootStyle, 'getPropertyValue')
  const set = readDOMMethod(rootStyle, 'setProperty')
  const scrollport = make(
    `${reset}position:relative!important;width:${width}px!important;height:${height}px!important;scroll-snap-type:both mandatory!important;overflow-anchor:none!important;`,
  )
  const scrollportStyle = readDOMProperty(scrollport, 'style')
  const setScrollport = readDOMMethod(scrollportStyle, 'setProperty')
  // The nested viewport's empty gutter lets the embedding page show through.
  readDOMMethod(
    topLevel ? readDOMProperty(backdrop, 'style') : scrollportStyle,
    'setProperty',
  )('background-color', read('background-color'), 'important')
  setOverflow(scrollportStyle, overflowX, overflowY)
  setScrollport('scrollbar-gutter', gutter, 'important')
  ;['scrollbar-width', 'scrollbar-color'].forEach((name) => {
    const value = read(name)
    if (value) setScrollport(name, value, 'important')
  })
  if (scrollbarClass)
    readDOMMethod(
      readDOMProperty(scrollport, 'classList'),
      'add',
    )(scrollbarClass)

  // A reserved empty gutter has the canvas background. The active vertical
  // track and the horizontal track still belong to the native scroll box.
  const right = left + contentWidth + width - clientWidth
  if (left || right < width)
    setScrollport(
      'clip-path',
      `polygon(${left}px 0,${right}px 0,${right}px ${clientHeight}px,100% ${clientHeight}px,100% 100%,0 100%,0 ${clientHeight}px,${left}px ${clientHeight}px)`,
      'important',
    )

  const layout = make(
    `${reset}display:flow-root!important;overflow:clip!important;position:relative!important;width:${scrollWidth}px!important;height:${scrollHeight}px!important;`,
  )
  const origin = rtl ? scrollWidth - contentWidth : 0
  // The document's scroll limit includes any unused stable gutter. The
  // ordinary scroll box stops earlier, so preserve the requested content
  // position when that box clamps at its inline end.
  const beyondScrollEnd = Math.max(
    0,
    origin + scrollX - (scrollWidth - clientWidth),
  )
  // Keep the RTL box at the right of the measured scrollable extent. The
  // outer LTR scroller uses the reverse horizontal origin for the same view.
  set('position', 'relative', 'important')
  set('display', 'flow-root', 'important')
  set('left', `${origin - beyondScrollEnd}px`, 'important')
  set('width', `${contentWidth}px`, 'important')
  set('height', `${documentHeight}px`, 'important')
  set('background-color', 'transparent', 'important')
  set('scrollbar-gutter', 'auto', 'important')
  setOverflow(rootStyle, 'visible', 'visible')

  // WebKit snaps this scroll box to the measured horizontal offset directly.
  const anchor = make(
    `${reset}position:absolute!important;left:${origin + scrollX - inlineSnapInset}px!important;top:${scrollY}px!important;width:1px!important;height:1px!important;scroll-snap-align:start start!important;`,
  )
  readDOMMethod(layout, 'appendChild')(copy)
  const append = readDOMMethod(scrollport, 'append')
  append(layout, anchor)
  readDOMMethod(backdrop, 'appendChild')(scrollport)
  readDOMMethod(fixed, 'appendChild')(backdrop)
  return fixed
}
