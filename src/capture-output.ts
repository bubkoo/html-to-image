import { readDOMMethod, readDOMProperty, writeDOMProperty } from './dom.js'
import { readDocumentMethod } from './document.js'
import type { Capture, EncodingOptions, Options } from './types.js'
import type { CaptureTask } from './task.js'
import {
  createCaptureRaster,
  getContext,
  type CaptureSnapshot,
} from './capture-raster.js'
import { canvasToBlob } from './util.js'
import { blobToDataURL } from './resource-loader.js'
import { setJpegDpi } from './jpeg-dpi.js'

export function createCaptureOutput(
  snapshot: CaptureSnapshot,
  options: Options,
  task: CaptureTask,
  release: () => void,
): Capture {
  const { width, height } = snapshot
  let svg: string | null = snapshot.svg
  const raster = createCaptureRaster(snapshot, options, task)

  const outputRaster = async <T>(
    encode: (canvas: HTMLCanvasElement) => T | Promise<T>,
  ) => {
    const { canvas, requestedWidth, requestedHeight } = await raster.render(
      svg!,
    )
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

  const capture: Omit<Capture, 'diagnostics' | 'toPixelData'> = {
    width,
    height,
    regionRequiresFullRaster: raster.regionRequiresFullRaster,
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
          const canvas = await raster.renderRegion(svg!, input)
          task.output({
            kind: 'region',
            width: readDOMProperty(canvas, 'width'),
            height: readDOMProperty(canvas, 'height'),
            region: Object.freeze(input),
            requiresFullRaster: raster.regionRequiresFullRaster,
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
        outputRaster(async (canvas) => {
          const quality = encoding.quality ?? options.quality ?? 1
          const dpi = encoding.jpegDpi ?? options.jpegDpi
          if (dpi == null)
            return readDOMMethod(canvas, 'toDataURL')('image/jpeg', quality)

          const jpeg = await canvasToBlob(canvas, { type: 'image/jpeg', quality })
          const output = await setJpegDpi(jpeg, dpi)
          return output ? blobToDataURL(output) : 'data:,'
        }),
      ),
    toBlob: (encoding: EncodingOptions = {}) =>
      task.run(() =>
        outputRaster((canvas) => {
          const result = canvasToBlob(canvas, {
            type: encoding.type ?? options.type,
            quality: encoding.quality ?? options.quality,
          })
          const dpi = encoding.jpegDpi ?? options.jpegDpi
          if (dpi == null) return result
          return result.then((blob) => setJpegDpi(blob, dpi))
        }),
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
    dispose: () => {
      svg = null
      raster.dispose()
      task.dispose()
      release()
    },
  }
  // Inlining joins the public methods to the task's closure in the UMD build.
  return /* @__NOINLINE__ */ detachOnDispose(capture, task.diagnostics)
}

function disposed(): Promise<never> {
  return Promise.reject(new Error('Capture has been disposed'))
}

// Keeping the public handle or a destructured method must not retain the
// task, the renderer's release callback or the caller's per-capture options.
// Keep pending operations intact so disposal can still abort them.
function detachOnDispose(
  output: Omit<Capture, 'diagnostics' | 'toPixelData'>,
  diagnostics: Capture['diagnostics'],
): Capture {
  let active: typeof output | undefined = output
  const capture: Capture = {
    width: output.width,
    height: output.height,
    get diagnostics() {
      return Object.freeze([...diagnostics])
    },
    regionRequiresFullRaster: output.regionRequiresFullRaster,
    toSvg: () => active?.toSvg() ?? disposed(),
    toCanvas: (options) => active?.toCanvas(options) ?? disposed(),
    toPng: () => active?.toPng() ?? disposed(),
    toJpeg: (encoding = {}) => active?.toJpeg(encoding) ?? disposed(),
    toBlob: (encoding = {}) => active?.toBlob(encoding) ?? disposed(),
    toImageData: () => active?.toImageData() ?? disposed(),
    toPixelData: async () => (await capture.toImageData()).data,
    dispose: () => {
      const current = active
      active = undefined
      current?.dispose()
    },
  }
  return Object.freeze(capture)
}
