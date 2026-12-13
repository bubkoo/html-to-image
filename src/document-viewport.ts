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

export function normalizeDocumentViewport(
  source: HTMLElement,
  copy: HTMLElement,
  sourceStyle: CSSStyleDeclaration,
  options: Options,
) {
  if (options.width == null || options.height == null) return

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
  const clonedBody = readDOMMethod(copy, 'querySelector')('body')
  if (
    !view ||
    options.width !== readDOMProperty(view, 'innerWidth') ||
    options.height !== readDOMProperty(view, 'innerHeight') ||
    !body ||
    readDOMProperty(body, 'parentElement') !== source ||
    !clonedBody ||
    readDOMProperty(clonedBody, 'parentElement') !== copy
  ) {
    return
  }

  const rootValue = readDOMMethod(sourceStyle, 'getPropertyValue')
  const bodyValue = readDOMMethod(
    readDOMMethod(view, 'getComputedStyle')(body),
    'getPropertyValue',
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
    ['margin', 'padding', 'border-width', 'border-radius'].some(
      (name) => rootValue(name) !== '0px',
    )
  ) {
    return
  }

  // A document scrollport and a standalone scrolling box disagree on the
  // position of the second scrollbar in some engines. Keep two-axis documents
  // on their existing path until the two gutters can be represented faithfully.
  if (
    readDOMProperty(source, 'scrollWidth') >
      readDOMProperty(source, 'clientWidth') &&
    readDOMProperty(source, 'scrollHeight') >
      readDOMProperty(source, 'clientHeight')
  ) {
    return
  }

  // Browsers propagate the body's overflow to a visible document root. The
  // cloned HTML is inside an SVG and has no viewport to receive those values.
  const bodyX = bodyValue('overflow-x')
  const bodyY = bodyValue('overflow-y')
  const bodyNeedsReset = bodyX !== 'visible' || bodyY !== 'visible'
  // A body onCloneNode hook has already run when the root is decorated.
  if (bodyNeedsReset && options.onCloneNode) return

  const rootStyle = readDOMProperty(copy, 'style')
  const bodyStyle = readDOMProperty(clonedBody, 'style')
  setOverflow(rootStyle, viewportOverflow(bodyX), viewportOverflow(bodyY))
  if (bodyNeedsReset) {
    setOverflow(bodyStyle, 'visible', 'visible')
  }

  // A transparent HTML root propagates a solid body background to the canvas.
  // Preserve an explicitly styled or transformed clone's body background.
  if (
    rootValue('background-color') !== 'rgba(0, 0, 0, 0)' ||
    bodyValue('background-color') === 'rgba(0, 0, 0, 0)' ||
    options.backgroundColor ||
    options.onClone ||
    options.onCloneNode ||
    options.plugins?.some(({ transformClone }) => transformClone) ||
    Object.keys(options.style || {}).some((name) =>
      name.startsWith('background'),
    )
  ) {
    return
  }
  readDOMMethod(rootStyle, 'setProperty')(
    'background-color',
    bodyValue('background-color'),
    'important',
  )
  readDOMMethod(bodyStyle, 'setProperty')(
    'background-color',
    'transparent',
    'important',
  )
}
