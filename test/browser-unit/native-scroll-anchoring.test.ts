import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'

const moduleURL = '/test/browser/fixtures/native-scroll-anchoring.mjs'

test('native font scroll freezes first image at the source offset', async () => {
  const fixture = await import(/* @vite-ignore */ moduleURL)
  const result = await fixture.checkNativeScrollAnchoring(
    api,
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
  )
  expect(result.sourceUnchanged).toBe(true)
  expect(result.sourceOffset).toEqual([40, 47])
  expect(result.capturedPositions).toEqual(result.nativePositions)
})

;['node', 'tree'].forEach((hook) => {
  ;['', 'important'].forEach((priority) => {
    test(`native scroll keeps an explicit ${hook} callback ${priority || 'normal'} anchor override`, async () => {
      const fixture = await import(/* @vite-ignore */ moduleURL)
      const result = await fixture.checkNativeScrollAnchoring(
        api,
        undefined,
        hook,
        priority,
      )
      expect(result.sourceUnchanged).toBe(true)
      expect(result.sourceOffset).toEqual([40, 47])
      expect(result.anchor).toBe('auto')
      expect(result.priority).toBe(priority)
      expect(result.computedAnchor).toBe('auto')
    })
  })
})
