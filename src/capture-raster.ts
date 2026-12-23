import { readDOMMethod, readDOMProperty, writeDOMProperty } from './dom.js'
import { readDocumentMethod } from './document.js'
import type { CaptureRegion, Options } from './types.js'
import type { CaptureTask } from './task.js'
import {
  plainBitmapBackground,
  prepareRasterSnapshot,
} from './opaque-snapshot.js'
import { replaceOpaquePictureLayer } from './picture-layer-readback.js'
import type { SolidBand } from './solid-band-region.js'
import {
  yieldAfterRasterPaint,
  type RasterStabilizationPlan,
} from './raster-stabilization.js'
import {
  rasterWithChromiumThumb,
  type readChromiumThumb,
  replaceDefaultScrollbar,
} from './chromium-scrollbar-thumb.js'
import type { FirefoxVideoFrame } from './firefox-video-raster.js'
import type { VideoRaster } from './webkit-video-raster.js'
import {
  useWebKitGrid,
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
  readonly solidBands?: readonly SolidBand[]
  readonly opaqueBackgroundPossible: boolean
  readonly width: number
  readonly height: number
  readonly canvasWidth: number
  readonly canvasHeight: number
  readonly pixelRatio: number
  readonly nativeRatio: number
  readonly stabilizationPlan: RasterStabilizationPlan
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
    regionWidth > width - x ||
    regionHeight > height - y
  )
    throw new RangeError('Canvas region must be inside the capture')
  const right = x + regionWidth
  const bottom = y + regionHeight

  const left = Math.floor((x * outputWidth) / width)
  const top = Math.floor((y * outputHeight) / height)
  const pixelWidth =
    Math.min(outputWidth, Math.ceil((right * outputWidth) / width)) - left
  const pixelHeight =
    Math.min(outputHeight, Math.ceil((bottom * outputHeight) / height)) - top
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
    stabilizationPlan,
    embeddedImagePhase,
    svgShapeReadback,
    legacyVideoViewport,
    insetScrollbarShadow,
    chromiumThumb,
  } = snapshot
  const { attempts, kind } = stabilizationPlan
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
        if (
          kind === 'webkit-bitmap-background' &&
          !autoScaled &&
          pixelRatio === 1 &&
          nativeRatio === 1 &&
          width === canvasWidth &&
          height === canvasHeight &&
          !options.backgroundColor &&
          !embeddedImagePhase &&
          !svgShapeReadback &&
          !legacyVideoViewport &&
          !insetScrollbarShadow &&
          !chromiumThumb &&
          !videoRaster &&
          !firefoxVideoFrame &&
          !fractionalFixed
        ) {
          const bitmap = plainBitmapBackground(source, width, height)
          if (bitmap) {
            try {
              const image = await createImage(bitmap.url, options)
              task.check()
              if (
                readDOMProperty(image, 'naturalWidth') === bitmap.width &&
                readDOMProperty(image, 'naturalHeight') === bitmap.height
              ) {
                const direct = readDocumentMethod(
                  document,
                  'createElement',
                )('canvas')
                writeDOMProperty(direct, 'width', outputWidth)
                writeDOMProperty(direct, 'height', outputHeight)
                const ctx = getContext(direct)
                ctx.drawImage(image, 0, 0)
                const { data } = ctx.getImageData(
                  0,
                  0,
                  outputWidth,
                  outputHeight,
                )
                // A transparent pixel may expose a CSS layer beneath the bitmap.
                // Never discard those layers unless the direct result proves
                // complete coverage of the output.
                let opaque = true
                for (let i = 3; i < data.length; i += 4) {
                  if (data[i] !== 255) {
                    opaque = false
                    break
                  }
                }
                if (opaque) {
                  const style = readDOMProperty(direct, 'style')
                  writeDOMProperty(style, 'width', `${canvasWidth}px`)
                  writeDOMProperty(style, 'height', `${canvasHeight}px`)
                  return {
                    canvas: direct,
                    requestedWidth: inputWidth,
                    requestedHeight: inputHeight,
                  }
                }
              }
            } catch {
              // A direct-decode failure is not a new export failure. Respect
              // cancellation, then fall back to the unchanged frozen SVG.
              task.check()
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
            : rasterSource
          // eslint-disable-next-line no-await-in-loop
          const image = await createImage(renderSource, options)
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
          const ctx = getContext(
            canvas,
            prepared.opaque,
            prepared.readFrequently ||
              (!prepared.opaque && rasterSource === prepared.denseSource),
          )
          if (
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
          if (kind === 'webkit-bitmap-background' && attempt + 1 < attempts) {
            // eslint-disable-next-line no-await-in-loop
            await yieldAfterRasterPaint(task)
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
