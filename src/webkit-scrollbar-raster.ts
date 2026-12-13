import type { Options } from './types.js'
import { createImage, svgToDataURL } from './util.js'
import { supportedSafari272 } from './webkit-fractional-grid.js'

export function supportsScrollbarReadback() {
  // The Apple WebKit image decoder uses a different paint path from WebKitGTK.
  return (
    supportedSafari272() &&
    /^(Mac|iPhone|iPad|iPod)/.test(navigator.platform) &&
    typeof VideoFrame === 'function'
  )
}

async function decodeAtSize(
  image: HTMLImageElement,
  source: string,
  width: number,
  height: number,
  options: Options,
) {
  if (image.naturalWidth === width && image.naturalHeight === height)
    return image
  const xml = decodeURIComponent(source.slice(source.indexOf(',') + 1))
  const svg = new DOMParser().parseFromString(xml, 'image/svg+xml')
    .documentElement as unknown as SVGElement
  if (svg.namespaceURI !== 'http://www.w3.org/2000/svg') return undefined
  // Keep the viewBox and scrollbar layout while decoding at output scale.
  svg.setAttribute('width', String(width))
  svg.setAttribute('height', String(height))
  return createImage(await svgToDataURL(svg), options)
}

export async function readScrollbarPixels(
  image: HTMLImageElement,
  source: string,
  width: number,
  height: number,
  options: Options,
) {
  if (typeof VideoFrame !== 'function') return undefined
  let frame: VideoFrame | undefined
  try {
    const resized = await decodeAtSize(image, source, width, height, options)
    if (!resized) return undefined

    // WebKit's 2D SVG draw changes inset scrollbar shadow paint. WebCodecs
    // preserves the native image's RGB on a fully opaque raster.
    frame = new VideoFrame(resized, { timestamp: 0, alpha: 'keep' })
    if (frame.codedWidth !== width || frame.codedHeight !== height)
      return undefined

    const pixels = new Uint8ClampedArray(width * height * 4)
    await frame.copyTo(pixels, {
      format: 'RGBA',
      layout: [{ offset: 0, stride: width * 4 }],
    })
    return new ImageData(pixels, width, height)
  } catch {
    // WebCodecs may be unavailable for this image or execution context.
    return undefined
  } finally {
    frame?.close()
  }
}

export function isOpaqueScrollbarRaster(context: CanvasRenderingContext2D) {
  try {
    const { width, height } = context.canvas
    const pixels = context.getImageData(0, 0, width, height).data
    // VideoFrame can flatten SVG transparency even when alpha is requested.
    // Keep the ordinary 2D raster if it contains any partially painted pixel.
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] !== 255) return false
    }
    return true
  } catch {
    return false
  }
}
