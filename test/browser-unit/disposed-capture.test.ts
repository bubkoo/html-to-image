import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import { createRenderer } from '../../src'

test('a disposed capture releases per-call callback state and the external signal', async () => {
  const fixture = '/test/browser/fixtures/disposed-capture.mjs'
  const { holdDisposedCapture } = await import(/* @vite-ignore */ fixture)
  const { capture, toImageData, stats, reason } = await holdDisposedCapture({
    createRenderer,
  })
  await commands.collectGarbage()
  await commands.collectGarbage()
  await commands.collectGarbage()
  expect(stats.deref() === undefined).toBe(true)
  expect(reason.deref() === undefined).toBe(true)
  expect(Object.isFrozen(capture)).toBe(true)
  expect(Object.isFrozen(capture.diagnostics)).toBe(true)
  expect([capture.width, capture.height]).toEqual([12, 8])
  capture.dispose()
  await expect(capture.toSvg()).rejects.toThrow(/disposed/)
  await expect(capture.toCanvas()).rejects.toThrow(/disposed/)
  await expect(capture.toPng()).rejects.toThrow(/disposed/)
  await expect(capture.toJpeg()).rejects.toThrow(/disposed/)
  await expect(capture.toBlob()).rejects.toThrow(/disposed/)
  await expect(toImageData()).rejects.toThrow(/disposed/)
  await expect(capture.toPixelData()).rejects.toThrow(/disposed/)
})
