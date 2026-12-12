import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'

const moduleURL = '/test/browser/fixtures/content-visibility.mjs'

async function readNative(id: string) {
  const image = new Image()
  image.src =
    'data:image/png;base64,' + (await commands.screenshotScrollSource('#' + id))
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

;[
  'active-auto',
  'callback-visible',
  'callback-hidden',
  'callback-contain-none',
  'callback-contain-size',
  'retained-important-auto',
  'callback-important-visible',
  'callback-important-auto',
  'callback-important-hidden',
  'callback-important-contain-strict',
  'node-visible',
  'style-visible',
  'plugin-visible',
  'callback-visible-plugin-auto',
  'selected-auto',
  'selected-empty',
  'selected-cv-only',
  'selected-contain-only',
  'inline-important-auto-new-visible',
  'shared-rule-isolation',
].forEach((kind) => {
  test(`content visibility ${kind} matches native paint and containment`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkContentVisibility(api, kind, readNative)
    expect(result.sourceActive).toBe(true)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.differentChannels).toBe(0)
    expect(result.transparentPixels).toBe(result.expectedTransparentPixels)
    expect(result.alphaDifferentPixels).toBe(0)
    if (kind.startsWith('callback-'))
      expect(result.callbackVisibility).toBe('auto')
  })
})
