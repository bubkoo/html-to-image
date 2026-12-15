import { expect, test, vi } from 'vitest'
import { createRenderer } from '../../src'

// Vitest serves this fixture in a runner iframe on a desktop device grid.
// Substitute only the viewport identity and native scale for that environment.
vi.mock('../../src/dom', async (importOriginal) => {
  const dom = await importOriginal<typeof import('../../src/dom')>()
  return {
    ...dom,
    readDOMProperty<T, K extends keyof T>(target: T, key: K): T[K] {
      if (target === window && key === 'top') return window as T[K]
      return dom.readDOMProperty(target, key)
    },
  }
})

vi.mock('../../src/webkit-fractional-grid', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/webkit-fractional-grid')>()),
  sourceWebKitRatio: () => 3,
}))

function videoImage(source: string) {
  const svg = new DOMParser().parseFromString(
    decodeURIComponent(source.slice(source.indexOf(',') + 1)),
    'image/svg+xml',
  )
  return svg.querySelector<HTMLImageElement>('foreignObject img')!
}

test.each([
  { name: 'an aligned rounded video', width: 90, controls: false, readback: true },
  { name: 'a fractional video', width: 89.5, controls: false, readback: false },
  { name: 'video controls', width: 90, controls: true, readback: false },
])('iPhone preserves the original SVG and raster context for $name', async ({
  width,
  controls,
  readback,
}) => {
  const root = document.createElement('div')
  root.style.cssText =
    'position:absolute;left:5px;top:6px;width:100px;height:70px;overflow:hidden;background:fuchsia'
  const video = document.createElement('video')
  video.style.cssText =
    `display:block;width:${width}px;height:64px;object-fit:contain;object-position:35% 60%;border-radius:10px`
  video.preload = 'auto'
  video.muted = true
  video.controls = controls
  root.append(video)
  document.body.append(root)
  const renderer = createRenderer({ pixelRatio: 3, skipFonts: true })
  const draws: boolean[] = []
  const rasters: { source: string; readback: boolean }[] = []
  const draw = CanvasRenderingContext2D.prototype.drawImage
  const supports = CSS.supports
  try {
    const loaded = new Promise<void>((resolve, reject) => {
      video.addEventListener('loadeddata', () => resolve(), { once: true })
      video.addEventListener(
        'error',
        () => reject(Error('The video frame did not decode')),
        { once: true },
      )
    })
    video.src = '/base/test/resources/video/flower.' +
      (video.canPlayType('video/webm; codecs="vp8"') ? 'webm' : 'mp4')
    video.load()
    await loaded
    expect([video.videoWidth, video.videoHeight, video.currentTime, video.paused])
      .toEqual([960, 540, 0, true])
    const source = root.outerHTML
    const baseline = await renderer.capture(root)
    const svg = await baseline.toSvg()
    baseline.dispose()

    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('iPhone')
    vi.spyOn(navigator, 'vendor', 'get').mockReturnValue('Apple Computer, Inc.')
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/27.2 Safari/604.1',
    )
    vi.spyOn(CSS, 'supports').mockImplementation((property: string, value?: string) =>
      property === '-webkit-touch-callout' && value === 'none' ||
      (value === undefined ? supports(property) : supports(property, value)),
    )
    vi.spyOn(CanvasRenderingContext2D.prototype, 'drawImage').mockImplementation(
      function (this: CanvasRenderingContext2D, image, ...args: number[]) {
        const settings = this.getContextAttributes()
        if (image === video) draws.push(settings.willReadFrequently === true)
        if (
          image instanceof HTMLImageElement &&
          image.src.startsWith('data:image/svg+xml') &&
          videoImage(image.src)
        ) {
          rasters.push({
            source: image.src,
            readback: settings.willReadFrequently === true,
          })
        }
        Reflect.apply(draw, this, [image, ...args])
      },
    )
    const capture = await renderer.capture(root)
    try {
      expect(await capture.toSvg()).toBe(svg)
      const pixels = await capture.toImageData()
      expect([pixels.width, pixels.height]).toEqual([300, 210])
      expect(draws).toEqual(readback ? [true, false] : [false])
      expect(rasters).toHaveLength(1)
      const [raster] = rasters
      expect(raster.readback).toBe(readback)
      expect(videoImage(raster.source).style.cssText)
        .toBe(videoImage(svg).style.cssText)
      if (!readback) expect(raster.source).toBe(svg)
      expect(await capture.toSvg()).toBe(svg)
      expect(root.outerHTML).toBe(source)
      expect([video.currentTime, video.paused]).toEqual([0, true])
    } finally {
      capture.dispose()
    }
  } finally {
    vi.restoreAllMocks()
    renderer.dispose()
    root.remove()
    video.removeAttribute('src')
    video.load()
  }
})
