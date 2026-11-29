import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'

const moduleURL = '/test/browser/fixtures/fragmented-layout.mjs'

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

const supported = [
  'stylesheet-height',
  'auto-content',
  'section',
  'selected-height',
  'selected-block-size',
  'selected-empty',
  'policy-height',
  'user-height',
]

test('a nonfragmented form with shadowed geometry metadata still matches native pixels', async () => {
  const fixture = await import(/* @vite-ignore */ moduleURL)
  const result = await fixture.checkFragmentedLayout(
    api,
    'shadowed-client-rects',
    readNative,
  )
  expect(result.metadataType).toBe('object')
  expect(result.nativeRectCount).toBe(1)
  expect(result.sourceUnchanged).toBe(true)
  expect(result.sourceAfterNative).toBe(result.sourceBeforeNative)
  expect(result.sourceAfterCapture).toBe(result.sourceAfterNative)
  expect(result.differentChannels).toBe(0)
})

;['ancestor-parentElement', 'ancestor-getRootNode'].forEach((kind) => {
  test(`fragment geometry uses native ancestry despite ${kind}`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkFragmentedLayout(api, kind, readNative)
    expect(result.ancestorMetadataType).toBe('object')
    expect(result.sourceUnchanged).toBe(true)
    expect(result.sourceAfterNative).toBe(result.sourceBeforeNative)
    expect(result.sourceAfterCapture).toBe(result.sourceAfterNative)
    expect(result.differentChannels).toBe(0)
  })
})
supported.forEach((kind) => {
  test(`fragmented block ${kind} matches native pixels`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkFragmentedLayout(api, kind, readNative)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.differentChannels).toBe(0)
    if (kind === 'selected-height') expect(result.copyAxes.blockSize).toBe('')
    if (kind === 'selected-block-size') expect(result.copyAxes.height).toBe('')
    if (kind === 'policy-height') expect(result.policyCalls).toEqual([1, 1, 1])
  })
})

;[
  'edges-slice',
  'edges-clone',
  'ancestor-transform',
  'individual-scale',
].forEach((kind) => {
  test(`fragmented block ${kind} preserves prior handling outside the proven domain`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkFragmentedLayout(api, kind, readNative)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.unknownDomain).toBe(true)
    expect(result.unchangedControlChannels).toBe(0)
  })
})
