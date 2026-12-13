import { expect, test, vi } from 'vitest'
import { server } from 'vitest/browser'
import {
  isOpaqueScrollbarRaster,
  readScrollbarPixels,
  supportsScrollbarReadback,
} from '../../src/webkit-scrollbar-raster'

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="10" viewBox="0 0 14 10">
  <rect width="7" height="10" fill="red"/>
  <rect x="7" width="7" height="10" fill="blue"/>
</svg>`
const dataUrl = (markup: string) =>
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup)
const source = dataUrl(svg)
const nonAppleWebKit =
  server.browser === 'webkit' &&
  !/^(Mac|iPhone|iPad|iPod)/.test(navigator.platform)

async function svgImage() {
  const image = new Image()
  image.src = source
  await image.decode()
  expect([image.naturalWidth, image.naturalHeight]).toEqual([14, 10])
  return image
}

// WebKitGTK exposes VideoFrame but its SVG decoder can swap red and blue.
// Capture never uses that decoder on non-Apple WebKit.
test.skipIf(!nonAppleWebKit)(
  'non-Apple WebKit keeps the ordinary scrollbar raster',
  () => {
    expect(supportsScrollbarReadback()).toBe(false)
  },
)

test.skipIf(typeof VideoFrame !== 'function' || nonAppleWebKit).each([1, 2])(
  'opaque SVG readback preserves paint and closes the frame at %sx',
  async (scale) => {
    const image = await svgImage()
    const close = vi.spyOn(VideoFrame.prototype, 'close')
    try {
      const width = 14 * scale
      const height = 10 * scale
      const pixels = await readScrollbarPixels(image, source, width, height, {})
      expect([pixels?.width, pixels?.height]).toEqual([width, height])
      const expected = new Uint8ClampedArray(width * height * 4)
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          expected.set(
            x < 7 * scale ? [255, 0, 0, 255] : [0, 0, 255, 255],
            (y * width + x) * 4,
          )
        }
      }
      expect(pixels?.data).toEqual(expected)
      expect(close).toHaveBeenCalledTimes(1)
      expect(image.src).toBe(source)
    } finally {
      close.mockRestore()
    }
  },
)

test.skipIf(typeof VideoFrame !== 'function')(
  'a rejected copy falls back and closes the decoded frame',
  async () => {
    const image = await svgImage()
    const copyTo = vi
      .spyOn(VideoFrame.prototype, 'copyTo')
      .mockRejectedValueOnce(
        new DOMException('Copy refused', 'NotSupportedError'),
      )
    const close = vi.spyOn(VideoFrame.prototype, 'close')
    try {
      await expect(
        readScrollbarPixels(image, source, 14, 10, {}),
      ).resolves.toBeUndefined()
      expect(copyTo).toHaveBeenCalledTimes(1)
      expect(close).toHaveBeenCalledTimes(1)
    } finally {
      copyTo.mockRestore()
      close.mockRestore()
    }
  },
)

test.skipIf(typeof VideoFrame !== 'function')(
  'a non-SVG resize source leaves the original decoded image available',
  async () => {
    const image = await svgImage()
    await expect(
      readScrollbarPixels(image, dataUrl('<not-svg/>'), 28, 20, {}),
    ).resolves.toBeUndefined()
    expect([image.src, image.naturalWidth, image.naturalHeight]).toEqual([
      source,
      14,
      10,
    ])
  },
)

test('readback requires every pixel to be fully opaque', () => {
  const canvas = document.createElement('canvas')
  canvas.width = 8
  canvas.height = 8
  const context = canvas.getContext('2d')!
  context.fillStyle = 'white'
  context.fillRect(0, 0, 8, 8)
  expect(isOpaqueScrollbarRaster(context)).toBe(true)

  context.clearRect(7, 7, 1, 1)
  context.fillStyle = 'rgb(0 0 255 / 50%)'
  context.fillRect(7, 7, 1, 1)
  expect(isOpaqueScrollbarRaster(context)).toBe(false)
})

test('unreadable alpha leaves the ordinary raster in use', () => {
  const context = document.createElement('canvas').getContext('2d')!
  const getImageData = vi
    .spyOn(context, 'getImageData')
    .mockImplementationOnce(() => {
      throw new DOMException('Origin is not clean', 'SecurityError')
    })
  try {
    expect(isOpaqueScrollbarRaster(context)).toBe(false)
  } finally {
    getImageData.mockRestore()
  }
})
