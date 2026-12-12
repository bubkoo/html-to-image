import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'

const moduleURL = '/test/browser/fixtures/raster-retry.mjs'

test('real embedded font retries agree with a fresh SVG decoding', async () => {
  const fixture = await import(/* @vite-ignore */ moduleURL)
  const result = await fixture.checkRasterRetryFont(
    api,
    async (id: string) => {
      const png = await commands.screenshotScrollSource('#' + id)
      const image = new Image()
      image.src = 'data:image/png;base64,' + png
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      return context.getImageData(0, 0, canvas.width, canvas.height)
    },
    async (record: unknown) =>
      commands.recordScrollbarBoxEvidence(JSON.stringify(record)),
  )
  expect(result.differentChannels).toBe(0)
  expect(result.nativeDifferentChannels).toBe(0)
  expect(result.referenceNativeDifferentChannels).toBe(0)
  expect(result.sourceUnchanged).toBe(true)
})

test.each(['retry', 'single', 'healthy'])(
  'raster retry %s keeps frozen pixels and bounded attempts',
  async (mode) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkRasterRetry(api, mode)
    expect(result.clones).toBe(1)
    expect(result.frozenUnchanged).toBe(true)
  },
)
