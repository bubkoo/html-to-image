import { readDOMMethod, readDOMProperty, writeDOMProperty } from './dom.js'
import { readDocumentMethod, readDocumentProperty } from './document.js'
import type { Options } from './types.js'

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
  const overflowFromBody = rootX === 'visible' && rootY === 'visible'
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
    rootValue('scrollbar-gutter').includes('stable') ||
    rootValue('background-image') !== 'none' ||
    bodyValue('background-image') !== 'none' ||
    !untransformed(rootValue) ||
    !['', 'normal', '1'].includes(rootValue('zoom')) ||
    Math.round(parseFloat(rootValue('width'))) !== clientWidth ||
    ['margin', 'padding', 'border-width', 'border-radius'].some(
      (name) => rootValue(name) !== '0px',
    )
  ) {
    return
  }

  const scrollHeight = readDOMProperty(source, 'scrollHeight')
  const scrollsVertically = scrollHeight > clientHeight

  // The viewport takes the HTML overflow unless both axes are visible.
  // In that case the body's overflow propagates and its own box is visible.
  const bodyX = bodyValue('overflow-x')
  const bodyY = bodyValue('overflow-y')
  const bodyNeedsReset =
    overflowFromBody && (bodyX !== 'visible' || bodyY !== 'visible')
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

  const scrollX = readDOMProperty(view, 'scrollX')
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
    const scrollWidth = readDOMProperty(source, 'scrollWidth')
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
    anchorAbsoluteDescendants:
      (!!fixedViewport ||
        scrollX !== 0 ||
        readDOMProperty(view, 'scrollY') !== 0) &&
      rootValue('position') === 'static' &&
      ['top', 'right', 'bottom', 'left'].every(
        (name) => rootValue(name) === 'auto',
      ),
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
