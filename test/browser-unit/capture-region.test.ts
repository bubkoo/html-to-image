import { expect, test, vi } from 'vitest'
import { server } from 'vitest/browser'
import * as api from '../../src'

const fixtures = '/test/browser/fixtures/capture-region.mjs'

test('a fractional CSS region crops an independently writable tile from the frozen mixed raster', async () => {
  const { checkMixedRegion } = await import(/* @vite-ignore */ fixtures)
  const result = await checkMixedRegion(api)
  expect(result).toMatchObject({
    size: [122, 21],
    cssSize: ['60.5px', '10.125px'],
    fullUnchanged: true,
    independent: true,
    frozenUnchanged: true,
  })
  expect(result.maximumDifference).toBeLessThanOrEqual(
    server.browser === 'webkit' ? 5 : 0,
  )
  expect(result.secondDifferences).toBe(result.firstDifferences)
})

test.each(['absolute', 'flow'])(
  'contiguous opaque %s rows render beyond the full canvas cap without SVG decode',
  async (layout) => {
    const { checkOriginalRegions } = await import(/* @vite-ignore */ fixtures)
    const result = await checkOriginalRegions(api, undefined, layout)
    expect(result.captureSize).toEqual([1024, 18000])
    expect(result.contexts).toEqual([
      [1024, 500],
      [1024, 500],
    ])
    expect(result.decodes).toBe(0)
    expect(result.regionRequiresFullRaster).toBe(false)
    expect(result.regionOutputs).toEqual(
      [16384, 17476].map((y) => ({
        kind: 'region',
        width: 1024,
        height: 500,
        region: { x: 0, y, width: 1024, height: 500 },
        requiresFullRaster: false,
      })),
    )
    expect(result.sourceUnchanged && result.frozenUnchanged).toBe(true)
    expect(
      result.tiles.map(
        (tile: { analyticalDifferences: number }) => tile.analyticalDifferences,
      ),
    ).toEqual([0, 0])
  },
)

test.each(['columns', 'preserved whitespace', 'mixed positioning'])(
  'opaque flow rows with %s still require a full raster',
  async (layout) => {
    const root = document.createElement('div')
    root.style.cssText =
      'width:20px;height:20px;overflow:hidden;position:relative'
    const first = document.createElement('div')
    const second = first.cloneNode() as HTMLDivElement
    first.style.cssText = 'width:20px;height:10px;background:red'
    second.style.cssText = 'width:20px;height:10px;background:blue'
    if (layout === 'columns') root.style.columnCount = '2'
    if (layout === 'preserved whitespace') root.style.whiteSpace = 'pre'
    if (layout === 'mixed positioning')
      second.style.cssText += ';position:absolute;top:10px;left:0'
    root.append(first, '\n', second)
    document.body.append(root)
    const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
    try {
      const capture = await renderer.capture(root)
      expect(capture.regionRequiresFullRaster).toBe(true)
    } finally {
      renderer.dispose()
      root.remove()
    }
  },
)

test('invalid regions and unsupported shapes beyond the full raster cap reject without rendering', async () => {
  const root = document.createElement('div')
  root.style.cssText =
    'width:32px;height:18000px;background:repeating-linear-gradient(red,blue 10px)'
  document.body.append(root)
  const rasterEvents: string[] = []
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    onEvent(event) {
      if (event.type === 'stage' && event.stage === 'render')
        rasterEvents.push(event.stage)
    },
  })
  try {
    const capture = await renderer.capture(root)
    expect(capture.regionRequiresFullRaster).toBe(true)
    const valid = { x: 0, y: 17000, width: 32, height: 100 }
    const invalidRegions = [
      { ...valid, x: -1 },
      { ...valid, width: Infinity },
      { ...valid, height: 0 },
      { ...valid, y: 17901 },
      { ...valid, x: Number.NaN },
    ]
    for (let index = 0; index < invalidRegions.length; index += 1) {
      // eslint-disable-next-line no-await-in-loop
      await expect(
        capture.toCanvas({ region: invalidRegions[index] }),
      ).rejects.toThrow(RangeError)
    }
    await expect(capture.toCanvas({ region: valid })).rejects.toThrow(
      'This region requires a full-size raster beyond the canvas dimension limit',
    )
    expect(rasterEvents).toEqual([])
    capture.dispose()
    await expect(capture.toCanvas({ region: valid })).rejects.toThrow(
      'disposed',
    )
  } finally {
    renderer.dispose()
    root.remove()
  }
})

test('scaled opaque rows preserve DPR2 pixels for a fractional region', async () => {
  const { checkScaledRegions } = await import(/* @vite-ignore */ fixtures)
  expect(await checkScaledRegions(api)).toEqual({
    size: [102, 101],
    differentChannels: 0,
    fullSize: [202, 202],
  })
})

test.each([1, 2])(
  'decimal regions reach the last CSS pixel at ratio %i',
  async (pixelRatio) => {
    const root = document.createElement('div')
    root.style.cssText =
      'width:32px;height:32px;position:relative;background:red'
    const marker = document.createElement('div')
    marker.style.cssText =
      'position:absolute;right:0;bottom:0;width:1px;height:1px;background:blue'
    root.append(marker)
    document.body.append(root)
    const renderer = api.createRenderer({ pixelRatio, skipFonts: true })
    try {
      const capture = await renderer.capture(root)
      try {
        root.remove()
        const region = { x: 31.1, y: 31.1, width: 0.9, height: 0.9 }
        const corner = await capture.toCanvas({ region })
        expect([corner.width, corner.height]).toEqual([pixelRatio, pixelRatio])
        const pixels = corner
          .getContext('2d')!
          .getImageData(0, 0, pixelRatio, pixelRatio)
        expect(Array.from(pixels.data)).toEqual(
          Array(pixelRatio ** 2).fill([0, 0, 255, 255]).flat(),
        )
      } finally {
        capture.dispose()
      }
    } finally {
      renderer.dispose()
      root.remove()
    }
  },
)

test.each([1, 1.25])(
  'a 100px raster keeps decimal regions aligned at ratio %s',
  async (pixelRatio) => {
    const fixture = await import(/* @vite-ignore */ fixtures)
    expect(await fixture.checkDecimalRegions(api, pixelRatio)).toEqual({
      matches: [true, true, true, true, true, true, true],
      narrow: [1, 1],
      over: 2,
    })
  },
)

test('region options reject malformed input without rendering', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'width:32px;height:32px;background:red'
  document.body.append(root)
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  try {
    const capture = await renderer.capture(root)
    await expect(capture.toCanvas('bad' as never)).rejects.toThrow(TypeError)
    await expect(capture.toCanvas({ region: 'bad' as never })).rejects.toThrow(
      RangeError,
    )
    await expect(
      capture.toCanvas({
        region: { x: 30, y: 0, width: 3, height: 1 },
      }),
    ).rejects.toThrow(RangeError)
    // Keep true overflows invalid, even if addition hides the excess.
    const outside = [
      { x: 31, y: 0, width: 1 + Number.EPSILON, height: 1 },
      { x: 0, y: 31.1, width: 1, height: 0.9000000000000001 },
      { x: 32, y: 0, width: Number.MIN_VALUE, height: 1 },
      { x: 32 - 1e-7, y: 0, width: 1.1e-7, height: 1 },
    ]
    for (let index = 0; index < outside.length; index += 1) {
      // eslint-disable-next-line no-await-in-loop
      await expect(
        capture.toCanvas({ region: outside[index] }),
      ).rejects.toThrow(RangeError)
    }
    capture.dispose()
  } finally {
    renderer.dispose()
    root.remove()
  }
})

test('scrollable rows stay on the full-raster path', async () => {
  const root = document.createElement('div')
  root.style.cssText =
    'position:relative;width:32px;height:18000px;overflow:hidden'
  const row = document.createElement('div')
  row.style.cssText =
    'position:absolute;left:0;top:0;width:32px;height:18000px;' +
    'overflow:scroll;background:red'
  root.append(row)
  document.body.append(root)
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  try {
    const capture = await renderer.capture(root)
    await expect(
      capture.toCanvas({ region: { x: 0, y: 17000, width: 32, height: 100 } }),
    ).rejects.toThrow(
      'This region requires a full-size raster beyond the canvas dimension limit',
    )
    capture.dispose()
  } finally {
    renderer.dispose()
    root.remove()
  }
})

test.each(['root', 'row'])(
  'region pixels respect border-shape on the %s',
  async (target) => {
    const { checkBorderShapeRegion } = await import(/* @vite-ignore */ fixtures)
    expect(await checkBorderShapeRegion(api, target)).toBe(true)
  },
)

test.each(['none', 'inset(0)', 'inset(0%)', 'inset(8px)'])(
  'a tall stack only paints a tile directly for rectangular borders (%s)',
  async (shape) => {
    const root = document.body.appendChild(document.createElement('div'))
    root.style.cssText = 'width:32px;height:18000px;overflow:hidden'
    const row = root.appendChild(document.createElement('div'))
    row.style.cssText = 'width:32px;height:18000px;background:red'
    row.style.setProperty('border-shape', shape)
    const render = vi.fn()
    const renderer = api.createRenderer({
      skipFonts: true,
      pixelRatio: 1,
      onEvent(event) {
        if (event.type === 'stage' && event.stage === 'render') render()
      },
    })
    try {
      const capture = await renderer.capture(root)
      const region = { x: 0, y: 0, width: 16, height: 16 }
      if (shape === 'inset(8px)' && CSS.supports('border-shape', shape)) {
        expect(capture.regionRequiresFullRaster).toBe(true)
        await expect(capture.toCanvas({ region })).rejects.toThrow(RangeError)
        expect(render).not.toHaveBeenCalled()
      } else {
        expect(capture.regionRequiresFullRaster).toBe(false)
        const tile = await capture.toCanvas({ region })
        const pixel = tile.getContext('2d')!.getImageData(0, 0, 1, 1)
        expect(Array.from(pixel.data)).toEqual([255, 0, 0, 255])
      }
    } finally {
      renderer.dispose()
      root.remove()
    }
  },
)

test.each([
  ['root', 'both', true],
  ['root', 'horizontal', true],
  ['root', 'vertical', true],
  ['root', 'none', false],
  ['row', 'both', false],
] as const)(
  'region pixels match the full capture for %s resize: %s',
  async (target, resize, requiresFull) => {
    const { checkResizeRegion } = await import(/* @vite-ignore */ fixtures)
    expect(await checkResizeRegion(api, resize, target)).toEqual({
      requiresFull,
      differences: 0,
    })
  },
)

test('tall resizable stacks report the full-raster limit before drawing', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  root.style.cssText = 'width:32px;height:18000px;overflow:hidden;resize:both'
  const row = root.appendChild(document.createElement('div'))
  row.style.cssText = 'width:32px;height:18000px;background:red'
  const render = vi.fn()
  const renderer = api.createRenderer({
    skipFonts: true,
    pixelRatio: 1,
    onEvent(event) {
      if (event.type === 'stage' && event.stage === 'render') render()
    },
  })
  const region = { x: 0, y: 17900, width: 32, height: 100 }
  try {
    const resizable = await renderer.capture(root)
    root.style.resize = 'none'
    const plain = await renderer.capture(root)
    root.remove()
    expect(resizable.regionRequiresFullRaster).toBe(true)
    await expect(resizable.toCanvas({ region })).rejects.toThrow(
      'This region requires a full-size raster beyond the canvas dimension limit',
    )
    expect(render).not.toHaveBeenCalled()
    expect(plain.regionRequiresFullRaster).toBe(false)
    const tile = await plain.toCanvas({ region })
    expect(render).toHaveBeenCalled()
    expect([tile.width, tile.height]).toEqual([32, 100])
    const pixel = tile.getContext('2d')!.getImageData(31, 99, 1, 1)
    expect(Array.from(pixel.data)).toEqual([255, 0, 0, 255])
  } finally {
    renderer.dispose()
    root.remove()
  }
})
