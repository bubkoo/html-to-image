import {
  forceFontLayout,
  queryElements,
  readDOMMethod,
  readDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readDocumentProperty } from './document.js'
import type { Capture, CaptureNode, Options } from './types.js'
import { cloneNode, ensureSVGSymbols } from './clone-node.js'
import { sharePseudoStyles } from './clone-pseudos.js'
import { applyStyle } from './apply-style.js'
import {
  prepareDocumentViewport,
  wrapDocumentViewport,
} from './document-viewport.js'
import { paintBodyCanvasBackground } from './body-canvas-background.js'
import { embedWebFonts } from './embed-webfonts.js'
import {
  embedImages,
  embedClonedStyles,
  rememberAddedImages,
} from './embed-images.js'
import type { CaptureTask } from './task.js'
import { createCaptureOutput } from './capture-output.js'
import {
  getStabilizationAttempts,
  type CaptureSnapshot,
} from './capture-raster.js'
import {
  mayHaveDownscaledBackground,
  mayHaveOpaqueBackground,
} from './opaque-snapshot.js'
import { solidBandRegions } from './solid-band-region.js'
import { readChromiumThumb } from './chromium-scrollbar-thumb.js'
import { observeFirefoxVideo } from './firefox-video-raster.js'
import { selectVideoRaster, takeVideoRaster } from './webkit-video-raster.js'
import {
  sourceWebKitImagePhase,
  sourceWebKitSVGShapeGrid,
  sourceWebKitRatio,
  supportsBodyPlate,
  supportedSafari272,
} from './webkit-fractional-grid.js'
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
  exceedsCanvasDimensions,
  getImageSize,
  getPixelRatio,
  nodeToDataURL,
} from './util.js'

// Fractional background tiles snap both edges to device pixels. Check the
// origin before cloning, since resource loads and callbacks can move the page.
function alignedBitmapOrigin(source: Element, width: number, height: number) {
  try {
    if (
      elementProperty(source, 'localName') !== 'div' ||
      elementProperty(source, 'childElementCount') > 1
    )
      return false
    const child = elementProperty(source, 'firstElementChild')
    if (child && elementProperty(child, 'localName') !== 'div') return false
    const bounds = readDOMProperty(Element.prototype, 'getBoundingClientRect')
    const root = Reflect.apply(bounds, source, []) as DOMRect
    if (
      root.width !== width ||
      root.height !== height ||
      !Number.isInteger(root.left * 2) ||
      !Number.isInteger(root.top * 2)
    )
      return false
    if (!child) return true
    // A sibling outside the capture can displace a clearing child.
    const layer = Reflect.apply(bounds, child, []) as DOMRect
    return (
      layer.left === root.left &&
      layer.top === root.top &&
      layer.width === width &&
      layer.height === height
    )
  } catch {
    return false
  }
}

async function waitForFontLayout(
  ready: Promise<FontFaceSet>,
  signal: AbortSignal,
) {
  if (signal.aborted) throw signal.reason
  let abort!: () => void
  const aborted = new Promise<never>((_resolve, reject) => {
    abort = () => reject(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
  })
  try {
    await Promise.race([ready, aborted])
  } finally {
    signal.removeEventListener('abort', abort)
  }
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
      if (options.waitForFonts) {
        const owner = readDOMProperty(source, 'ownerDocument')
        const fonts = readDocumentProperty(owner, 'fonts')
        if (fonts) {
          // Layout discovers fonts used by elements added in this task.
          forceFontLayout(source)
          await waitForFontLayout(
            readDOMProperty(fonts, 'ready'),
            task.context.signal,
          )
          task.check()
        }
      }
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
      const captureBody =
        html &&
        !hasCloneCallbacks &&
        readDOMProperty(source, 'localName') === 'body'
      // Resource callbacks can detach the frame or move the source body.
      // Keep the source display evidence as a primitive before cloning.
      const allowBodyPlate =
        captureBody &&
        pixelRatio === 2 &&
        !options.onImageErrorHandler &&
        !options.fontEmbedCSS &&
        options.stabilizationAttempts == null &&
        supportsBodyPlate(node)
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
      const svgShapeGrid =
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
      task.svgShapeGrid =
        svgShapeGrid?.svgShapeTransform &&
        (options.filter || options.stylePropertiesForNode)
          ? undefined
          : svgShapeGrid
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
      if (captureBody && rootLayout) rootLayout.bodyCanvas = { width, height }
      let sampling: CaptureSnapshot['bitmapSampling']
      if (
        nativeRatio === 2 &&
        pixelRatio === 1 &&
        options.stabilizationAttempts == null &&
        !hasCloneCallbacks &&
        !options.includeStyleProperties &&
        !options.stylePropertiesForNode &&
        !options.backgroundColor &&
        width === canvasWidth &&
        height === canvasHeight
      ) {
        task.naturalSecondLayers = new WeakSet()
        sampling = alignedBitmapOrigin(source, width, height)
          ? 'aligned'
          : 'unaligned'
      }
      const root = (await cloneNode(
        source,
        options,
        true,
        false,
        undefined,
        rootLayout,
      ))!
      const bodyBackground = rootLayout?.bodyCanvas?.background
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
      if (hasCloneCallbacks) rememberAddedImages(root, task)
      const fixedHooks = rootLayout?.fixedHooks
      if (fixedHooks) {
        finishFixedHookInsets(fixedHooks, source, root, options)
        task.recordFractionalFixed(fixedHooks.fractional)
      }
      task.stage('resources')
      await ensureSVGSymbols(node as HTMLElement, root, options)
      // SVG tref can render even a hidden ancestor's text. Check the assembled
      // tree, including slotted content, before changing any style text.
      if (
        task.disabledStyles.length &&
        queryElements(root, 'tref').length === 0
      ) {
        // Keep attributes and :empty selector matches intact.
        task.disabledStyles.forEach((style) =>
          writeDOMProperty(style, 'textContent', '/* disabled */'),
        )
      }
      task.clearInheritedStyles()
      const bodyHasStylesheet =
        bodyBackground &&
        readDOMMethod(root, 'querySelector')('style, link[rel~=stylesheet]')
      await embedWebFonts(root, options, node)
      // A second sheet can observe a new inline priority via [style], even
      // when it comes after the shadow host or was embedded with the fonts.
      if (
        task.slotPriorities &&
        queryElements(root, 'style, link[rel~=stylesheet]').length === 1
      ) {
        task.slotPriorities.forEach(([style, name]) =>
          style.setProperty(name, style.getPropertyValue(name), 'important'),
        )
      }
      task.cssAnimations.prepareSources(root, (copy) =>
        task.getCloneSource(copy),
      )
      task.clearCloneSources()
      // Native video and scrollbar readbacks still observe the live view.
      // Other captures can yield after the source lookups are complete.
      const canYieldResources = !firefoxVideo && !chromiumThumb
      const yieldBeforeImages = canYieldResources && task.maybeYieldClone()
      if (yieldBeforeImages) await yieldBeforeImages
      task.check()
      await embedImages(root, options)
      const styles = task.getClonedStyles(root)
      const clonedStyles = await embedClonedStyles(
        styles.text,
        cloneDocument,
        options,
      )
      const yieldBeforeSerialize = canYieldResources && task.maybeYieldClone()
      if (yieldBeforeSerialize) await yieldBeforeSerialize
      task.stage('serialize')
      finishMarginCascade(rootLayout?.cascade, root)
      finishContentVisibility(rootLayout?.visibility, root)
      finishRetainedInsets(rootLayout?.retainedInsets, root)
      const preserveInsetOrder = Boolean(
        hasCloneCallbacks || Object.keys(options.style || {}).length,
      )
      const firefoxVideoFrame = firefoxVideo?.finish(root)
      firefoxVideo = undefined
      const videoRaster = takeVideoRaster(options)
      const rasterRoot = wrapDocumentViewport(root, viewport)
      const taskSVGTransform = task.getSVGTransform()
      const svgShapeReadback = task.svgShapePaint
        ? task.svgShapeGrid
        : undefined
      // Clone callbacks see inline styles, and private raster paths depend
      // on the structure and inline declarations of the serialized tree.
      const canRearrangeSnapshot =
        !hasCloneCallbacks &&
        !taskSVGTransform &&
        !svgShapeReadback &&
        !embeddedImagePhase &&
        !videoRaster &&
        !firefoxVideoFrame &&
        !chromiumThumb &&
        !styles.insetScrollbarShadow &&
        !task.fractionalFixed.size
      let bodyPlate = false
      const svgTransform =
        canRearrangeSnapshot &&
        bodyBackground &&
        !bodyHasStylesheet &&
        !clonedStyles
          ? (svg: SVGElement) => {
              const painted = paintBodyCanvasBackground(
                svg,
                root,
                bodyBackground,
                width === canvasWidth &&
                  height === canvasHeight &&
                  [width, height, pixelRatio].every(Number.isInteger) &&
                  !exceedsCanvasDimensions(
                    width * pixelRatio,
                    height * pixelRatio,
                  ),
              )
              bodyPlate = allowBodyPlate && !!painted
              return svg
            }
          : taskSVGTransform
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
      const stabilizationAttempts = getStabilizationAttempts(
        rasterRoot,
        options.stabilizationAttempts,
      )
      // The private density and inset-shadow proofs use individual scroll rules.
      const completeStyles =
        canRearrangeSnapshot &&
        !clonedStyles &&
        !options.includeStyleProperties &&
        !options.stylePropertiesForNode
      // Image error recovery can also edit classes on the detached copy.
      if (completeStyles)
        sharePseudoStyles(rasterRoot, !options.onImageErrorHandler)
      const svg = await nodeToDataURL(
        rasterRoot,
        width,
        height,
        cloneDocument,
        clonedStyles,
        svgTransform,
        preserveInsetOrder,
        canRearrangeSnapshot,
      )
      task.check()
      const bitmapChild = task.naturalSecondLayers
        ? readDOMProperty(rasterRoot, 'firstElementChild')
        : null
      const snapshot: CaptureSnapshot = {
        svg,
        bodyPlate,
        solidBands,
        opaqueBackgroundPossible:
          !!svgTransform || mayHaveOpaqueBackground(rasterRoot),
        width,
        height,
        canvasWidth,
        canvasHeight,
        pixelRatio,
        nativeRatio,
        stabilizationAttempts,
        bitmapSampling:
          stabilizationAttempts === 2 &&
          sampling &&
          mayHaveDownscaledBackground(bitmapChild ?? rasterRoot)
            ? sampling
            : undefined,
        naturalSecondLayer:
          !!bitmapChild && task.naturalSecondLayers?.has(bitmapChild),
        // Only the desktop Safari bitmap policy can select multiple default
        // draws with a known WebKit device ratio. Explicit attempts always win.
        isolatedBitmapCandidate:
          stabilizationAttempts > 1 &&
          options.stabilizationAttempts == null &&
          (nativeRatio === 1 || nativeRatio === 2) &&
          pixelRatio === 1 &&
          width === canvasWidth &&
          height === canvasHeight &&
          rasterRoot === root &&
          completeStyles &&
          !svgTransform &&
          !preserveInsetOrder &&
          !options.backgroundColor,
        embeddedImagePhase,
        svgShapeReadback,
        fractionalFixed: task.fractionalFixed.size
          ? new Map(task.fractionalFixed)
          : undefined,
        legacyVideoViewport: preserveInsetOrder
          ? undefined
          : dimensions.legacyVideoViewport,
        insetScrollbarShadow: styles.insetScrollbarShadow,
        videoRaster,
        firefoxVideoFrame,
        chromiumThumb:
          chromiumThumb &&
          JSON.stringify(chromiumThumb) ===
            JSON.stringify(readChromiumThumb(source, width, height))
            ? chromiumThumb
            : undefined,
      }
      task.clearSnapshotResources()
      return createCaptureOutput(snapshot, options, task, release)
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
