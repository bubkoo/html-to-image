import {
  readDOMMethod,
  readDOMProperty,
  readOptionalDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readDocumentMethod } from './document.js'
import { elementProperty, nodeProperty, nodeRoot } from './style-parent.js'
import type { Options } from './types.js'
import {
  supportedSafari272,
  type EmbeddedImagePhase,
} from './webkit-fractional-grid.js'

const properties = [
  'width',
  'height',
  'left',
  'top',
  'object-fit',
  'object-position',
]
const pixels = /^-?\d+(?:\.\d+)?px$/
const percentages = /^(-?\d+(?:\.\d+)?)% (-?\d+(?:\.\d+)?)%$/
const density = 2

export interface VideoRaster {
  source: string
  bitmap: string
  geometry: readonly string[]
  phase?: EmbeddedImagePhase
}

interface VideoRasterCapture {
  target: WeakSet<Element>
  raster?: VideoRaster
}

// Capture options are unique to one task. Neither the candidate nor its
// prepared PNG owns a source node across the asynchronous snapshot steps.
const candidates = new WeakMap<Options, VideoRasterCapture>()

export function selectVideoRaster(
  root: HTMLElement,
  options: Options,
  width: number,
  height: number,
  nativeRatio: number,
  pixelRatio: number,
) {
  if (
    nativeRatio !== density ||
    pixelRatio !== density ||
    !supportedSafari272() ||
    !navigator.platform.startsWith('Mac') ||
    CSS.supports('-webkit-touch-callout', 'none') ||
    ![width, height].every(Number.isInteger) ||
    width * density > 2048 ||
    height * density > 2048 ||
    width * height * density * density > 1024 * 1024 ||
    options.canvasWidth != null ||
    options.canvasHeight != null ||
    options.width != null ||
    options.height != null ||
    options.onClone ||
    options.onCloneNode ||
    options.plugins?.some(({ transformClone }) => transformClone) ||
    Object.keys(options.style || {}).length
  )
    return
  const video = readDOMProperty(root, 'firstElementChild')
  if (
    readDOMProperty(root, 'ownerDocument') === document &&
    readDOMProperty(root, 'localName') === 'div' &&
    readDOMProperty(root, 'childElementCount') === 1 &&
    video &&
    readDOMProperty(video, 'localName') === 'video'
  )
    candidates.set(options, { target: new WeakSet([video]) })
}

// WebKit resolves fit and position in 1/64 CSS-pixel layout units. Its video
// renderer then rounds each local edge to an integer before applying the paint
// offset. Drawing the already-decoded PNG into that box samples differently.
const layoutUnit = (value: number) => Math.trunc(value * 64) / 64

function ordinaryVideoPaint(value: (name: string) => string) {
  return (
    ['', 'none'].includes(value('object-view-box')) &&
    ['', 'auto'].includes(value('image-rendering'))
  )
}

function videoRootPhase(root: HTMLElement, rect: DOMRect, options: Options) {
  const viewport = window.visualViewport
  if (
    options.filter ||
    options.plugins?.length ||
    nodeRoot(root) !== document ||
    window !== window.top ||
    window.scrollX !== 0 ||
    window.scrollY !== 0 ||
    !viewport ||
    viewport.scale !== 1 ||
    viewport.offsetLeft !== 0 ||
    viewport.offsetTop !== 0 ||
    rect.left < 0 ||
    rect.top < 0 ||
    rect.right > viewport.width ||
    rect.bottom > viewport.height
  )
    return

  const getStyle = readDOMMethod(window, 'getComputedStyle')
  for (
    let ancestor: Element | null = root;
    ancestor;
    ancestor = nodeProperty(ancestor, 'parentElement')
  ) {
    const value = readDOMMethod(getStyle(ancestor), 'getPropertyValue')
    if (
      elementProperty(ancestor, 'assignedSlot') ||
      elementProperty(ancestor, 'namespaceURI') !==
        'http://www.w3.org/1999/xhtml' ||
      [
        'transform',
        'translate',
        'scale',
        'rotate',
        'perspective',
        'offset-path',
        'clip-path',
      ].some((name) => !['', 'none'].includes(value(name))) ||
      !['', 'auto'].includes(value('clip')) ||
      !['', '1', 'normal'].includes(value('zoom')) ||
      (ancestor !== root &&
        ['overflow-x', 'overflow-y'].some((name) => value(name) !== 'visible'))
    )
      return
  }
  return {
    x: (rect.left * density) % 1,
    y: (rect.top * density) % 1,
  }
}

export function freezeVideoRaster(
  video: HTMLVideoElement,
  options: Options,
  encodeFrame: (frame: CanvasImageSource) => string,
) {
  const candidate = candidates.get(options)
  if (!candidate?.target.has(video)) return
  let frame: VideoFrame | undefined
  try {
    const media = readDOMProperty(video, 'srcObject')
    const presentation = readOptionalDOMProperty(
      video as HTMLVideoElement & { readonly webkitPresentationMode?: string },
      'webkitPresentationMode',
    )
    if (
      (presentation && presentation !== 'inline') ||
      (!media && !readDOMProperty(video, 'paused')) ||
      (media &&
        (typeof MediaStream !== 'function' ||
          typeof VideoFrame !== 'function' ||
          !(media instanceof MediaStream) ||
          !readDOMProperty(media, 'active'))) ||
      readDOMProperty(video, 'seeking') ||
      readDOMProperty(video, 'poster') ||
      readDOMProperty(video, 'controls') ||
      readDOMProperty(video, 'readyState') <
        readDOMProperty(video, 'HAVE_CURRENT_DATA')
    )
      return
    const intrinsicWidth = readDOMProperty(video, 'videoWidth')
    const intrinsicHeight = readDOMProperty(video, 'videoHeight')
    if (!intrinsicWidth || !intrinsicHeight) return
    const style = readDOMMethod(window, 'getComputedStyle')(video)
    const value = readDOMMethod(style, 'getPropertyValue')
    const geometry = properties.map(value)
    const [cssWidth, cssHeight, cssX, cssY, fit, position] = geometry
    const axes = [cssWidth, cssHeight, cssX, cssY]
    const alignment = percentages.exec(position)
    if (
      !axes.every((axis) => pixels.test(axis)) ||
      !alignment ||
      !['cover', 'contain', 'fill', 'none', 'scale-down'].includes(fit) ||
      value('position') !== 'absolute' ||
      value('display') !== 'block' ||
      !ordinaryVideoPaint(value) ||
      ['top', 'right', 'bottom', 'left'].some((side) =>
        ['padding-' + side, 'border-' + side + '-width'].some(
          (name) => value(name) !== '0px',
        ),
      ) ||
      ['top-left', 'top-right', 'bottom-left', 'bottom-right'].some(
        (corner) => value(`border-${corner}-radius`) !== '0px',
      )
    )
      return
    const [width, height, x, y] = axes.map((axis) => parseFloat(axis))
    const root = readDOMProperty(video, 'parentElement')
    if (!root || readDOMProperty(video, 'offsetParent') !== root) return
    const rect = readDOMMethod(video, 'getBoundingClientRect')()
    const viewport = readDOMMethod(root, 'getBoundingClientRect')()
    const { left, top } = rect
    if (
      width <= 0 ||
      height <= 0 ||
      width * density > 2048 ||
      height * density > 2048 ||
      width * height * density * density > 1024 * 1024 ||
      [width, height, x, y].every(Number.isInteger) ||
      ![width, height, left, top].every((axis) =>
        Number.isInteger(axis * density),
      ) ||
      rect.width !== width ||
      rect.height !== height ||
      left - viewport.left !== x ||
      top - viewport.top !== y
    )
      return

    // The video's visible edges are aligned in the source viewport, even if
    // left/top are fractional in its containing block. Reproduce that block's
    // layout phase before painting the pre-rasterized frame.
    let phase: EmbeddedImagePhase | undefined
    if (![x, y].every((axis) => Number.isInteger(axis * density))) {
      if (
        x < 0 ||
        y < 0 ||
        x + width > viewport.width ||
        y + height > viewport.height
      )
        return
      phase = videoRootPhase(root, viewport, options)
      if (!phase) return
    }

    const horizontalAlignment = Number(alignment[1]) / 100
    const verticalAlignment = Number(alignment[2]) / 100
    if (![horizontalAlignment, verticalAlignment].every(Number.isFinite)) return
    const keepIntrinsicSize =
      fit === 'none' ||
      (fit === 'scale-down' &&
        intrinsicWidth <= width &&
        intrinsicHeight <= height)
    let fitWidth = keepIntrinsicSize ? intrinsicWidth : width
    let fitHeight = keepIntrinsicSize ? intrinsicHeight : height
    if (!keepIntrinsicSize && fit !== 'fill') {
      const widthLimitsFit =
        width * intrinsicHeight > height * intrinsicWidth === (fit === 'cover')
      if (widthLimitsFit)
        fitHeight = layoutUnit((width * intrinsicHeight) / intrinsicWidth)
      else fitWidth = layoutUnit((height * intrinsicWidth) / intrinsicHeight)
    }
    const offsetX = layoutUnit((width - fitWidth) * horizontalAlignment)
    const offsetY = layoutUnit((height - fitHeight) * verticalAlignment)
    const snapX = Math.round(offsetX)
    const snapY = Math.round(offsetY)
    const snapWidth = Math.round(offsetX + fitWidth) - snapX
    const snapHeight = Math.round(offsetY + fitHeight) - snapY
    if (snapWidth <= 0 || snapHeight <= 0) return

    const canvas = readDocumentMethod(document, 'createElement')('canvas')
    writeDOMProperty(canvas, 'width', width * density)
    writeDOMProperty(canvas, 'height', height * density)
    const ctx = readDOMMethod(canvas, 'getContext')('2d', {
      willReadFrequently: true,
    })
    if (!ctx) return
    // A playing stream can advance between draws. Use one frame for both the
    // public SVG image and the privately resampled bitmap.
    if (media) frame = new VideoFrame(video, { timestamp: 0 })
    const image = frame || video
    ctx.scale(density, density)
    ctx.drawImage(image, snapX, snapY, snapWidth, snapHeight)
    const bitmap = readDOMMethod(canvas, 'toDataURL')()
    if (!bitmap.startsWith('data:image/png;')) return
    const source = encodeFrame(image)
    candidate.raster = { source, bitmap, geometry, phase }
    return source
  } catch {
    // Optional private pre-rasterization can fall back to the ordinary frame.
  } finally {
    frame?.close()
  }
}

export function takeVideoRaster(options: Options) {
  const raster = candidates.get(options)?.raster
  candidates.delete(options)
  return raster
}

export function matchVideoRaster(root: HTMLElement, raster: VideoRaster) {
  const image = root.firstElementChild as HTMLImageElement | null
  if (
    root.childElementCount === 1 &&
    image?.localName === 'img' &&
    image.getAttribute('src') === raster.source &&
    ordinaryVideoPaint((name) => image.style.getPropertyValue(name)) &&
    properties.every(
      (name, index) =>
        image.style.getPropertyValue(name) === raster.geometry[index],
    )
  )
    return image
  return undefined
}
