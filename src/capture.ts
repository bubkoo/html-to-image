import { readDOMMethod, readDOMProperty, writeDOMProperty } from './dom.js'
import { readDocumentMethod } from './document.js'
import type {
  Capture,
  CaptureNode,
  CaptureRegion,
  EncodingOptions,
  Options,
} from './types.js'
import { cloneNode, ensureSVGSymbols } from './clone-node.js'
import { applyStyle } from './apply-style.js'
import {
  prepareDocumentViewport,
  wrapDocumentViewport,
} from './document-viewport.js'
import { embedWebFonts } from './embed-webfonts.js'
import { embedImages, embedClonedStyles } from './embed-images.js'
import { CaptureTask } from './task.js'
import {
  mayHaveOpaqueBackground,
  prepareRasterSnapshot,
} from './opaque-snapshot.js'
import { replaceOpaquePictureLayer } from './picture-layer-readback.js'
import { solidBandRegions, type SolidBand } from './solid-band-region.js'
import {
  rasterWithChromiumThumb,
  readChromiumThumb,
  replaceDefaultScrollbar,
} from './chromium-scrollbar-thumb.js'
import {
  observeFirefoxVideo,
  type FirefoxVideoFrame,
} from './firefox-video-raster.js'
import {
  selectVideoRaster,
  takeVideoRaster,
  type VideoRaster,
} from './webkit-video-raster.js'
import {
  sourceWebKitImagePhase,
  sourceWebKitSVGShapeGrid,
  sourceWebKitRatio,
  supportedSafari272,
  useWebKitGrid,
  type EmbeddedImagePhase,
} from './webkit-fractional-grid.js'
import {
  readScrollbarPixels,
  isOpaqueScrollbarRaster,
  supportsScrollbarReadback,
} from './webkit-scrollbar-raster.js'
import {
  finishFixedHookInsets,
  prepareRootLayout,
  type RootLayoutPlan,
} from './root-layout.js'
import { finishRetainedInsets } from './root-inset-cascade.js'
import {
  disposeMarginCascade,
  finishMarginCascade,
} from './root-margin-cascade.js'
import { elementProperty } from './style-parent.js'
import {
  disposeContentVisibility,
  finishContentVisibility,
} from './content-visibility.js'
import {
  canvasToBlob,
  checkCanvasDimensions,
  createImage,
  exceedsCanvasDimensions,
  getImageSize,
  getPixelRatio,
  nodeToDataURL,
  uuid,
} from './util.js'

function getContext(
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

export async function createCapture(
  node: CaptureNode,
  options: Options,
  task: CaptureTask,
  release: () => void = () => {},
): Promise<Capture> {
  let rootLayout: RootLayoutPlan | undefined
  let firefoxVideo: ReturnType<typeof observeFirefoxVideo>
  try {
    return await task.run(async () => {
      const source = node as HTMLElement
      const html =
        elementProperty(source, 'namespaceURI') ===
        'http://www.w3.org/1999/xhtml'
      const viewport = html
        ? prepareDocumentViewport(source, options)
        : undefined
      const dimensions = viewport
        ? {
            width: viewport.width,
            height: viewport.height,
            legacyVideoViewport: undefined,
          }
        : getImageSize(source, options)
      const { width, height } = dimensions
      const pixelRatio = options.pixelRatio ?? getPixelRatio()
      const nativeRatio = sourceWebKitRatio(node)
      const allowFractionalFixed =
        supportedSafari272() &&
        !navigator.platform.startsWith('Mac') &&
        nativeRatio === 3 &&
        pixelRatio === 3 &&
        (options.canvasWidth ?? width) === width &&
        (options.canvasHeight ?? height) === height &&
        (options.onClone != null || options.onCloneNode != null)
      const canvasWidth = options.canvasWidth ?? width
      const canvasHeight = options.canvasHeight ?? height
      if (
        [width, height, canvasWidth, canvasHeight].some(
          (value) => !Number.isFinite(value) || value < 0,
        ) ||
        !Number.isFinite(pixelRatio) ||
        pixelRatio <= 0
      ) {
        throw new Error(
          'Capture dimensions must be finite and non-negative; pixelRatio must be positive',
        )
      }

      task.stage('clone')
      const plugins = options.plugins || []
      // Clone callbacks can invalidate source geometry observations.
      // The raster paths draw the resources embedded in the snapshot.
      const hasCloneCallbacks =
        options.onClone ||
        options.onCloneNode ||
        plugins.some(({ transformClone }) => transformClone)
      const chromiumThumb =
        html &&
        !viewport &&
        pixelRatio === 1 &&
        canvasWidth === width &&
        canvasHeight === height &&
        width <= 2048 &&
        height <= 2048 &&
        options.width == null &&
        options.height == null &&
        !hasCloneCallbacks &&
        !options.filter &&
        !options.includeStyleProperties &&
        !options.stylePropertiesForNode &&
        !Object.keys(options.style || {}).length
          ? readChromiumThumb(source, width, height)
          : undefined
      task.svgShapeGrid =
        canvasWidth === width &&
        canvasHeight === height &&
        pixelRatio === nativeRatio &&
        !options.onClone &&
        !options.onCloneNode &&
        !options.plugins?.length &&
        !options.includeStyleProperties &&
        !Object.keys(options.style || {}).length
          ? sourceWebKitSVGShapeGrid(source, width, height, nativeRatio)
          : undefined
      const embeddedImagePhase =
        pixelRatio === nativeRatio &&
        canvasWidth === width &&
        canvasHeight === height &&
        !hasCloneCallbacks &&
        !Object.keys(options.style || {}).length
          ? sourceWebKitImagePhase(
              source,
              width,
              height,
              nativeRatio,
              !options.includeStyleProperties &&
                !options.stylePropertiesForNode,
            )
          : undefined
      selectVideoRaster(source, options, width, height, nativeRatio, pixelRatio)
      if (html && !viewport && canvasWidth === width && canvasHeight === height)
        firefoxVideo = observeFirefoxVideo(
          source,
          task,
          width,
          height,
          pixelRatio,
        )
      rootLayout = html
        ? prepareRootLayout(source, options, viewport, allowFractionalFixed)
        : undefined
      const root = (await cloneNode(
        source,
        options,
        true,
        false,
        undefined,
        rootLayout,
      ))!
      firefoxVideo?.rememberClone(root)
      // Retain the inert document across async resource work. WebKit can lose
      // a detached copy's document/base URL when only its nodes remain alive.
      const cloneDocument = readDOMProperty(root, 'ownerDocument')
      applyStyle(root, options)
      task.stage('transform')
      const context = Object.freeze({ root, signal: task.context.signal })
      if (options.onClone) await options.onClone(context)
      for (let i = 0; i < plugins.length; i += 1) {
        task.check()
        // eslint-disable-next-line no-await-in-loop
        await plugins[i].transformClone?.(context)
      }
      const fixedHooks = rootLayout?.fixedHooks
      if (fixedHooks) {
        finishFixedHookInsets(fixedHooks, source, root, options)
        task.recordFractionalFixed(fixedHooks.fractional)
      }
      task.stage('resources')
      await ensureSVGSymbols(node as HTMLElement, root, options)
      task.clearInheritedStyles()
      await embedWebFonts(root, options, node)
      task.cssAnimations.prepareSources(root, (copy) =>
        task.getCloneSource(copy),
      )
      task.clearCloneSources()
      task.check()
      await embedImages(root, options)
      const styles = task.getClonedStyles(root)
      const clonedStyles = await embedClonedStyles(
        styles.text,
        cloneDocument,
        options,
      )
      task.stage('serialize')
      finishMarginCascade(rootLayout?.cascade, root)
      finishContentVisibility(rootLayout?.visibility, root)
      finishRetainedInsets(rootLayout?.retainedInsets, root)
      const preserveInsetOrder = Boolean(
        hasCloneCallbacks || Object.keys(options.style || {}).length,
      )
      const firefoxVideoFrame = firefoxVideo?.finish(root)
      firefoxVideo = undefined
      const rasterRoot = wrapDocumentViewport(root, viewport)
      const svgTransform = task.getSVGTransform()
      const solidBands =
        rasterRoot === root &&
        !clonedStyles &&
        !svgTransform &&
        !preserveInsetOrder &&
        !options.includeStyleProperties &&
        !options.stylePropertiesForNode &&
        !chromiumThumb &&
        !styles.insetScrollbarShadow &&
        !firefoxVideoFrame
          ? solidBandRegions(
              root,
              width,
              height,
              Math.trunc(canvasHeight * pixelRatio),
            )
          : undefined
      const svg = await nodeToDataURL(
        rasterRoot,
        width,
        height,
        cloneDocument,
        clonedStyles,
        svgTransform,
        preserveInsetOrder,
      )
      task.check()
      // The snapshot already contains the resources used by every encoder.
      task.resources.clear()
      return fromSnapshot(
        {
          svg,
          solidBands,
          opaqueBackgroundPossible:
            !!svgTransform || mayHaveOpaqueBackground(rasterRoot),
          width,
          height,
          canvasWidth,
          canvasHeight,
          pixelRatio,
          nativeRatio,
          embeddedImagePhase,
          svgShapeReadback: task.svgShapePaint ? task.svgShapeGrid : undefined,
          fractionalFixed: task.fractionalFixed,
          legacyVideoViewport: preserveInsetOrder
            ? undefined
            : dimensions.legacyVideoViewport,
          insetScrollbarShadow: styles.insetScrollbarShadow,
          videoRaster: takeVideoRaster(options),
          firefoxVideoFrame,
          chromiumThumb:
            chromiumThumb &&
            JSON.stringify(chromiumThumb) ===
              JSON.stringify(readChromiumThumb(source, width, height))
              ? chromiumThumb
              : undefined,
        },
        options,
        task,
        release,
      )
    })
  } catch (error) {
    task.dispose()
    release()
    throw error
  } finally {
    firefoxVideo?.stop()
    takeVideoRaster(options)
    disposeMarginCascade(rootLayout?.cascade)
    disposeContentVisibility(rootLayout?.visibility)
  }
}

interface Snapshot {
  readonly svg: string
  readonly solidBands?: readonly SolidBand[]
  readonly opaqueBackgroundPossible: boolean
  readonly width: number
  readonly height: number
  readonly canvasWidth: number
  readonly canvasHeight: number
  readonly pixelRatio: number
  readonly nativeRatio: number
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

function fromSnapshot(
  snapshot: Snapshot,
  options: Options,
  task: CaptureTask,
  release: () => void,
): Capture {
  // Copy the render settings so clearing svg can release the serialized image.
  const {
    width,
    height,
    opaqueBackgroundPossible,
    canvasWidth,
    canvasHeight,
    pixelRatio,
    nativeRatio,
    embeddedImagePhase,
    svgShapeReadback,
    legacyVideoViewport,
    insetScrollbarShadow,
    chromiumThumb,
    fractionalFixed,
  } = snapshot
  let svg: string | null = snapshot.svg
  let solidBands = snapshot.solidBands
  const regionRequiresFullRaster = !solidBands
  let videoRaster = snapshot.videoRaster
  let firefoxVideoFrame = snapshot.firefoxVideoFrame
  // The snapshot retains serialized content, never the live source tree.
  let raster:
    | Promise<{
        canvas: HTMLCanvasElement
        requestedWidth: number
        requestedHeight: number
      }>
    | undefined
  let disposed = false

  const render = () => {
    task.check()
    if (!raster) {
      const serialized = svg!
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
        let videoViewport: Snapshot['legacyVideoViewport']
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
        const attempts = options.stabilizationAttempts ?? 1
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

  const outputRaster = async <T>(
    encode: (canvas: HTMLCanvasElement) => T | Promise<T>,
  ) => {
    const { canvas, requestedWidth, requestedHeight } = await render()
    task.check()
    const output = await encode(canvas)
    if (output != null && output !== 'data:,') {
      task.output({
        kind: 'raster',
        width: readDOMProperty(canvas, 'width'),
        height: readDOMProperty(canvas, 'height'),
        requestedWidth,
        requestedHeight,
      })
    }
    return output
  }

  const renderRegion = async (region: CaptureRegion) => {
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

    const { canvas: full } = await render()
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

  const capture: Capture = {
    width,
    height,
    get diagnostics() {
      return Object.freeze([...task.diagnostics])
    },
    regionRequiresFullRaster,
    toSvg: () =>
      task.run(async () => {
        task.output({ kind: 'svg', width, height })
        return svg!
      }),
    toCanvas: (output) =>
      task.run(async () => {
        if (output != null && typeof output !== 'object')
          throw new TypeError('Canvas options must be an object')
        if (output?.region != null && typeof output.region !== 'object')
          throw new RangeError('Canvas region must be inside the capture')
        const region = output?.region
        if (region) {
          const { x, y, width, height } = region
          const input = { x, y, width, height }
          const canvas = await renderRegion(input)
          task.output({
            kind: 'region',
            width: readDOMProperty(canvas, 'width'),
            height: readDOMProperty(canvas, 'height'),
            region: Object.freeze(input),
            requiresFullRaster: regionRequiresFullRaster,
          })
          return canvas
        }
        return outputRaster((source) => {
          const canvas = readDocumentMethod(
            readDOMProperty(source, 'ownerDocument'),
            'createElement',
          )('canvas')
          writeDOMProperty(canvas, 'width', readDOMProperty(source, 'width'))
          writeDOMProperty(canvas, 'height', readDOMProperty(source, 'height'))
          writeDOMProperty(
            readDOMProperty(canvas, 'style'),
            'cssText',
            readDOMProperty(readDOMProperty(source, 'style'), 'cssText'),
          )
          getContext(canvas).drawImage(source, 0, 0)
          return canvas
        })
      }),
    toPng: () =>
      task.run(() =>
        outputRaster((canvas) =>
          readDOMMethod(canvas, 'toDataURL')('image/png'),
        ),
      ),
    toJpeg: (encoding = {}) =>
      task.run(() =>
        outputRaster((canvas) =>
          readDOMMethod(canvas, 'toDataURL')(
            'image/jpeg',
            encoding.quality ?? options.quality ?? 1,
          ),
        ),
      ),
    toBlob: (encoding: EncodingOptions = {}) =>
      task.run(() =>
        outputRaster((canvas) =>
          canvasToBlob(canvas, {
            type: encoding.type ?? options.type,
            quality: encoding.quality ?? options.quality,
          }),
        ),
      ),
    toImageData: () =>
      task.run(() =>
        outputRaster((canvas) =>
          getContext(canvas).getImageData(
            0,
            0,
            readDOMProperty(canvas, 'width'),
            readDOMProperty(canvas, 'height'),
          ),
        ),
      ),
    toPixelData: async () => (await capture.toImageData()).data,
    dispose: () => {
      if (disposed) return
      disposed = true
      svg = null
      solidBands = undefined
      videoRaster = undefined
      firefoxVideoFrame = undefined
      raster = undefined
      task.dispose()
      release()
    },
  }
  return Object.freeze(capture)
}
