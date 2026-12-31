import { expect, test, vi } from 'vitest'
import { server } from 'vitest/browser'
import * as api from '../../src'
import { createCaptureRaster } from '../../src/capture-raster'
import { CaptureTask } from '../../src/task'
import { useWebKitGrid } from '../../src/webkit-fractional-grid'
import { bodyPlateSize } from '../../src/snapshot-density'

// Source workers use DPR 1. Model only the capture-time decision here.
// The package test exercises the real native ratio in a DPR 2 context.
vi.mock(import('../../src/webkit-fractional-grid.js'), async (original) => {
  const grid = await original()
  return {
    ...grid,
    supportsBodyPlate: () => true,
    useWebKitGrid: vi.fn(grid.useWebKitGrid),
  }
})

test.runIf(server.browser === 'webkit')(
  'uses the private body plate only for a pixel-aligned centered crop',
  async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15',
    )
    const path = '/test/browser/fixtures/body-plate.mjs'
    const { bodyPlateCase, policyCases } = await import(/* @vite-ignore */ path)
    for (let i = 0; i < policyCases.length; i++) {
      const mode = policyCases[i]
      // The fixture temporarily observes the source setter for each export.
      // eslint-disable-next-line no-await-in-loop
      expect(await bodyPlateCase(api, mode)).toBe(mode)
    }
  },
)

test('requires unambiguous JPEG axes for the aligned body crop', async () => {
  const path = '/test/browser/fixtures/body-plate.mjs'
  const { plateJpeg } = await import(/* @vite-ignore */ path)
  const prefix = 'data:image/jpeg;base64,'
  const bytes = atob(plateJpeg.slice(prefix.length))
  const frame = bytes.indexOf('\xff\xc0')
  const scan = bytes.indexOf('\xff\xda')
  expect(frame).toBeGreaterThan(20)
  expect(scan).toBeGreaterThan(frame)
  expect(bodyPlateSize(plateJpeg)).toEqual({ width: 384, height: 360 })
  // This orientation rotates the image even when placed after the frame.
  const exif = atob('/+EAIkV4aWYAAE1NACoAAAAIAAEBEgADAAAAAQAGAAAAAAAA')
  const insert = (i: number, s: string) =>
    bytes.slice(0, i) + s + bytes.slice(i)
  const replace = (i: number, s: string) =>
    bytes.slice(0, i) + s + bytes.slice(i + s.length)
  const entropy = scan + 14
  expect(bodyPlateSize(prefix + btoa(insert(entropy, '\xff\0')))).toEqual({
    width: 384,
    height: 360,
  })
  expect(bodyPlateSize(prefix + '?')).toBeUndefined()
  const rejected = [
    insert(20, exif),
    insert(scan, exif),
    insert(entropy, exif),
    insert(scan, bytes.slice(frame, frame + 19)),
    replace(frame + 1, '\xc2'),
    replace(frame + 2, '\0\0'),
    replace(frame + 2, '\xff\xff'),
    replace(frame + 3, '\x0b'),
    replace(frame + 4, '\x0c'),
    replace(frame + 9, '\x04'),
    replace(scan + 3, '\x0a'),
    replace(scan + 4, '\x01'),
    bytes.slice(0, entropy) + '\xff\xd9',
    bytes.slice(0, scan) + '\xff\xd9',
    bytes.slice(0, -2),
  ]
  rejected.forEach((invalid) => {
    expect(bodyPlateSize(prefix + btoa(invalid))).toBeUndefined()
  })
})

// The existing high-quality branch handles a dense responsive image,
// independently of the new half-size background surface.
test('retains high sampling when the dense image grid is selected', async () => {
  const path = '/test/browser/fixtures/auto-none-http-images.mjs'
  const { httpAutoNonePngs } = await import(/* @vite-ignore */ path)
  const svg =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="64" viewBox="0 0 48 64">' +
        '<foreignObject width="100%" height="100%" x="0" y="0">' +
        '<div xmlns="http://www.w3.org/1999/xhtml" style="display:block;position:static;width:48px;height:64px;background-color:rgba(10,55,20,.5)">' +
        '<img style="display:block;position:static;width:21.125px;height:24px;contain:size;object-fit:none;object-position:0px 0px" srcset="' +
        httpAutoNonePngs.texture +
        ' 2.01x"/></div></foreignObject></svg>',
    )
  const options = {}
  const task = new CaptureTask(options)
  const raster = createCaptureRaster(
    {
      svg,
      width: 48,
      height: 64,
      canvasWidth: 48,
      canvasHeight: 64,
      pixelRatio: 2,
      nativeRatio: 2,
      stabilizationAttempts: 1,
      opaqueBackgroundPossible: false,
      isolatedBitmapCandidate: false,
      embeddedImagePhase: { x: 0, y: 0, alignedAutoImage: true },
      insetScrollbarShadow: false,
    },
    options,
    task,
  )
  const mocks = [
    vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15',
      ),
    vi
      .spyOn(navigator, 'vendor', 'get')
      .mockReturnValue('Apple Computer, Inc.'),
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel'),
    vi.spyOn(CSS, 'supports').mockReturnValue(false),
  ]
  const grid = vi.mocked(useWebKitGrid).mockResolvedValueOnce(true)
  try {
    const { canvas } = await raster.render(svg)
    expect(grid).toHaveBeenCalledWith(2)
    const ctx = canvas.getContext('2d')!
    expect(ctx.imageSmoothingQuality).toBe('high')
    expect(ctx.getImageData(0, 0, 1, 1).data[3]).toBe(255)
  } finally {
    grid.mockReset()
    mocks.forEach((mock) => mock.mockRestore())
    raster.dispose()
    task.dispose()
  }
})
