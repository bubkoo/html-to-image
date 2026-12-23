import { expect, test, vi } from 'vitest'
import { createRenderer } from '../../src'
import { yieldAfterRasterPaint } from '../../src/raster-stabilization'
import { CaptureTask } from '../../src/task'

test.each([
  { version: 117, svgBackground: true, attempts: undefined, draws: 2 },
  { version: 117, svgBackground: true, attempts: 1, draws: 1 },
  { version: 117, svgBackground: false, attempts: undefined, draws: 1 },
  { version: 157, svgBackground: true, attempts: undefined, draws: 1 },
])(
  'draws $draws times on Firefox $version with SVG background $svgBackground and explicit attempts $attempts',
  async ({ version, svgBackground, attempts, draws }) => {
    const root = document.createElement('div')
    const child = document.createElement('div')
    root.style.cssText = 'width:16px;height:16px'
    child.style.cssText = 'width:16px;height:16px;background-color:red'
    if (svgBackground) {
      const image =
        '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16">' +
        '<rect width="16" height="16" fill="red"/></svg>'
      child.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(image)}")`
    }
    root.append(child)
    document.body.append(root)
    const agent = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue(`Mozilla/5.0 Gecko/20100101 Firefox/${version}.0`)
    const draw = vi.spyOn(CanvasRenderingContext2D.prototype, 'drawImage')
    const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
    const snapshotDraws = () =>
      draw.mock.calls.filter(
        ([source]) =>
          source instanceof HTMLImageElement &&
          source.src.startsWith('data:image/svg+xml;charset=utf-8,'),
      ).length
    try {
      const capture = await renderer.capture(root, {
        stabilizationAttempts: attempts,
      })
      try {
        const svg = await capture.toSvg()
        expect(snapshotDraws()).toBe(0)
        const pixels = await capture.toImageData()
        expect(Array.from(pixels.data.slice(0, 4))).toEqual([255, 0, 0, 255])
        expect(snapshotDraws()).toBe(draws)
        await capture.toPng()
        expect(snapshotDraws()).toBe(draws)
        expect(await capture.toSvg()).toBe(svg)
      } finally {
        capture.dispose()
      }
    } finally {
      renderer.dispose()
      draw.mockRestore()
      agent.mockRestore()
      root.remove()
    }
  },
)

test.each([
  {
    type: 'image/png',
    height: 201,
    background: true,
    attempts: undefined,
    draws: 0,
  },
  {
    type: 'image/jpeg',
    height: 201,
    background: true,
    attempts: undefined,
    draws: 0,
  },
  {
    type: 'image/png',
    height: 200,
    background: true,
    attempts: undefined,
    draws: 1,
  },
  {
    type: 'image/png',
    height: 201,
    background: false,
    attempts: undefined,
    draws: 1,
  },
  { type: 'image/png', height: 201, background: true, attempts: 1, draws: 1 },
  {
    type: 'image/png',
    height: 201,
    background: true,
    attempts: undefined,
    draws: 3,
    scaled: true,
  },
  {
    type: 'image/jpeg',
    height: 201,
    background: true,
    attempts: undefined,
    draws: 2,
    scaled: true,
  },
  {
    type: 'image/png',
    height: 201,
    background: true,
    attempts: undefined,
    draws: 3,
    transparent: true,
  },
])(
  'draws $draws times on desktop Safari for a 640×$height $type with background=$background, attempts=$attempts, scaled=$scaled, transparent=$transparent',
  async ({
    type,
    height,
    background,
    attempts,
    draws,
    scaled,
    transparent,
  }) => {
    const bitmap = document.createElement('canvas')
    bitmap.width = 640
    bitmap.height = height
    const context = bitmap.getContext('2d')!
    context.fillStyle = '#c83214'
    context.fillRect(0, 0, bitmap.width, bitmap.height)
    if (transparent) context.clearRect(0, 0, 16, 16)
    const url = bitmap.toDataURL(type)
    expect(url.startsWith('data:' + type + ';base64,')).toBe(true)

    const root = document.createElement('div')
    root.style.cssText = 'width:16px;height:16px;background-color:black'
    if (background) {
      const child = document.createElement('div')
      child.style.cssText = 'width:16px;height:16px'
      child.style.backgroundImage = `url("${url}")`
      if (scaled) child.style.backgroundSize = 'cover'
      root.append(child)
    } else {
      const image = new Image(16, 16)
      image.src = url
      image.style.display = 'block'
      root.append(image)
      await image.decode()
    }
    document.body.append(root)
    const userAgent = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue(
        'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/27.2 Safari/605.1.15',
      )
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel')
    const vendor = vi
      .spyOn(navigator, 'vendor', 'get')
      .mockReturnValue('Apple Computer, Inc.')
    const draw = vi.spyOn(CanvasRenderingContext2D.prototype, 'drawImage')
    const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
    try {
      const capture = await renderer.capture(root, {
        stabilizationAttempts: attempts,
      })
      try {
        const svg = await capture.toSvg()
        const snapshotDraws = () =>
          draw.mock.calls.filter(
            ([source]) =>
              source instanceof HTMLImageElement &&
              source.src.startsWith('data:image/svg+xml;charset=utf-8,'),
          )
        expect(snapshotDraws()).toHaveLength(0)
        const pixels = await capture.toImageData()
        expect(snapshotDraws()).toHaveLength(draws)
        if (draws === 0) {
          expect(
            draw.mock.calls.filter(
              ([source]) =>
                source instanceof HTMLImageElement && source.src === url,
            ),
          ).toHaveLength(1)
        }
        if (draws === 0) {
          expect(pixels.data[0]).toBeGreaterThan(175)
          expect(pixels.data[1]).toBeLessThan(75)
          expect(pixels.data[2]).toBeLessThan(50)
          expect(pixels.data[3]).toBe(255)
        }
        if (transparent)
          expect(Array.from(pixels.data.slice(0, 4))).toEqual([0, 0, 0, 255])
        await capture.toPng()
        expect(snapshotDraws()).toHaveLength(draws)
        expect(await capture.toSvg()).toBe(svg)
      } finally {
        capture.dispose()
      }
    } finally {
      renderer.dispose()
      draw.mockRestore()
      vendor.mockRestore()
      platform.mockRestore()
      userAgent.mockRestore()
      root.remove()
    }
  },
)

test('post-paint yield preserves the exact cancellation reason', async () => {
  const task = new CaptureTask({})
  const reason = new Error('cancel raster decoder wait')
  const wait = yieldAfterRasterPaint(task)
  task.controller.abort(reason)
  try {
    await expect(wait).rejects.toBe(reason)
  } finally {
    task.dispose()
  }
})
