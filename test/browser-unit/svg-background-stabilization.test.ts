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
