import { readDocumentMethod, readDocumentProperty } from './document.js'
import { readDOMMethod, readDOMProperty, writeDOMProperty } from './dom.js'
import { hasSolidBodyBlocks } from './solid-band-region.js'
import type { Options } from './types.js'
import { hasLocalTransform } from './webkit-fractional-grid.js'

export interface CanvasBackground {
  solid: boolean
  left: number
  top: number
  width: number
  height: number
  padding: string
  imageRendering?: string
  canLowerPlate?: boolean
}

// Size containers imply containment even when computed contain is none.
// The scroll-state keyword alone does not stop background propagation.
function isSizeContainer(containerType: string) {
  return /(?:^|\s)(?:inline-)?size(?:\s|$)/.test(containerType)
}

function unclippedRoot(rootValue: (name: string) => string) {
  try {
    return [
      'clip-path',
      'mask-image',
      '-webkit-mask-image',
      'mask-border-source',
      '-webkit-mask-box-image-source',
    ].every((name) => ['', 'none'].includes(rootValue(name)))
  } catch {
    return false
  }
}

export function prepareBodyCanvasBackground(
  body: HTMLElement,
  options: Options,
  width: number,
  height: number,
): CanvasBackground | undefined {
  if (
    options.width != null ||
    options.height != null ||
    options.includeStyleProperties ||
    options.stylePropertiesForNode ||
    options.backgroundColor ||
    Object.keys(options.style || {}).length
  )
    return

  const owner = readDOMProperty(body, 'ownerDocument')
  const root = readDocumentProperty(owner, 'documentElement')
  const view = readDocumentProperty(owner, 'defaultView')
  if (
    !view ||
    body !== readDocumentProperty(owner, 'body') ||
    root !== readDOMProperty(body, 'parentElement') ||
    readDocumentProperty(owner, 'compatMode') !== 'CSS1Compat'
  )
    return

  const computed = readDOMMethod(view, 'getComputedStyle')
  const rootValue = readDOMMethod(computed(root), 'getPropertyValue')
  const bodyValue = readDOMMethod(computed(body), 'getPropertyValue')
  const image = bodyValue('background-image')
  const solid = image === 'none'
  // A propagated color paints behind the body's opacity group. Ordinary
  // opaque bodies do not need a separate layer for a solid background.
  if (
    !image ||
    (solid &&
      (bodyValue('opacity') === '1' ||
        !/^rgb\(\d+, \d+, \d+\)$/.test(bodyValue('background-color')))) ||
    rootValue('background-image') !== 'none' ||
    !['transparent', 'rgba(0, 0, 0, 0)'].includes(rootValue('background-color'))
  )
    return

  // Attachment positions images, never the canvas color. A clipped HTML
  // element can hide that color outside the exported body.
  if (
    !/^scroll(?:,\s*scroll)*$/.test(bodyValue('background-attachment')) &&
    (!solid || !unclippedRoot(rootValue))
  )
    return

  // The page canvas uses the HTML box to position the first body's image.
  // Containment suppresses propagation. This layer uses an untransformed
  // root whose content, padding and border boxes share the same dimensions.
  if (
    [rootValue, bodyValue].some(
      (value) =>
        value('display') !== 'block' ||
        value('position') !== 'static' ||
        value('contain') !== 'none' ||
        isSizeContainer(value('container-type')) ||
        !['', 'visible'].includes(value('content-visibility')) ||
        hasLocalTransform(value),
    ) ||
    ['padding', 'border-width'].some((name) => rootValue(name) !== '0px') ||
    rootValue('opacity') !== '1' ||
    rootValue('filter') !== 'none' ||
    rootValue('visibility') !== 'visible'
  )
    return

  const rootBox = readDOMMethod(root, 'getBoundingClientRect')()
  const bodyBox = readDOMMethod(body, 'getBoundingClientRect')()
  const rootWidth = readDOMProperty(rootBox, 'width')
  const rootHeight = readDOMProperty(rootBox, 'height')
  const x = readDOMProperty(rootBox, 'left') - readDOMProperty(bodyBox, 'left')
  const y = readDOMProperty(rootBox, 'top') - readDOMProperty(bodyBox, 'top')
  if (rootWidth <= 0 || rootHeight <= 0) return

  // Extend the painting area through the capture without resizing the
  // positioning area. This preserves sizes and offsets expressed in percent.
  const padding = [
    Math.max(0, y),
    Math.max(0, width - x - rootWidth),
    Math.max(0, height - y - rootHeight),
    Math.max(0, x),
  ]
    .map((side) => `${side}px`)
    .join(' ')
  // Engines can consult either HTML or body for propagated image sampling.
  // Keep the existing default when their computed values disagree.
  const sampling = rootValue('image-rendering')
  const imageRendering =
    !solid &&
    (sampling === 'pixelated' || sampling === 'crisp-edges') &&
    sampling === bodyValue('image-rendering')
      ? sampling
      : undefined
  // The cloned body does not include any clipping applied by HTML.
  // Do not expose previously hidden blocks in that case.
  let canLowerPlate = false
  if (!solid && [rootWidth, rootHeight, x, y].every(Number.isInteger)) {
    try {
      canLowerPlate =
        readDOMProperty(bodyBox, 'width') === width &&
        readDOMProperty(bodyBox, 'height') === height &&
        ['column-count', 'column-width'].every(
          (name) => rootValue(name) === 'auto',
        ) &&
        unclippedRoot(rootValue)
    } catch {
      // Keep the existing layer order when optional styles are unavailable.
    }
  }
  return {
    solid,
    canLowerPlate,
    imageRendering,
    left: Math.min(0, x),
    top: Math.min(0, y),
    width: rootWidth,
    height: rootHeight,
    padding,
  }
}

export function paintBodyCanvasBackground(
  svg: SVGElement,
  body: HTMLElement,
  background: CanvasBackground,
  aligned = false,
) {
  const foreground = readDOMProperty(body, 'parentElement')
  const bodyStyle = readDOMProperty(body, 'style')
  const value = readDOMMethod(bodyStyle, 'getPropertyValue')
  const image = value('background-image')
  // A missing embedded image must not opt into the solid-color path.
  if (!foreground || !image || (image === 'none') !== background.solid) return

  const owner = readDOMProperty(svg, 'ownerDocument')
  const layer = readDOMMethod(foreground, 'cloneNode')(false)
  const plate = readDocumentMethod(owner, 'createElementNS')(
    'http://www.w3.org/1999/xhtml',
    'div',
  ) as HTMLDivElement
  const style = readDOMProperty(plate, 'style')
  const { left, top, width, height, padding } = background
  writeDOMProperty(
    style,
    'cssText',
    `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px;` +
      `padding:${padding};background-origin:content-box;background-clip:border-box;`,
  )
  const set = readDOMMethod(style, 'setProperty')
  // Use the embedded declarations so resource overrides and failures match
  // the rest of the capture without another lookup.
  const properties = [
    'background-image',
    'background-color',
    'background-position',
    'background-size',
    'background-repeat',
    'background-blend-mode',
  ]
  properties.forEach((name) => set(name, value(name)))
  const { imageRendering } = background
  if (imageRendering && value('image-rendering') === imageRendering) {
    set('image-rendering', imageRendering)
  }
  const setForeground = readDOMMethod(bodyStyle, 'setProperty')
  setForeground('background-image', 'none')
  setForeground('background-color', 'transparent')
  if (aligned && background.canLowerPlate && hasSolidBodyBlocks(body))
    writeDOMProperty(style, 'zIndex', '-1')
  readDOMMethod(layer, 'appendChild')(plate)
  readDOMMethod(svg, 'insertBefore')(layer, foreground)
  // A clipped HTML root is not part of a body snapshot. Retain the
  // original raster source when its geometry or visibility is uncertain.
  return aligned && background.canLowerPlate && !background.solid
}
