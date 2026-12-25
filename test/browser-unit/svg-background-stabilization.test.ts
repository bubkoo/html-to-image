import { expect, test, vi } from 'vitest'
import { createRenderer } from '../../src'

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

// Exercise the desktop policy in each engine. The browser tests also run the
// built packages against native WebKit screenshots without image preloading.
function bitmapFixture(type: string, height: number, transparent = false) {
  const bitmap = document.createElement('canvas')
  bitmap.width = 640
  bitmap.height = height
  const context = bitmap.getContext('2d')!
  context.fillStyle = '#c83214'
  context.fillRect(0, 0, bitmap.width, bitmap.height)
  if (transparent) context.clearRect(15, 15, 1, 1)
  const url = bitmap.toDataURL(type)
  expect(url.startsWith('data:' + type + ';base64,')).toBe(true)
  const root = document.createElement('div')
  root.style.cssText = 'width:16px;height:16px;background-color:black'
  const child = document.createElement('div')
  child.style.cssText = 'width:16px;height:16px'
  child.style.backgroundImage = `url("${url}")`
  root.append(child)
  document.body.append(root)
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/27.2 Safari/605.1.15',
  )
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
  vi.spyOn(navigator, 'vendor', 'get').mockReturnValue('Apple Computer, Inc.')
  const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
  return { root, child, url, renderer }
}

test.each([
  { mode: 'PNG', draws: 0, direct: 1 },
  { mode: 'JPEG', draws: 0, direct: 1 },
  { mode: 'root background', draws: 0, direct: 1 },
  { mode: 'at threshold', draws: 1, direct: 0 },
  { mode: 'img', draws: 1, direct: 0 },
  { mode: 'explicit one', draws: 1, direct: 0 },
  { mode: 'explicit two', draws: 2, direct: 0 },
  { mode: 'explicit three', draws: 3, direct: 0 },
  { mode: 'scaled PNG', draws: 3, direct: 0 },
  { mode: 'scaled JPEG', draws: 2, direct: 0 },
  { mode: 'DPR2', draws: 3, direct: 0 },
  { mode: 'canvas resize', draws: 3, direct: 0 },
  { mode: 'background fill', draws: 3, direct: 0 },
  { mode: 'transparent corner', draws: 3, direct: 1 },
  { mode: 'readback failure', draws: 3, direct: 1 },
  { mode: 'draw failure', draws: 3, direct: 1 },
  ...[
    'padding-inline-start',
    'padding-block-start',
    'border-inline-start',
    'border-block-start',
  ].map((mode) => ({ mode, draws: 3, direct: 0 })),
])(
  'uses $draws frozen SVG draws for $mode on desktop Safari',
  async ({ mode, draws, direct }) => {
    const type = mode.includes('JPEG') ? 'image/jpeg' : 'image/png'
    const { root, child, url, renderer } = bitmapFixture(
      type,
      mode === 'at threshold' ? 200 : 201,
      mode === 'transparent corner',
    )
    const logical = /^(padding|border)-/.test(mode)
    try {
      if (mode === 'img') {
        const image = new Image(16, 16)
        image.src = url
        image.style.display = 'block'
        root.replaceChildren(image)
        await image.decode()
      }
      if (mode === 'root background') {
        root.style.backgroundImage = child.style.backgroundImage
        child.remove()
      }
      if (mode.startsWith('scaled')) child.style.backgroundSize = 'cover'
      const draw = vi.spyOn(CanvasRenderingContext2D.prototype, 'drawImage')
      const capture = await renderer.capture(root, {
        onCloneNode: logical
          ? (original, copy) => {
              if (original === root)
                copy.style.setProperty(
                  mode,
                  mode.startsWith('border') ? '8px solid black' : '8px',
                  'important',
                )
            }
          : undefined,
        pixelRatio: mode === 'DPR2' ? 2 : 1,
        canvasWidth: mode === 'canvas resize' ? 24 : undefined,
        backgroundColor: mode === 'background fill' ? 'white' : undefined,
        stabilizationAttempts: new Map([
          ['explicit one', 1],
          ['explicit two', 2],
          ['explicit three', 3],
        ]).get(mode),
      })
      try {
        const svg = await capture.toSvg()
        const sources = () =>
          draw.mock.calls.map(([image]) =>
            image instanceof HTMLImageElement ? image.src : '',
          )
        const snapshots = () =>
          sources().filter((src) =>
            src.startsWith('data:image/svg+xml;charset=utf-8,'),
          )
        expect(snapshots()).toHaveLength(0)
        if (mode === 'draw failure')
          draw.mockImplementationOnce(() => {
            throw new Error('Direct draw failed')
          })
        if (mode === 'readback failure')
          vi.spyOn(
            CanvasRenderingContext2D.prototype,
            'getImageData',
          ).mockImplementationOnce(() => {
            throw new Error('Direct readback failed')
          })
        const pixels = await capture.toImageData()
        expect(snapshots()).toHaveLength(draws)
        expect(sources().filter((src) => src === url)).toHaveLength(direct)
        if (draws === 0) {
          expect(pixels.data[0]).toBeGreaterThan(175)
          expect(pixels.data[1]).toBeLessThan(75)
          expect(pixels.data[2]).toBeLessThan(50)
          expect(pixels.data[3]).toBe(255)
        }
        if (logical || (direct && draws)) {
          for (let i = 0; i < 256; i += 1) {
            const black = logical
              ? (mode.includes('block') ? Math.floor(i / 16) : i % 16) < 8
              : mode === 'transparent corner' && i === 255
            expect(Array.from(pixels.data.slice(i * 4, i * 4 + 4))).toEqual(
              black ? [0, 0, 0, 255] : [200, 50, 20, 255],
            )
          }
        }
        const calls = sources()
        await capture.toPng()
        expect(sources()).toEqual(calls)
        expect(await capture.toSvg()).toBe(svg)
      } finally {
        capture.dispose()
      }
    } finally {
      renderer.dispose()
      root.remove()
    }
  },
)

test.each(['load failure', 'wrong size', 'both fail', 'abort', 'timeout'])(
  'preserves the frozen SVG and the operation deadline on %s',
  async (mode) => {
    const { root, renderer, url } = bitmapFixture('image/png', 201)
    const controller = new AbortController()
    const reason = Object.freeze({ cancelled: true })
    try {
      const capture = await renderer.capture(root, {
        signal: controller.signal,
        timeout: 5000,
      })
      const svg = await capture.toSvg()
      root.remove()
      const set = Object.getOwnPropertyDescriptor(
        HTMLImageElement.prototype,
        'src',
      )!.set!
      const loads: string[] = []
      const tiny = document.createElement('canvas').toDataURL()
      vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(
        function (this: HTMLImageElement, src: string) {
          if (src) loads.push(src)
          if (src === url) {
            if (mode === 'timeout') return
            if (mode === 'abort') return controller.abort(reason)
            if (mode === 'wrong size') return set.call(this, tiny)
            this.dispatchEvent(new Event('error'))
            return
          }
          if (src && mode === 'both fail') {
            this.dispatchEvent(new Event('error'))
            return
          }
          set.call(this, src)
        },
      )
      if (mode === 'timeout') {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
        const outcome = capture.toImageData().catch((error) => error)
        await vi.advanceTimersByTimeAsync(5000)
        expect(await outcome).toMatchObject({ name: 'TimeoutError' })
        expect(loads).toEqual([url])
      } else if (mode === 'abort') {
        await expect(capture.toImageData()).rejects.toBe(reason)
        expect(loads).toEqual([url])
      } else if (mode === 'both fail') {
        await expect(capture.toImageData()).rejects.toThrow(
          'Image could not be loaded',
        )
        expect(loads).toEqual([url, svg])
      } else {
        const { data } = await capture.toImageData()
        expect(loads.slice(0, 2)).toEqual([url, svg])
        expect(loads).toHaveLength(4)
        expect(data).toEqual(
          new Uint8ClampedArray(Array(256).fill([200, 50, 20, 255]).flat()),
        )
        expect(await capture.toSvg()).toBe(svg)
      }
    } finally {
      if (mode === 'timeout') vi.useRealTimers()
      renderer.dispose()
      root.remove()
    }
  },
)
