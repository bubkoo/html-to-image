import { expect, test, vi } from 'vitest'
import { commands, page, server } from 'vitest/browser'
import * as api from '../../src'
import { readChromiumThumb } from '../../src/chromium-scrollbar-thumb'

const fixtureURL = '/test/browser/fixtures/chromium-scrollbar-thumb.mjs'

function thumbEligibility(root: HTMLElement, panel: HTMLElement) {
  const style = getComputedStyle(panel)
  const sizes = [
    'width',
    'height',
    'border-top-left-radius',
    'background-color',
    'background-image',
    'background-clip',
  ]
  const pseudo = (suffix: string) => {
    const computed = getComputedStyle(panel, `::-webkit-scrollbar${suffix}`)
    return Object.fromEntries(
      sizes.map((name) => [name, computed.getPropertyValue(name)]),
    )
  }
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    dpr: devicePixelRatio,
    viewportScale: window.visualViewport?.scale,
    forcedColors: matchMedia('(forced-colors: active)').matches,
    hover: panel.matches(':hover'),
    active: panel.matches(':active'),
    root: root.getBoundingClientRect().toJSON(),
    panel: panel.getBoundingClientRect().toJSON(),
    content: panel.firstElementChild?.getBoundingClientRect().toJSON(),
    scroll: [panel.scrollTop, panel.scrollWidth, panel.scrollHeight],
    client: [panel.clientWidth, panel.clientHeight],
    offset: [panel.offsetWidth, panel.offsetHeight],
    style: [
      style.transform,
      style.zoom,
      style.writingMode,
      style.direction,
      style.scrollbarGutter,
      style.scrollbarColor,
      style.scrollbarWidth,
      style.resize,
      style.overflowY,
    ],
    bar: pseudo(''),
    track: pseudo('-track'),
    thumb: pseudo('-thumb'),
    selected:
      readChromiumThumb(root, root.offsetWidth, root.offsetHeight) ?? null,
  }
}

test('explicit Chromium scrollbar minima match the native bitmap', async ({
  skip,
}) => {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  if (!fixture.supportsChromiumThumbFixture())
    skip('Requires native DPR1 Chromium 156 on macOS')
  const rows = await fixture.checkChromiumThumb(api, (id: string) =>
    commands.screenshotScrollSource(`#${id}`),
  )
  expect(rows).toHaveLength(20)
  fixture.verifyChromiumThumb(rows)
})

test.skipIf(server.browser !== 'chromium')(
  'an idle classic text scrollbar copies only its software-painted gutter',
  async () => {
    const root = document.createElement('div')
    root.style.cssText =
      'position:absolute;left:16px;top:16px;width:250px;height:190px'
    const wrapper = document.createElement('div')
    const panel = document.createElement('p')
    panel.dataset.testid = 'default-classic-scrollport'
    panel.style.cssText = 'width:250px;height:180px;overflow:auto;margin:0'
    panel.textContent = 'A regular paragraph with a classic scrollbar. '.repeat(
      40,
    )
    wrapper.append(panel)
    root.append(wrapper)
    const parking = document.createElement('div')
    parking.dataset.testid = 'default-classic-pointer-parking'
    parking.style.cssText =
      'position:fixed;right:0;bottom:0;width:8px;height:8px;z-index:2147483647'
    document.body.append(root, parking)
    // Exercise the newer macOS path on the pinned Chromium in CI.
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel')
    const agent = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue('Chrome/159.0.0.0')
    const focused = vi.spyOn(document, 'hasFocus').mockReturnValue(true)
    const input = vi.spyOn(HTMLImageElement.prototype, 'src', 'set')
    const write = vi.spyOn(CanvasRenderingContext2D.prototype, 'putImageData')
    const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
    const render = async () => {
      const capture = await renderer.capture(root)
      try {
        const svg = await capture.toSvg()
        input.mockClear()
        write.mockClear()
        await capture.toImageData()
        expect(await capture.toSvg()).toBe(svg)
        const sources = input.mock.calls
          .map(([value]) => value)
          .filter((value) => value.startsWith('data:image/svg+xml;'))
        expect(sources).toEqual([svg])
        return write.mock.calls.map(([image, x, y]) => [
          x,
          y,
          image.width,
          image.height,
        ])
      } finally {
        capture.dispose()
      }
    }
    try {
      await page.getByTestId('default-classic-pointer-parking').hover()
      expect(panel.offsetWidth).toBeGreaterThan(panel.clientWidth)
      panel.scrollTop = 90
      const source = root.outerHTML
      const gutter = panel.offsetWidth - panel.clientWidth
      expect(await render()).toEqual([[panel.clientWidth, 0, gutter, 180]])
      const partial = vi
        .spyOn(CanvasRenderingContext2D.prototype, 'getImageData')
        .mockImplementationOnce(() => {
          const pixels = new ImageData(gutter, 180)
          pixels.data.fill(255)
          pixels.data[3] = 254
          return pixels
        })
      try {
        expect(await render()).toEqual([])
        expect(partial).toHaveBeenNthCalledWith(1, 0, 0, gutter, 180)
      } finally {
        partial.mockRestore()
      }
      const second = panel.cloneNode(true)
      wrapper.append(second)
      try {
        expect(await render()).toEqual([])
      } finally {
        wrapper.removeChild(second)
      }
      await page.getByTestId('default-classic-scrollport').hover()
      expect(panel.matches(':hover')).toBe(true)
      expect(await render()).toEqual([])
      await page.getByTestId('default-classic-pointer-parking').hover()
      focused.mockReturnValue(false)
      expect(await render()).toEqual([])
      focused.mockReturnValue(true)
      agent.mockReturnValue('Chrome/156.0.0.0')
      expect(await render()).toEqual([])
      expect(root.outerHTML).toBe(source)
      expect(panel.scrollTop).toBe(90)
    } finally {
      input.mockRestore()
      write.mockRestore()
      focused.mockRestore()
      agent.mockRestore()
      platform.mockRestore()
      renderer.dispose()
      root.remove()
      parking.remove()
    }
  },
)

test.skipIf(server.browser !== 'chromium')(
  'a qualified scrollbar uses a private thumbnail without changing the exported SVG',
  async () => {
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const scene = fixture.mountChromiumThumb()
    const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
    const parking = document.createElement('div')
    parking.dataset.testid = 'chromium-thumb-pointer-parking'
    parking.style.cssText =
      'position:fixed;right:0;bottom:0;width:8px;height:8px;z-index:2147483647'
    document.body.append(parking)
    const authored = document.createElement('style')
    document.head.append(authored)
    scene.panel.dataset.testid = 'chromium-thumb-pointer-panel'
    const outside = page.getByTestId('chromium-thumb-pointer-parking')
    // Run the bitmap contract on CI's Chromium without asking Linux to match
    // macOS native scrollbar paint. The pixel comparison has its own test.
    const platform = vi.spyOn(navigator, 'platform', 'get')
    const imagePrototype = HTMLImageElement.prototype
    const setSrc = Object.getOwnPropertyDescriptor(imagePrototype, 'src')!.set!
    const input = vi.spyOn(imagePrototype, 'src', 'set')
    const assignedSvgImages = () =>
      input.mock.calls
        .map(([src]) => src)
        .filter((src) => src.startsWith('data:image/svg+xml;'))
    const render = async (
      imageCount = 1,
      probe = 'data-hti-scrollbar-minimum',
    ) => {
      const capture = await renderer.capture(scene.root)
      try {
        const svg = await capture.toSvg()
        expect(decodeURIComponent(svg)).not.toContain('data:image/png;')
        input.mockClear()
        const [png] = await Promise.all([
          capture.toPng(),
          capture.toImageData(),
        ])
        expect(png).toMatch(/^data:image\/png;/)
        expect(await capture.toPng()).toBe(png)
        expect(await capture.toSvg()).toBe(svg)
        const sources = assignedSvgImages()
        expect(sources).toHaveLength(imageCount)
        if (imageCount > 1)
          expect(decodeURIComponent(sources[0])).toContain(probe)
        return decodeURIComponent(sources[sources.length - 1])
      } finally {
        capture.dispose()
      }
    }
    try {
      scene.setup()
      await outside.hover()
      platform.mockReturnValue('Linux x86_64')
      expect(await render()).not.toContain('data:image/png;')

      platform.mockReturnValue('MacIntel')
      await page.getByTestId('chromium-thumb-pointer-panel').hover()
      expect(scene.panel.matches(':hover')).toBe(true)
      expect(await render()).not.toContain('data:image/png;')

      // The Linux runner can start with its pointer over the origin.
      await outside.hover()
      expect(scene.panel.matches(':hover, :active')).toBe(false)
      authored.textContent =
        '#another-scrollport::-webkit-scrollbar-thumb{box-shadow:inset 0 0 4px black}'
      const privateSvg = await render()
      const thumbnail = privateSvg.match(
        /data:image\/png;base64,[A-Za-z0-9+/=]+/,
      )
      if (!thumbnail)
        throw new Error(
          `Missing the private thumb PNG: ${JSON.stringify(thumbEligibility(scene.root, scene.panel))}`,
        )
      expect(privateSvg).toContain('border-radius:0!important')
      const image = new Image()
      image.src = thumbnail[0]
      await image.decode()
      expect([image.naturalWidth, image.naturalHeight]).toEqual([20, 18])

      scene.setup({ scroll: 870 })
      expect(await render(2)).toContain('data:image/png;')
      const measurement = vi
        .spyOn(CanvasRenderingContext2D.prototype, 'getImageData')
        .mockImplementationOnce(() => new ImageData(20, 64))
      try {
        expect(await render(2)).not.toContain('data:image/png;')
        expect(measurement).toHaveBeenNthCalledWith(1, 1, 0, 20, 64)
      } finally {
        measurement.mockRestore()
      }

      const expectBitmapSizeFallback = async (probe?: string) => {
        const wrongWidth = vi
          .spyOn(imagePrototype, 'naturalWidth', 'get')
          .mockReturnValueOnce(19)
        try {
          expect(await render(2, probe)).not.toContain('data:image/png;')
          expect(wrongWidth).toHaveBeenCalled()
        } finally {
          wrongWidth.mockRestore()
        }
      }
      await expectBitmapSizeFallback()

      const noContext = vi
        .spyOn(HTMLCanvasElement.prototype, 'getContext')
        .mockReturnValueOnce(null)
      try {
        expect(await render(2)).not.toContain('data:image/png;')
        expect(noContext).toHaveBeenNthCalledWith(1, '2d', {
          willReadFrequently: true,
        })
      } finally {
        noContext.mockRestore()
      }

      const pixelsWithRedRows = (rows: ReadonlySet<number>) => {
        const pixels = new ImageData(20, 64)
        pixels.data.fill(255)
        rows.forEach((row) => {
          for (let channel = row * 80; channel < (row + 1) * 80; channel += 4) {
            pixels.data[channel + 1] = 0
            pixels.data[channel + 2] = 0
          }
        })
        return pixels
      }
      const grayEdge = pixelsWithRedRows(new Set([0]))
      grayEdge.data[1] = 128
      const disconnectedRows = pixelsWithRedRows(new Set([0, 2]))
      const noTrack = pixelsWithRedRows(
        new Set(Array.from({ length: 64 }, (_, row) => row)),
      )
      const rejectedPixels = vi.spyOn(
        CanvasRenderingContext2D.prototype,
        'getImageData',
      )
      try {
        await [grayEdge, disconnectedRows, noTrack].reduce(
          async (previous, rejected) => {
            await previous
            rejectedPixels.mockReturnValueOnce(rejected)
            expect(await render(2)).not.toContain('data:image/png;')
          },
          Promise.resolve(),
        )
        const measuredProbes = rejectedPixels.mock.calls.filter(
          ([x, y, width, height]) =>
            x === 1 && y === 0 && width === 20 && height === 64,
        )
        expect(measuredProbes).toHaveLength(3)
      } finally {
        rejectedPixels.mockRestore()
      }

      const originalHeight = scene.root.style.height
      scene.root.style.height = '12px'
      try {
        expect(await render(2)).not.toContain('data:image/png;')
      } finally {
        scene.root.style.height = originalHeight
      }

      scene.setup({ radius: 0 })
      expect(await render()).not.toContain('data:image/png;')
      scene.setup({ scroll: 870 })

      const controller = new AbortController()
      const reason = new DOMException('Scrollbar probe aborted', 'AbortError')
      const aborted = await renderer.capture(scene.root, {
        signal: controller.signal,
      })
      try {
        input.mockClear()
        input.mockImplementationOnce(function (
          this: HTMLImageElement,
          src: string,
        ) {
          Reflect.apply(setSrc, this, [src])
          controller.abort(reason)
        })
        await expect(aborted.toPng()).rejects.toBe(reason)
        const sources = assignedSvgImages()
        expect(sources).toHaveLength(1)
        expect(decodeURIComponent(sources[0])).toContain(
          'data-hti-scrollbar-minimum',
        )
      } finally {
        aborted.dispose()
      }

      scene.setup({
        minimum: 8.75,
        contentHeight: 320,
        scroll: 55,
        trackStyle: 'box-shadow:inset 0 0 5px grey;border-radius:10px',
      })
      const privateGroup = await render(2, 'data-hti-scrollbar-group')
      await expectBitmapSizeFallback('data-hti-scrollbar-group')
      expect(privateGroup).toContain('data:image/png;')
      expect(privateGroup).toContain(
        '::-webkit-scrollbar-track{box-shadow:none',
      )
      const emptyGroup = vi
        .spyOn(CanvasRenderingContext2D.prototype, 'getImageData')
        .mockImplementationOnce(() => new ImageData(20, 120))
      try {
        const fallback = await render(2, 'data-hti-scrollbar-group')
        expect(fallback).not.toContain('data:image/png;')
        expect(fallback).not.toContain(
          '::-webkit-scrollbar-track{box-shadow:none',
        )
        expect(emptyGroup).toHaveBeenNthCalledWith(1, 0, 0, 20, 120)
      } finally {
        emptyGroup.mockRestore()
      }
      scene.setup({
        minimum: 8.75,
        contentHeight: 320,
        scroll: 55,
        trackStyle:
          'background:#e9dcc0;box-shadow:-3px 2px 4px rgb(25 90 180 / .46);border-radius:7px',
      })
      expect(await render(2, 'data-hti-scrollbar-group')).toContain(
        'data:image/png;',
      )
      scene.root.style.opacity = '0.5'
      try {
        expect(await render()).not.toContain('data:image/png;')
      } finally {
        scene.root.style.removeProperty('opacity')
      }

      scene.setup({
        minimum: 8.75,
        contentHeight: 320,
        scroll: 55,
        trackStyle:
          'background:#564a31;box-shadow:0 0 5px grey, inset 0 0 2px black',
      })
      expect(await render(2, 'data-hti-scrollbar-group')).toContain(
        'data:image/png;',
      )

      scene.setup({
        minimum: 18.75,
        scroll: 870,
        trackStyle: 'background:transparent',
      })
      expect(await render()).not.toContain('data:image/png;')
      scene.setup({
        minimum: 18.75,
        scroll: 870,
        trackStyle: 'background:#564a31;border-radius:10px',
      })
      expect(await render()).not.toContain('data:image/png;')

      scene.setup({ minimum: 18.75, scroll: 870, state: true })
      expect(await render()).not.toContain('data:image/png;')

      scene.setup()
      const selector = `#${scene.panel.id}::-webkit-scrollbar`
      scene.panel.classList.add('123')
      await [
        `@media all{${selector}-thumb{background:blue}}`,
        `#${scene.panel.id}.${CSS.escape('123')}::-webkit-scrollbar-thumb{background:blue}`,
        `${selector}-thumb{background:blue!important}`,
        `${selector}-track{background-image:linear-gradient(white, grey)}`,
      ].reduce(async (previous, rule) => {
        await previous
        authored.textContent = rule
        expect(await render(), rule).not.toContain('data:image/png;')
      }, Promise.resolve())
      authored.textContent = ''

      const rules = vi
        .spyOn(authored.sheet!, 'cssRules', 'get')
        .mockImplementation(() => {
          throw new DOMException('Unreadable stylesheet', 'SecurityError')
        })
      try {
        expect(await render()).not.toContain('data:image/png;')
        expect(rules).toHaveBeenCalled()
      } finally {
        rules.mockRestore()
        authored.remove()
      }

      scene.setup()
      const curve = vi
        .spyOn(CanvasRenderingContext2D.prototype, 'roundRect')
        .mockImplementationOnce(() => {
          throw new DOMException(
            'Private canvas drawing failed',
            'InvalidStateError',
          )
        })
      try {
        expect(await render()).not.toContain('data:image/png;')
        expect(curve).toHaveBeenCalledExactlyOnceWith(0, 0, 20, 18, 9)
      } finally {
        curve.mockRestore()
      }
    } finally {
      input.mockRestore()
      platform.mockRestore()
      renderer.dispose()
      authored.remove()
      parking.remove()
      scene.remove()
    }
  },
)
