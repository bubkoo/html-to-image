import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'

const moduleURL = '/test/browser/fixtures/native-scroll-existing-target.mjs'

;[
  'single-scrolled',
  'both-zero',
  'both-scrolled',
  'both-inline',
  'both-flex-positioned',
  'both-inline-flex-positioned',
  'both-style-identity',
  'both-sibling-font',
].forEach((kind) => {
  test(`existing scroll target ${kind} preserves bars and authored pseudo paint`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkExistingScrollTarget(
      api,
      kind,
      async (id: string) => {
        const image = new Image()
        image.src =
          'data:image/png;base64,' +
          (await commands.screenshotScrollSource('#' + id))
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
    if (kind === 'both-style-identity') {
      expect(result.competitorClassCount).toBe(2)
      expect(result.competitorInlineSnap).toBe('start')
    }
    if (kind === 'both-sibling-font')
      expect(result.fontStylePrepended).toBe(true)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.nativeColors.orange).toBe(25)
    expect(result.nativeColors.purple).toBe(kind === 'single-scrolled' ? 0 : 25)
    if (kind.endsWith('-flex-positioned'))
      expect(result.nativeColors.cyan).toBe(64)
    expect(result.differentChannels).toBe(0)
    expect(result.barStripDifferentChannels).toBe(0)
    expect(result.captureColors).toEqual(result.nativeColors)
  })
})
