import { afterEach, expect, test } from 'vitest'
import * as api from '../../src'

const { createRenderer, toCanvas } = api

const nodes: HTMLElement[] = []

function scene() {
  const node = document.createElement('div')
  node.style.cssText = 'width:16px;height:12px;background:red'
  document.body.append(node)
  nodes.push(node)
  return node
}

afterEach(() => nodes.splice(0).forEach((node) => node.remove()))

test.each([1, 2])(
  'PR #409 keeps CSS dimensions separate from the %ix pixel buffer',
  async (pixelRatio) => {
    const node = scene()
    const canvas = await toCanvas(node, {
      width: 24,
      height: 18,
      canvasWidth: 40,
      canvasHeight: 30,
      pixelRatio,
      skipFonts: true,
    })
    expect([canvas.style.width, canvas.style.height]).toEqual(['40px', '30px'])
    expect([canvas.width, canvas.height]).toEqual([
      40 * pixelRatio,
      30 * pixelRatio,
    ])
    expect(
      Array.from(
        canvas
          .getContext('2d')!
          .getImageData(canvas.width - 2, canvas.height - 2, 1, 1).data,
      ),
    ).toEqual([255, 0, 0, 255])
    expect([node.style.width, node.style.height]).toEqual(['16px', '12px'])
  },
)

test.each(['width', 'height'] as const)(
  'an explicit zero %s remains a zero-sized SVG and rejects rasterization',
  async (dimension) => {
    const node = scene()
    const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
    try {
      const capture = await renderer.capture(node, { [dimension]: 0 })
      expect(capture[dimension]).toBe(0)
      const svg = new DOMParser().parseFromString(
        decodeURIComponent((await capture.toSvg()).split(',')[1]),
        'image/svg+xml',
      )
      expect(svg.documentElement.getAttribute(dimension)).toBe('0')
      const copy = svg.querySelector('foreignObject > div') as HTMLElement
      expect(copy.style[dimension]).toBe('0px')
      await expect(capture.toCanvas()).rejects.toThrow(/zero-sized/)
      expect([node.style.width, node.style.height]).toEqual(['16px', '12px'])
    } finally {
      renderer.dispose()
    }
  },
)

test.each([
  { kind: 'tall', skipAutoScale: false, size: [32, 16384] },
  { kind: 'wide', skipAutoScale: false, size: [16384, 19] },
  { kind: 'transparent', skipAutoScale: false, size: [32, 16384] },
  { kind: 'tall', skipAutoScale: true, size: [40, 20000] },
  { kind: 'tall', shortSide: 1, skipAutoScale: false, size: [1, 16384] },
  { kind: 'wide', shortSide: 1, skipAutoScale: false, size: [16384, 1] },
  { kind: 'tall', shortSide: 1, skipAutoScale: true, size: [1, 20000] },
  { kind: 'wide', shortSide: 1, skipAutoScale: true, size: [17000, 1] },
])(
  'PR #473 preserves $kind edge pixels with shortSide=$shortSide and skipAutoScale=$skipAutoScale',
  async ({ kind, shortSide, skipAutoScale, size }) => {
    const fixtureURL = '/test/browser/fixtures/auto-scale-dimensions.mjs'
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const wide = kind === 'wide'
    const width = wide ? 17000 : (shortSide ?? 40)
    const height = wide ? (shortSide ?? 20) : 20000
    const red = [255, 0, 0, 255]
    const green = [0, 128, 0, 255]
    const blue = [0, 0, 255, 255]
    const autoScaled =
      !skipAutoScale && (size[0] !== width || size[1] !== height)
    const autoScaleDiagnostics = autoScaled
      ? [
          {
            code: 'canvas-auto-scaled',
            resource: 'canvas',
            message: `Canvas scaled from ${width}×${height} to ${size[0]}×${size[1]}`,
            requestedWidth: width,
            requestedHeight: height,
            actualWidth: size[0],
            actualHeight: size[1],
          },
        ]
      : []
    expect(
      await fixture.checkAutoScaleDimensions(
        api,
        kind,
        skipAutoScale,
        shortSide,
      ),
    ).toEqual({
      size,
      imageSize: size,
      imageMatchesCanvas: true,
      cssSize: [`${width}px`, `${height}px`],
      pixels:
        wide && shortSide === undefined
          ? [green, green, green]
          : [red, kind === 'transparent' ? [0, 0, 0, 0] : green, blue],
      sourceUnchanged: true,
      svgUnchanged: true,
      svgViewport: `0 0 ${width} ${height}`,
      svgAspectRatio: null,
      diagnosticsBeforeRender: 0,
      warnings: autoScaleDiagnostics,
      diagnostics: autoScaleDiagnostics,
    })
  },
)

test.each(['width', 'height'] as const)(
  'a NaN %s fails dimension validation before clone callbacks run',
  async (dimension) => {
    const renderer = createRenderer({ skipFonts: true })
    let clones = 0
    try {
      await expect(
        renderer.capture(scene(), {
          [dimension]: NaN,
          onClone: () => {
            clones += 1
          },
        }),
      ).rejects.toThrow(/dimensions must be finite/)
      expect(clones).toBe(0)
    } finally {
      renderer.dispose()
    }
  },
)

test.each([false, true])(
  'reports canvas scaling in bitmap pixels with skipAutoScale=%s',
  async (skipAutoScale) => {
    const warnings: api.CaptureDiagnostic[] = []
    const outputs: api.CaptureOutput[] = []
    const renderer = createRenderer({
      skipFonts: true,
      pixelRatio: 2,
      onEvent(event) {
        if (event.type === 'warning') warnings.push(event.diagnostic)
        if (event.type === 'output') outputs.push(event.output)
      },
    })
    try {
      const capture = await renderer.capture(scene(), {
        canvasWidth: 20,
        canvasHeight: 10000,
        skipAutoScale,
      })
      expect(capture.diagnostics).toEqual([])
      const canvas = await capture.toCanvas()
      expect([canvas.width, canvas.height]).toEqual(
        skipAutoScale ? [40, 20000] : [32, 16384],
      )
      expect(warnings).toEqual(
        skipAutoScale
          ? []
          : [
              expect.objectContaining({
                code: 'canvas-auto-scaled',
                requestedWidth: 40,
                requestedHeight: 20000,
                actualWidth: canvas.width,
                actualHeight: canvas.height,
              }),
            ],
      )
      expect(capture.diagnostics).toEqual(warnings)
      expect(outputs).toEqual([
        {
          kind: 'raster',
          width: canvas.width,
          height: canvas.height,
          requestedWidth: 40,
          requestedHeight: 20000,
        },
      ])
    } finally {
      renderer.dispose()
    }
  },
)
