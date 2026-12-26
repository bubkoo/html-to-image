import { beforeEach, expect, test, vi } from 'vitest'
import { server } from 'vitest/browser'
import { createRenderer } from '../../src'

// The source suite runs at 1x. Substitute only the source device ratio.
// The package suite also checks the pixels in a real 2x WebKit context.
vi.mock(import('../../src/webkit-fractional-grid.js'), async (original) => ({
  ...(await original()),
  sourceWebKitRatio: () => 2,
}))

beforeEach(() => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/27.2 Safari/605.1.15',
  )
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
  vi.spyOn(navigator, 'vendor', 'get').mockReturnValue('Apple Computer, Inc.')
})

test.runIf(server.browser === 'webkit').each([
  { mode: 'explicit auto', first: 'sync' },
  { mode: 'shared size', first: 'svg' },
  { mode: 'radial gradient', first: 'svg' },
  { mode: 'root layers', first: 'svg' },
  { mode: 'explicit attempts', first: 'svg' },
])('preserves second-layer sizing for $mode', async ({ mode, first }) => {
  const bitmap = document.createElement('canvas')
  bitmap.width = 640
  bitmap.height = 201
  const context = bitmap.getContext('2d')!
  context.fillStyle = '#c83214'
  context.fillRect(0, 0, bitmap.width, bitmap.height)
  const url = bitmap.toDataURL('image/jpeg')

  const root = document.createElement('div')
  root.style.cssText = 'width:96px;height:64px;background:black'
  const layer = mode === 'root layers' ? root : document.createElement('div')
  if (layer !== root) {
    layer.style.cssText = 'width:96px;height:64px'
    root.append(layer)
  }
  const gradient = mode === 'radial gradient' ? 'radial' : 'linear'
  layer.style.backgroundImage = `${gradient}-gradient(blue,blue),url("${url}")`
  layer.style.backgroundRepeat = 'no-repeat, no-repeat'
  layer.style.backgroundSize =
    mode === 'shared size' ? '4px 16px' : '4px 16px, auto'
  document.body.append(root)
  const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
  try {
    const capture = await renderer.capture(root, {
      stabilizationAttempts: mode === 'explicit attempts' ? 2 : undefined,
    })
    try {
      const svg = await capture.toSvg()
      // The decision must survive source edits and removal. Shared sizes can
      // look just like explicit auto in the serialized clone.
      layer.style.backgroundSize =
        mode === 'shared size' ? '4px 16px, auto' : '4px 16px'
      root.remove()
      const set = Object.getOwnPropertyDescriptor(
        HTMLImageElement.prototype,
        'src',
      )!.set!
      const route: string[] = []
      vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(
        function (this: HTMLImageElement, src: string) {
          if (src === url) route.push('direct')
          if (src.startsWith('data:image/svg+xml')) {
            const xml = decodeURIComponent(src.slice(src.indexOf(',') + 1))
            route.push(xml.includes('decoding="sync"') ? 'sync' : 'svg')
          }
          set.call(this, src)
        },
      )
      await capture.toImageData()
      expect(route).toEqual([first, 'svg'])
      await capture.toPng()
      expect(route).toEqual([first, 'svg'])
      expect(await capture.toSvg()).toBe(svg)
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    root.remove()
  }
})

test.runIf(server.browser === 'webkit').each([
  'half width',
  'rotated',
  'rotated snapped',
  'rotated offset',
  'rotated cleared child',
  'rotated full width',
  'rotated quality unavailable',
  'fractional height',
  'repeated',
  'quality unavailable',
  'explicit attempts',
])('samples only an eligible JPEG crop for %s', async (mode) => {
  const bitmap = document.createElement('canvas')
  bitmap.width = 640
  bitmap.height =
    mode === 'fractional height'
      ? 201
      : mode === 'rotated full width'
        ? 320
        : 400
  const context = bitmap.getContext('2d')!
  context.fillStyle = 'red'
  context.fillRect(0, 0, bitmap.width, bitmap.height)
  const rotated = mode.startsWith('rotated')
  let url = bitmap.toDataURL('image/jpeg')
  if (rotated) {
    // A big-endian EXIF orientation 8 swaps the decoded dimensions.
    const jpeg = atob(url.split(',')[1])
    const app1 = atob('/+EAIkV4aWYAAE1NACoAAAAIAAEBEgADAAAAAQAIAAAAAAAA')
    url =
      'data:image/jpeg;base64,' + btoa(jpeg.slice(0, 2) + app1 + jpeg.slice(2))
  }
  const root = document.createElement('div')
  const child = document.createElement('div')
  root.style.cssText = 'width:16px;height:16px;background:black'
  child.style.cssText = 'width:16px;height:16px'
  child.style.backgroundImage = `url("${url}")`
  const tile =
    mode === 'rotated' ? 160 : rotated && bitmap.height === 400 ? 264 : 320
  child.style.backgroundSize = `${tile}px auto`
  child.style.backgroundRepeat = mode === 'repeated' ? 'repeat' : 'no-repeat'
  root.append(child)
  const parent = document.createElement('div')
  if (mode === 'rotated offset') parent.style.paddingTop = '0.25px'
  if (mode === 'rotated cleared child') {
    const obstacle = document.createElement('div')
    obstacle.style.cssText = 'float:left;width:2px;height:0.25px'
    parent.append(obstacle)
    child.style.clear = 'both'
  }
  parent.append(root)
  document.body.append(parent)
  if (mode === 'rotated cleared child')
    expect(
      child.getBoundingClientRect().top - root.getBoundingClientRect().top,
    ).toBe(0.25)
  const renderer = createRenderer({
    skipFonts: true,
    pixelRatio: 1,
    onEvent(event) {
      if (event.type !== 'stage' || event.stage !== 'serialize') return
      // Moving the live layout after cloning cannot change the sampled tile.
      if (mode === 'rotated snapped') parent.style.paddingTop = '0.25px'
      if (mode === 'rotated offset') parent.style.paddingTop = '0px'
    },
  })
  try {
    const capture = await renderer.capture(root, {
      stabilizationAttempts: mode === 'explicit attempts' ? 2 : undefined,
    })
    try {
      const svg = await capture.toSvg()
      child.style.backgroundSize = 'auto'
      root.remove()
      const proto = CanvasRenderingContext2D.prototype
      const quality = vi.spyOn(proto, 'imageSmoothingQuality', 'set')
      if (mode.endsWith('quality unavailable'))
        quality.mockImplementation(() => {})
      const draw = vi.spyOn(proto, 'drawImage')
      const pixels = await capture.toImageData()
      const calls = draw.mock.calls
      // Only the first eligible capture probes a 4x4 pattern. Neither draw
      // may touch the content canvas or count as a second JPEG render.
      const probe = calls[0][0] instanceof HTMLCanvasElement
      if (probe) {
        expect(mode).toBe('half width')
        const pattern = calls[0][0] as HTMLCanvasElement
        expect([pattern.width, pattern.height]).toEqual([4, 4])
        expect(calls.slice(0, 2)).toEqual([
          [pattern, 0, 0, 1, 1],
          [pattern, 1, 0, 1, 1],
        ])
        expect(draw.mock.contexts[0]).toBe(draw.mock.contexts[1])
        expect(draw.mock.contexts[0]).not.toBe(draw.mock.contexts[2])
      }
      const content = calls.slice(probe ? 2 : 0)
      const route = content.map(([image]) => {
        if (!(image instanceof HTMLImageElement)) return 'other'
        if (image.src === url) return 'jpeg'
        return image.src.startsWith('data:image/svg+xml') ? 'svg' : 'other'
      })
      if (
        mode === 'half width' ||
        mode === 'rotated' ||
        mode === 'rotated snapped'
      ) {
        expect(route).toEqual(['jpeg'])
        expect(quality).toHaveBeenCalledWith('high')
        const sourceSize = rotated ? 40 : 32
        const snapped = mode === 'rotated snapped'
        expect(content[0].slice(1)).toEqual([
          0,
          0,
          snapped ? Math.fround(16 / Math.fround(264 / 400)) : sourceSize,
          snapped ? Math.fround(16 / Math.fround(422.5 / 640)) : sourceSize,
          0,
          0,
          16,
          16,
        ])
        expect(pixels.data[0]).toBeGreaterThan(245)
        expect(pixels.data[3]).toBe(255)
      } else {
        if (mode.endsWith('quality unavailable'))
          expect(quality).toHaveBeenCalledWith('high')
        expect(route).toEqual(['svg', 'svg'])
      }
      await capture.toPng()
      expect(draw).toHaveBeenCalledTimes(route.length + (probe ? 2 : 0))
      expect(await capture.toSvg()).toBe(svg)
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    parent.remove()
  }
})
