import {
  copyDOMCollection,
  queryElements,
  readDOMMethod,
  readDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readDocumentMethod } from './document.js'
import type { CaptureRegion, Options } from './types.js'
import type { CaptureTask } from './task.js'
import {
  plainBitmapBackground,
  type BitmapSampling,
  firstBitmapPass,
  prepareRasterSnapshot,
} from './opaque-snapshot.js'
import { replaceOpaquePictureLayer } from './picture-layer-readback.js'
import type { SolidBand } from './solid-band-region.js'
import { staticBitmapSize } from './snapshot-density.js'
import { rewriteSVGStyleURLs } from './svg-style-imports.js'
import {
  rasterWithChromiumThumb,
  type readChromiumThumb,
  replaceDefaultScrollbar,
} from './chromium-scrollbar-thumb.js'
import type { FirefoxVideoFrame } from './firefox-video-raster.js'
import type { VideoRaster } from './webkit-video-raster.js'
import {
  useWebKitGrid,
  supportedSafari272,
  type EmbeddedImagePhase,
} from './webkit-fractional-grid.js'
import {
  readScrollbarPixels,
  isOpaqueScrollbarRaster,
  supportsScrollbarReadback,
} from './webkit-scrollbar-raster.js'
import {
  checkCanvasDimensions,
  createImage,
  exceedsCanvasDimensions,
  uuid,
} from './util.js'

export function getContext(
  canvas: HTMLCanvasElement,
  opaque = false,
  readFrequently = false,
) {
  const getCanvasContext = readDOMMethod(canvas, 'getContext')
  // Readback-oriented opaque surfaces preserve native glyph compositing.
  // Safari 27.2 uses different sampling for SVG gradients on the default surface.
  // Public canvas copies keep their ordinary alpha-enabled context.
  const context =
    opaque || readFrequently
      ? getCanvasContext('2d', { alpha: !opaque, willReadFrequently: true })
      : getCanvasContext('2d')
  if (!context) throw new Error('A 2D canvas context is not available')
  return context
}

export interface CaptureSnapshot {
  readonly svg: string
  readonly bodyPlate?: boolean
  readonly solidBands?: readonly SolidBand[]
  readonly opaqueBackgroundPossible: boolean
  readonly width: number
  readonly height: number
  readonly canvasWidth: number
  readonly canvasHeight: number
  readonly pixelRatio: number
  readonly nativeRatio: number
  readonly stabilizationAttempts: number
  readonly isolatedBitmapCandidate: boolean
  readonly naturalSecondLayer?: boolean
  readonly bitmapSampling?: BitmapSampling
  readonly embeddedImagePhase?: EmbeddedImagePhase
  readonly svgShapeReadback?: EmbeddedImagePhase
  readonly legacyVideoViewport?: { width: number; height: number }
  readonly insetScrollbarShadow: boolean
  readonly videoRaster?: VideoRaster
  readonly firefoxVideoFrame?: FirefoxVideoFrame
  readonly fractionalFixed?: ReadonlyMap<
    string,
    import('./root-fixed-origin.js').FractionalFixedTransform
  >
  readonly chromiumThumb?: ReturnType<typeof readChromiumThumb>
}

function webKitBackgroundAttempts(root: HTMLElement) {
  const seen = new Set<string>()
  let attempts = 1
  const inspectBackground = (node: Element) => {
    const style = readDOMProperty(node as HTMLElement, 'style')
    const background = readDOMProperty(style, 'backgroundImage')
    if (!/data:image\/(?:jpeg|png);base64,/i.test(background)) return false
    rewriteSVGStyleURLs(background, (url) => {
      if (attempts === 3 || seen.has(url)) return undefined
      seen.add(url)
      const source = url.replace(/^data:image\/(?:jpeg|png);base64,/i, (prefix) =>
        prefix.toLowerCase(),
      )
      const size = staticBitmapSize(source)
      // WebKit uses asynchronous decoding above 500 KiB of decoded RGBA.
      if (size && size.width * size.height * 4 > 500 * 1024)
        attempts = Math.max(attempts, source.startsWith('data:image/png;') ? 3 : 2)
      return undefined
    })
    return attempts === 3
  }
  if (inspectBackground(root)) return 3
  const descendants = copyDOMCollection(
    queryElements(root, '[style*="data:image/" i]'),
  )
  return descendants.some(inspectBackground) ? 3 : attempts
}

export function getStabilizationAttempts(
  root: HTMLElement,
  explicitAttempts?: number,
) {
  if (explicitAttempts != null) return explicitAttempts
  if (!/\bFirefox\/117\./.test(navigator.userAgent)) {
    // The first paint starts decoding large CSS bitmaps inside the SVG.
    // A fresh raster of the frozen source avoids the incomplete initial image.
    return supportedSafari272() &&
      navigator.platform.startsWith('Mac') &&
      !CSS.supports('-webkit-touch-callout', 'none')
      ? webKitBackgroundAttempts(root)
      : 1
  }

  // Firefox 117 can finish decoding the outer SVG before its nested SVG
  // background paints. A second decode of the same capture restores it.
  const usesSVGBackground = (element: Element) =>
    /url\(\s*['"]?data:image\/svg\+xml[;,]/i.test(
      readDOMProperty(
        readDOMProperty(element as HTMLElement, 'style'),
        'backgroundImage',
      ),
    )
  const candidates = queryElements(root, '[style*="data:image/svg+xml" i]')
  return usesSVGBackground(root) ||
    copyDOMCollection(candidates).some(usesSVGBackground)
    ? 2
    : 1
}

// The same CSS background uses different interpolation on WebKit ports.
// On Skia the default and medium modes are linear, while high is Catmull-Rom.
// Across the middle of [0, 128, 128, 0] those kernels yield 128 and 144.
// Keep the high-quality Core Graphics path unless we see both exact values.
let linearDownscale: boolean | undefined

function usesLinearDownscale() {
  if (linearDownscale != null) return linearDownscale
  const create = readDocumentMethod(document, 'createElement')
  const pattern = create('canvas')
  pattern.width = pattern.height = 4
  const source = getContext(pattern, false, true)
  source.fillRect(0, 0, 4, 4)
  source.fillStyle = '#808080'
  source.fillRect(1, 0, 2, 4)

  const strip = create('canvas')
  strip.width = 2
  strip.height = 1
  const sample = getContext(strip, false, true)
  sample.imageSmoothingQuality = 'medium'
  sample.drawImage(pattern, 0, 0, 1, 1)
  sample.imageSmoothingQuality = 'high'
  sample.drawImage(pattern, 1, 0, 1, 1)
  const { data } = sample.getImageData(0, 0, 2, 1)
  linearDownscale = data[0] === 128 && data[4] === 144
  return linearDownscale
}

// Skia and Core Graphics round half coverage in opposite directions.
export function backgroundEdgeAlpha(
  linear: boolean,
  crop: { width: number; height: number },
  imageWidth: number,
  imageHeight: number,
  width: number,
  drawHeight: number,
) {
  if (linear) return 128
  // Core Graphics clips the entire destination when expanding a
  // fractional source rect overshoots its width (GraphicsContextCG).
  // With an exact vertical extent the draw and clip each cover half
  // of the edge row. Require that coverage instead of accepting both.
  const clipped =
    crop.width < imageWidth &&
    Math.ceil(crop.width) === imageWidth &&
    crop.height === imageHeight &&
    Math.fround(imageWidth * Math.fround(width / crop.width)) > width &&
    Math.fround(imageHeight * Math.fround(drawHeight / crop.height)) ===
      drawHeight
  return clipped ? 63 : 127
}

// Decode only the resource in the frozen SVG. A failed or partially transparent
// probe must never contaminate the canvas used for normal SVG rendering.
async function drawBitmapBackground(
  source: string,
  width: number,
  height: number,
  options: Options,
  task: CaptureTask,
  sampling?: BitmapSampling,
) {
  const bitmap = plainBitmapBackground(source, width, height, sampling)
  if (!bitmap) return
  try {
    const image = await createImage(bitmap.url, options)
    task.check()
    const imageWidth = readDOMProperty(image, 'naturalWidth')
    const imageHeight = readDOMProperty(image, 'naturalHeight')
    let crop = bitmap.crop
    if (imageWidth !== bitmap.width || imageHeight !== bitmap.height) {
      // A JPEG decoder can apply EXIF orientation. Only accept an exact
      // transposition with a valid crop for the decoded dimensions.
      if (imageWidth !== bitmap.height || imageHeight !== bitmap.width) return
      crop = bitmap.transposedCrop
      if (!crop) return
    } else if (!crop && bitmap.transposedCrop) return

    const canvas = readDocumentMethod(document, 'createElement')('canvas')
    writeDOMProperty(canvas, 'width', width)
    writeDOMProperty(canvas, 'height', height)
    const ctx = getContext(canvas, false, !!crop)
    if (crop) {
      // WebKit applies different edge sampling to a full image scaled and
      // then clipped by the canvas. Crop in source space before scaling.
      if (!('imageSmoothingQuality' in ctx)) return
      ctx.imageSmoothingQuality = 'high'
      if (ctx.imageSmoothingQuality !== 'high') return
      const linear = usesLinearDownscale()
      if (linear) {
        ctx.imageSmoothingQuality = 'medium'
        if (ctx.imageSmoothingQuality !== 'medium') return
      }
      const drawHeight = 'drawHeight' in bitmap ? bitmap.drawHeight : height
      ctx.drawImage(
        image,
        0,
        0,
        crop.width,
        crop.height,
        0,
        0,
        width,
        drawHeight,
      )
      if ('backdrop' in bitmap) {
        // Painting the color first would mask an incomplete image draw.
        const { data } = ctx.getImageData(0, 0, width, height)
        const rows = Math.floor(drawHeight)
        const edgeAlpha = backgroundEdgeAlpha(
          linear,
          crop,
          imageWidth,
          imageHeight,
          width,
          drawHeight,
        )
        for (let y = 0; y < height; y += 1) {
          const alpha = y < rows ? 255 : y < drawHeight ? edgeAlpha : 0
          const end = (y + 1) * width * 4
          for (let i = y * width * 4 + 3; i < end; i += 4) {
            if (data[i] !== alpha) return
          }
        }
        ctx.save()
        ctx.globalCompositeOperation = 'destination-over'
        if (ctx.globalCompositeOperation !== 'destination-over') return
        ctx.fillStyle = bitmap.backdrop
        ctx.fillRect(0, rows, width, height - rows)
        ctx.restore()
      }
    } else {
      ctx.drawImage(image, 0, 0)
    }
    // Any transparent pixel could expose a CSS layer below this image.
    const { data } = ctx.getImageData(0, 0, width, height)
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] !== 255) return
    }
    const style = readDOMProperty(canvas, 'style')
    writeDOMProperty(style, 'width', `${width}px`)
    writeDOMProperty(style, 'height', `${height}px`)
    return canvas
  } catch {
    // Fall back on a decode, draw or readback failure. Propagate cancellation.
    task.check()
    return undefined
  }
}

// Keep the decimal inputs separate until they share an integer scale.
function decimalUnits(start: number, span: number, limit: number) {
  const values = [start, span, limit].map(String)
  if (values.some((value) => value.includes('e'))) return undefined

  const parts = values.map((value) => value.split('.'))
  const places = Math.max(...parts.map(([, digits = '']) => digits.length))
  const units = parts.map(([whole, digits = '']) =>
    Number(whole + digits.padEnd(places, '0')),
  )
  return units.every(Number.isSafeInteger) ? units : undefined
}

// A decimal crop can end exactly on the CSS edge even when subtraction
// rounds the remaining space down (32 - 31.1 < 0.9). Check only rejected
// spans. A rounded sum alone would also accept 31 + (1 + Number.EPSILON).
function endsAtDecimalEdge(start: number, span: number, limit: number) {
  if (start >= limit || span >= limit) return false
  const units = decimalUnits(start, span, limit)
  return units && units[0] + units[1] === units[2]
}

// Map both sides together. Rounding an exact decimal edge to just below or
// above an integer would include an extra pixel in the outward crop.
function pixelBounds(
  start: number,
  span: number,
  limit: number,
  pixels: number,
) {
  const first = (start * pixels) / limit
  const last = ((start + span) * pixels) / limit
  if (!Number.isInteger(first) || !Number.isInteger(last)) {
    const units = decimalUnits(start, span, limit)
    if (units) {
      const [offset, size, edge] = units
      const end = (offset + size) * pixels
      if (offset + size <= edge && Number.isSafeInteger(end))
        return [Math.floor((offset * pixels) / edge), Math.ceil(end / edge)]
    }
    // A long span such as width / 3 may prevent joint decimal scaling.
    // Scale the origin and one CSS pixel instead. Only correct the start
    // when the span falls strictly between the two pixel boundaries that
    // give the existing end. Equality after division can hide an overrun.
    const left = Math.ceil(first)
    const right = Math.ceil(last)
    if (first < left && right > left) {
      const origin = decimalUnits(start, 1, limit)
      if (origin) {
        const [offset, scale, edge] = origin
        const position = offset * pixels
        const end = (right - left) * edge
        const step = scale * pixels
        if (
          [position, end, step].every(Number.isSafeInteger) &&
          position === left * edge &&
          span > (end - edge) / step &&
          span < end / step
        )
          return [left, right]
      }
    }
  }
  return [Math.floor(first), Math.ceil(last)]
}

function regionPixels(
  region: CaptureRegion,
  width: number,
  height: number,
  outputWidth: number,
  outputHeight: number,
) {
  if (
    !region ||
    typeof region !== 'object' ||
    width <= 0 ||
    height <= 0 ||
    outputWidth <= 0 ||
    outputHeight <= 0
  )
    throw new RangeError('Canvas region must be inside the capture')
  const { x, y, width: regionWidth, height: regionHeight } = region
  if (
    ![x, y, regionWidth, regionHeight].every(Number.isFinite) ||
    x < 0 ||
    y < 0 ||
    regionWidth <= 0 ||
    regionHeight <= 0 ||
    x > width ||
    y > height ||
    (regionWidth > width - x && !endsAtDecimalEdge(x, regionWidth, width)) ||
    (regionHeight > height - y && !endsAtDecimalEdge(y, regionHeight, height))
  )
    throw new RangeError('Canvas region must be inside the capture')
  const [left, right] = pixelBounds(x, regionWidth, width, outputWidth)
  const [top, bottom] = pixelBounds(y, regionHeight, height, outputHeight)
  const pixelWidth = Math.min(outputWidth, right) - left
  const pixelHeight = Math.min(outputHeight, bottom) - top
  if (
    ![left, top, pixelWidth, pixelHeight].every(Number.isSafeInteger) ||
    pixelWidth <= 0 ||
    pixelHeight <= 0
  )
    throw new RangeError('Canvas region must contain output pixels')

  return { left, top, width: pixelWidth, height: pixelHeight }
}

export function createCaptureRaster(
  snapshot: CaptureSnapshot,
  options: Options,
  task: CaptureTask,
) {
  // Retain only drawing inputs. The output stage owns the serialized SVG.
  const {
    width,
    height,
    opaqueBackgroundPossible,
    canvasWidth,
    canvasHeight,
    pixelRatio,
    nativeRatio,
    stabilizationAttempts: attempts,
    embeddedImagePhase,
    svgShapeReadback,
    legacyVideoViewport,
    insetScrollbarShadow,
    chromiumThumb,
  } = snapshot
  let solidBands = snapshot.solidBands
  const regionRequiresFullRaster = !solidBands
  let videoRaster = snapshot.videoRaster
  let firefoxVideoFrame = snapshot.firefoxVideoFrame
  let fractionalFixed = snapshot.fractionalFixed
  // The snapshot retains serialized content, never the live source tree.
  let raster:
    | Promise<{
        canvas: HTMLCanvasElement
        requestedWidth: number
        requestedHeight: number
      }>
    | undefined

  const render = (serialized: string) => {
    task.check()
    if (!raster) {
      raster = (async () => {
        task.stage('render')
        if (!width || !height || !canvasWidth || !canvasHeight) {
          throw new Error('Cannot rasterize a zero-sized capture')
        }
        const source =
          chromiumThumb && chromiumThumb.kind !== 'default-readback'
            ? await rasterWithChromiumThumb(serialized, chromiumThumb, options)
            : serialized
        task.check()
        // Resolve the bitmap size before decoding the private image. Canvas
        // dimensions are integers, so clamping one axis can change the ratio.
        let canvas = readDocumentMethod(document, 'createElement')('canvas')
        writeDOMProperty(canvas, 'width', canvasWidth * pixelRatio)
        writeDOMProperty(canvas, 'height', canvasHeight * pixelRatio)
        const inputWidth = readDOMProperty(canvas, 'width')
        const inputHeight = readDOMProperty(canvas, 'height')
        if (!options.skipAutoScale) checkCanvasDimensions(canvas)
        const outputWidth = readDOMProperty(canvas, 'width')
        const outputHeight = readDOMProperty(canvas, 'height')
        const autoScaled =
          outputWidth !== inputWidth || outputHeight !== inputHeight
        if (autoScaled) {
          task.warn(
            Object.freeze({
              code: 'canvas-auto-scaled',
              resource: 'canvas',
              message: `Canvas scaled from ${inputWidth}×${inputHeight} to ${outputWidth}×${outputHeight}`,
              requestedWidth: inputWidth,
              requestedHeight: inputHeight,
              actualWidth: outputWidth,
              actualHeight: outputHeight,
            }),
          )
          task.check()
        }
        const isolatedBitmap =
          snapshot.isolatedBitmapCandidate && !autoScaled && !legacyVideoViewport
        const sampling =
          nativeRatio === 2 &&
          attempts === 2 &&
          !snapshot.naturalSecondLayer &&
          source === serialized
            ? snapshot.bitmapSampling
            : undefined
        if (isolatedBitmap && (nativeRatio === 1 || sampling)) {
          const direct = await drawBitmapBackground(
            source,
            width,
            height,
            options,
            task,
            sampling,
          )
          task.check()
          if (direct) {
            return {
              canvas: direct,
              requestedWidth: inputWidth,
              requestedHeight: inputHeight,
            }
          }
        }
        let videoViewport: CaptureSnapshot['legacyVideoViewport']
        if (legacyVideoViewport) {
          if (!autoScaled) {
            videoViewport = {
              width: Math.ceil(width),
              height: Math.ceil(height),
            }
          } else if (
            [legacyVideoViewport.width, legacyVideoViewport.height].every(
              (size) => size > 0 && Number.isInteger(size),
            )
          ) {
            // Preserve the original sampling when default video dimensions
            // cross the canvas cap. Keep the public SVG and actual allocation.
            videoViewport = legacyVideoViewport
          }
        }
        const rasterWidth = videoViewport?.width ?? width
        const rasterHeight = videoViewport?.height ?? height
        const fillScaledViewport =
          autoScaled &&
          outputWidth > 0 &&
          outputHeight > 0 &&
          canvasWidth * height === canvasHeight * width &&
          outputWidth * rasterHeight !== outputHeight * rasterWidth
        const prepared = prepareRasterSnapshot(
          source,
          width,
          height,
          pixelRatio,
          canvasWidth,
          canvasHeight,
          nativeRatio,
          fillScaledViewport,
          videoViewport,
          autoScaled ? undefined : videoRaster,
          autoScaled ? undefined : firefoxVideoFrame,
          autoScaled ? undefined : embeddedImagePhase,
          autoScaled ? undefined : svgShapeReadback,
          opaqueBackgroundPossible,
          autoScaled ? undefined : fractionalFixed,
          snapshot.bodyPlate &&
            !autoScaled &&
            attempts === 1 &&
            source === serialized,
        )
        videoRaster = undefined
        firefoxVideoFrame = undefined
        fractionalFixed = undefined
        const rasterSource =
          prepared.denseSource && (await useWebKitGrid(nativeRatio)) === true
            ? prepared.denseSource
            : prepared.source
        const denseCrop =
          rasterSource === prepared.denseSource ? prepared.denseCrop : undefined
        const useScrollbarReadback =
          insetScrollbarShadow &&
          supportsScrollbarReadback() &&
          !options.backgroundColor &&
          rasterSource === source &&
          canvasWidth === width &&
          canvasHeight === height &&
          [1, 2, 3].includes(pixelRatio) &&
          [width, height].every((dimension) => Number.isInteger(dimension)) &&
          width * pixelRatio <= 2048 &&
          height * pixelRatio <= 2048 &&
          width * height * pixelRatio * pixelRatio <= 1024 * 1024
        // A separate bitmap copy is confined to a discarded first pass.
        // The body plate keeps CSS sampling on the single retained draw.
        const firstSource =
          isolatedBitmap &&
          nativeRatio === 2 &&
          (attempts === 2 || attempts === 3) &&
          rasterSource === serialized
            ? firstBitmapPass(
                rasterSource,
                width,
                height,
                snapshot.naturalSecondLayer,
                attempts === 3 ? 'png' : 'jpeg',
              )
            : prepared.bodyPlateSource
        task.check()
        for (let attempt = 0; attempt < attempts; attempt += 1) {
          // Re-rasterize the same serialized SVG. Re-cloning would capture a
          // different DOM state and defeat snapshot semantics.
          // Reusing its URL can retain the first incomplete decoded image.
          // A document-level XML comment gives retries a fresh decode key
          // without changing visual content, selectors or the saved snapshot.
          const renderSource = attempt
            ? rasterSource.replace(
                ',',
                `,${encodeURIComponent(`<!-- html-to-image retry ${uuid()} -->`)}`,
              )
            : firstSource ?? rasterSource
          // eslint-disable-next-line no-await-in-loop
          const image = await createImage(
            renderSource,
            options,
            undefined,
            attempt === 0 && firstSource ? rasterSource : undefined,
          )
          task.check()
          if (attempt) {
            canvas = readDocumentMethod(document, 'createElement')('canvas')
            writeDOMProperty(canvas, 'width', outputWidth)
            writeDOMProperty(canvas, 'height', outputHeight)
          }
          writeDOMProperty(
            readDOMProperty(canvas, 'style'),
            'width',
            `${canvasWidth}px`,
          )
          writeDOMProperty(
            readDOMProperty(canvas, 'style'),
            'height',
            `${canvasHeight}px`,
          )
          // Use the native downsampling path only for the private SVG.
          // A failed load can have restored the original source.
          const halfSizePlate =
            prepared.halfSizePlate &&
            readDOMProperty(image, 'src') === prepared.bodyPlateSource
          const ctx = getContext(
            canvas,
            prepared.opaque,
            halfSizePlate ||
              prepared.readFrequently ||
              (!prepared.opaque && rasterSource === prepared.denseSource),
          )
          if (halfSizePlate) ctx.imageSmoothingQuality = 'high'
          else if (
            rasterSource === prepared.denseSource &&
            prepared.denseImageSmoothingQuality
          )
            ctx.imageSmoothingQuality = prepared.denseImageSmoothingQuality
          if (options.backgroundColor) {
            ctx.fillStyle = options.backgroundColor
            ctx.fillRect(
              0,
              0,
              readDOMProperty(canvas, 'width'),
              readDOMProperty(canvas, 'height'),
            )
          }
          const viewport = autoScaled ? undefined : prepared.videoViewport
          if (denseCrop) {
            ctx.drawImage(image, -denseCrop.x, -denseCrop.y)
          } else {
            ctx.drawImage(
              image,
              0,
              0,
              viewport ? viewport.width * pixelRatio : outputWidth,
              viewport ? viewport.height * pixelRatio : outputHeight,
            )
          }
          if (
            chromiumThumb?.kind === 'default-readback' &&
            !prepared.opaque &&
            !prepared.readFrequently &&
            !options.backgroundColor &&
            !autoScaled &&
            !denseCrop &&
            !viewport &&
            rasterSource === source
          )
            replaceDefaultScrollbar(ctx, image, chromiumThumb)
          if (
            useScrollbarReadback &&
            (prepared.opaque || isOpaqueScrollbarRaster(ctx))
          ) {
            // eslint-disable-next-line no-await-in-loop
            const pixels = await readScrollbarPixels(
              image,
              renderSource,
              outputWidth,
              outputHeight,
              options,
            )
            task.check()
            if (pixels) ctx.putImageData(pixels, 0, 0)
          }
          if (
            prepared.pictureLayer &&
            !prepared.opaque &&
            !prepared.readFrequently &&
            rasterSource === source &&
            !useScrollbarReadback &&
            attempt + 1 >= attempts
          ) {
            replaceOpaquePictureLayer(ctx, image, prepared.pictureLayer)
          }
        }
        return {
          canvas,
          requestedWidth: inputWidth,
          requestedHeight: inputHeight,
        }
      })()
    }
    return raster
  }

  const renderRegion = async (serialized: string, region: CaptureRegion) => {
    const fullWidth = Math.trunc(canvasWidth * pixelRatio)
    const fullHeight = Math.trunc(canvasHeight * pixelRatio)
    const area = regionPixels(region, width, height, fullWidth, fullHeight)
    if (
      !options.skipAutoScale &&
      exceedsCanvasDimensions(area.width, area.height)
    )
      throw new RangeError('Canvas region exceeds the canvas dimension limit')
    const bands = solidBands
    if (
      !bands &&
      !options.skipAutoScale &&
      exceedsCanvasDimensions(fullWidth, fullHeight)
    )
      throw new RangeError(
        'This region requires a full-size raster beyond the canvas dimension limit',
      )

    const canvas = readDocumentMethod(document, 'createElement')('canvas')
    writeDOMProperty(canvas, 'width', area.width)
    writeDOMProperty(canvas, 'height', area.height)
    const style = readDOMProperty(canvas, 'style')
    writeDOMProperty(
      style,
      'width',
      `${(region.width * canvasWidth) / width}px`,
    )
    writeDOMProperty(
      style,
      'height',
      `${(region.height * canvasHeight) / height}px`,
    )
    if (bands) {
      task.stage('render')
      task.check()
      const context = getContext(canvas)
      const bottom = area.top + area.height
      let start = 0
      for (let index = 0; index < bands.length; index += 1) {
        const { end, color } = bands[index]
        if (start >= bottom) break
        if (end > area.top) {
          const top = Math.max(start, area.top)
          context.fillStyle = color
          context.fillRect(
            0,
            top - area.top,
            area.width,
            Math.min(end, bottom) - top,
          )
        }
        start = end
      }
      return canvas
    }

    const { canvas: full } = await render(serialized)
    task.check()
    if (
      readDOMProperty(full, 'width') !== fullWidth ||
      readDOMProperty(full, 'height') !== fullHeight
    )
      throw new RangeError(
        'The full raster cannot preserve the region pixel scale',
      )
    const pixels = getContext(full).getImageData(
      area.left,
      area.top,
      area.width,
      area.height,
    )
    const regionImageData = new ImageData(
      new Uint8ClampedArray(pixels.data),
      area.width,
      area.height,
    )
    getContext(canvas).putImageData(regionImageData, 0, 0)
    return canvas
  }

  return {
    render,
    renderRegion,
    regionRequiresFullRaster,
    dispose() {
      solidBands = undefined
      videoRaster = undefined
      firefoxVideoFrame = undefined
      fractionalFixed = undefined
      raster = undefined
    },
  }
}
