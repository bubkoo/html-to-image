import { readDOMMethod, readDOMProperty } from './dom.js'
import { readDocumentProperty } from './document.js'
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
  const untransformed = ['transform', 'translate', 'rotate', 'scale'].every(
    (name) => ['', 'none'].includes(rootValue(name)),
  )
  if (
    rootValue('overflow-x') !== 'visible' ||
    rootValue('overflow-y') !== 'visible' ||
    rootValue('display') !== 'block' ||
    bodyValue('display') !== 'block' ||
    rootValue('writing-mode') !== 'horizontal-tb' ||
    rootValue('direction') !== 'ltr' ||
    rootValue('contain') !== 'none' ||
    bodyValue('contain') !== 'none' ||
    rootValue('scrollbar-gutter').includes('stable') ||
    rootValue('background-image') !== 'none' ||
    bodyValue('background-image') !== 'none' ||
    !untransformed ||
    !['', 'normal', '1'].includes(rootValue('zoom')) ||
    Math.round(parseFloat(rootValue('width'))) !==
      readDOMProperty(source, 'clientWidth') ||
    ['margin', 'padding', 'border-width', 'border-radius'].some(
      (name) => rootValue(name) !== '0px',
    )
  ) {
    return
  }

  // A document scrollport and a standalone scrolling box disagree on the
  // position of the second scrollbar in some engines. Keep two-axis documents
  // on their existing path until the two gutters can be represented faithfully.
  const scrollHeight = readDOMProperty(source, 'scrollHeight')
  const scrollsVertically =
    scrollHeight > readDOMProperty(source, 'clientHeight')
  if (
    readDOMProperty(source, 'scrollWidth') >
      readDOMProperty(source, 'clientWidth') &&
    scrollsVertically
  ) {
    return
  }

  // Browsers propagate the body's overflow to a visible document root. The
  // cloned HTML is inside an SVG and has no viewport to receive those values.
  const bodyX = bodyValue('overflow-x')
  const bodyY = bodyValue('overflow-y')
  const bodyNeedsReset = bodyX !== 'visible' || bodyY !== 'visible'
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

  return {
    width,
    height,
    overflowX: viewportOverflow(bodyX),
    overflowY: viewportOverflow(bodyY),
    bodyNeedsReset,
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
