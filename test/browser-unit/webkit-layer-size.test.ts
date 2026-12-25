import { expect, test, vi } from 'vitest'
import { server } from 'vitest/browser'
import { createRenderer } from '../../src'

// The source suite runs at 1x. Substitute only the source device ratio.
// The package suite also checks the pixels in a real 2x WebKit context.
vi.mock(import('../../src/webkit-fractional-grid.js'), async (original) => ({
  ...(await original()),
  sourceWebKitRatio: () => 2,
}))

test.runIf(server.browser === 'webkit').each([
  { mode: 'explicit auto', first: 'sync' },
  { mode: 'shared size', first: 'svg' },
  { mode: 'radial gradient', first: 'svg' },
  { mode: 'root layers', first: 'svg' },
  { mode: 'explicit attempts', first: 'svg' },
])('preserves second-layer sizing for $mode', async ({ mode, first }) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/27.2 Safari/605.1.15',
  )
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
  vi.spyOn(navigator, 'vendor', 'get').mockReturnValue('Apple Computer, Inc.')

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
