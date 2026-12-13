import { expect, test, vi } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'

const moduleURL = '/test/browser/fixtures/native-scrollbars.mjs'
const cases = [
  'legacy-zero',
  'legacy-scrolled',
  'legacy-orientation-zero',
  'legacy-orientation-scrolled',
  'legacy-quoted-orientation-scrolled',
  'legacy-track-piece-zero',
  'legacy-track-piece-scrolled',
  'legacy-cascade-scrolled',
  'legacy-important-scrolled',
  'legacy-layers-scrolled',
  'standard-zero',
  'standard-scrolled',
  'rounded-track-shadow',
  'rounded-track-shadow-transparent',
]
cases.forEach((kind) => {
  test.skipIf(
    kind.startsWith('legacy') && !CSS.supports('selector(::-webkit-scrollbar)'),
  )(`native scrollbar ${kind} matches the actual source`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const readNative = async (id: string) => {
      const png = await commands.screenshotScrollSource('#' + id)
      const image = new Image()
      image.src = 'data:image/png;base64,' + png
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0)
      return ctx.getImageData(0, 0, canvas.width, canvas.height)
    }
    expect(
      (await fixture.checkNativeScrollbars(api, kind, readNative)).kind,
    ).toBe(kind)
  })
})

interface CompositedScrollbarCase {
  name: string
  contentWidth?: number
  contentHeight?: number
  reservedWidth?: number
  inForeignObject?: boolean
  resize?: boolean
  callback?: boolean
  suppress: boolean
}

const compositedScrollbarCases: CompositedScrollbarCase[] = [
  { name: 'vertical overflow without a gutter', suppress: true },
  {
    name: 'horizontal overflow without a gutter',
    contentWidth: 150,
    contentHeight: 40,
    suppress: true,
  },
  { name: 'a reserved gutter', reservedWidth: 10, suppress: false },
  {
    name: 'a native SVG foreignObject',
    inForeignObject: true,
    suppress: false,
  },
  { name: 'a resizable scrollbar', resize: true, suppress: false },
  { name: 'an explicit clone callback', callback: true, suppress: false },
  { name: 'no actual overflow', contentHeight: 40, suppress: false },
]

test
  .skipIf(
    !CSS.supports('selector(::-webkit-scrollbar)') ||
      !CSS.supports('scrollbar-width', 'none'),
  )
  .each(compositedScrollbarCases)(
  'composited scrollbar qualification preserves $name',
  async ({
    contentWidth = 40,
    contentHeight = 150,
    reservedWidth = 0,
    inForeignObject,
    resize,
    callback,
    suppress,
  }) => {
    const panel = document.createElement('div')
    panel.id = 'composited-scrollbar-' + crypto.randomUUID()
    panel.style.cssText =
      'width:100px;height:80px;overflow:auto;background:white'
    if (resize) panel.style.resize = 'both'
    const content = document.createElement('div')
    content.style.cssText = `width:${contentWidth}px;height:${contentHeight}px;background:green`
    panel.append(content)

    const sheet = document.createElement('style')
    sheet.textContent = `#${panel.id}::-webkit-scrollbar{width:10px;height:10px;background:red}`
    const root = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    root.setAttribute('width', '100')
    root.setAttribute('height', '80')
    const foreign = document.createElementNS(
      root.namespaceURI!,
      'foreignObject',
    )
    foreign.setAttribute('width', '100')
    foreign.setAttribute('height', '80')
    root.append(foreign)
    if (inForeignObject) foreign.append(panel)
    const mounted = inForeignObject ? root : panel
    document.head.append(sheet)
    document.body.append(mounted)

    const originalSupports = CSS.supports.bind(CSS)
    const supports = vi
      .spyOn(CSS, 'supports')
      .mockImplementation((property, value?: string) =>
        property === '-webkit-touch-callout' && value === 'none'
          ? true
          : value === undefined
            ? originalSupports(property)
            : originalSupports(property, value),
      )
    // Supply the measured iOS client box on desktop. Keep the real CSSOM,
    // overflow content and clone pipeline so the test exercises decisions.
    Object.defineProperties(panel, {
      clientWidth: { configurable: true, value: 100 - reservedWidth },
      clientHeight: { configurable: true, value: 80 },
    })
    const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
    try {
      const before = mounted.outerHTML
      const offsets = [panel.scrollLeft, panel.scrollTop]
      expect([panel.offsetWidth, panel.offsetHeight]).toEqual([100, 80])
      const pseudo = getComputedStyle(panel, '::-webkit-scrollbar')
      expect([pseudo.width, pseudo.height]).toEqual(['10px', '10px'])

      const capture = await renderer.capture(mounted, {
        ...(callback
          ? {
              onClone: ({ root }) => {
                // The callback sees the authored scrollbar behavior.
                expect((root as HTMLElement).style.scrollbarWidth).toBe('auto')
              },
            }
          : {}),
      })
      try {
        expect([capture.width, capture.height]).toEqual([100, 80])
        const svg = decodeURIComponent((await capture.toSvg()).split(',')[1])
        const frozen = new DOMParser()
          .parseFromString(svg, 'image/svg+xml')
          .getElementById(panel.id) as HTMLElement
        expect(frozen.style.scrollbarWidth).toBe(suppress ? 'none' : 'auto')
        expect(svg.includes('::-webkit-scrollbar{')).toBe(!suppress)
        expect(mounted.outerHTML).toBe(before)
        expect([panel.scrollLeft, panel.scrollTop]).toEqual(offsets)
      } finally {
        capture.dispose()
      }
    } finally {
      renderer.dispose()
      supports.mockRestore()
      mounted.remove()
      sheet.remove()
    }
  },
)
