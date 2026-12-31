import { expect, test, vi } from 'vitest'
import { server } from 'vitest/browser'
import * as api from '../../src'
import { bodyPlateSize } from '../../src/snapshot-density'

// Source workers use DPR 1. Model only the capture-time decision here.
// The package test exercises the real native ratio in a DPR 2 context.
vi.mock(import('../../src/webkit-fractional-grid.js'), async (original) => ({
  ...(await original()),
  supportsBodyPlate: () => true,
}))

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
