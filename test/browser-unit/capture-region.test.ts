import { expect, test } from 'vitest'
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

test('the original independent rows render beyond the full canvas cap without SVG decode', async () => {
  const { checkOriginalRegions } = await import(/* @vite-ignore */ fixtures)
  const result = await checkOriginalRegions(api)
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
})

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
