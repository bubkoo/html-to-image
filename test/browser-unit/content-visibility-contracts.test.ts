import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import * as api from '../../src'

const moduleURL = '/test/browser/fixtures/content-visibility-contracts.mjs'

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
  'comments-strings-list',
  'link-fallback',
  'visibility-variable-fallback',
  'containment-variable-fallback',
  'style-observer-fallback',
  'pseudo-fallback',
  'cascade-class-content',
  'style-media-fallback',
  'style-type-fallback',
  'style-inherit-fallback',
  'callback-all-reset',
  'callback-replace-subtree',
  'cascade-color-only-rule',
].forEach((kind) => {
  test(`content visibility contract ${kind}`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkContentVisibilityContract(
      api,
      kind,
      readNative,
      async (record: unknown) => {
        await commands.recordScrollbarBoxEvidence(
          JSON.stringify({
            ...(record as Record<string, unknown>),
            engine: server.browser,
            kind: 'visibility-contract-' + kind,
          }),
        )
      },
    )
    expect(result.sourceActive).toBe(true)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.visibilityAtHook).toBe(
      kind === 'callback-replace-subtree' ? 'visible' : 'auto',
    )
    expect(result.unrelatedBytesPreserved).toBe(true)
    expect(result.linkPreserved).toBe(true)
    expect(result.sheetMetadataPreserved).toBe(true)
    expect(result.nonTargetDeclarationsPreserved).toBe(true)
    if (
      kind === 'comments-strings-list' ||
      kind === 'cascade-class-content' ||
      kind === 'cascade-color-only-rule'
    ) {
      expect(result.privateCascade).toBe(true)
      expect(result.differentChannels).toBe(0)
      expect(result.alphaDifferentPixels).toBe(0)
    } else {
      // Unknown grammar/source is a whole-plan fallback, not a pixel repair.
      expect(result.privateCascade).toBe(false)
      expect(result.userSheetPreserved).toBe(true)
      expect(result.allTargetDeclarationsPreserved).toBe(true)
    }
    if (
      kind === 'cascade-class-content' ||
      kind === 'cascade-color-only-rule'
    ) {
      expect(result.nativeFinalVisibility).toBe('auto')
      expect(result.nativeFinalContainment).toBe('content')
      expect(result.nativeWitnessContainment).toBe('content')
    }
    if (kind === 'cascade-color-only-rule') {
      expect(result.unrelatedColorRulePreserved).toBe(true)
      expect(result.nativeFinalBackground).toBe('rgb(0, 255, 0)')
    }
    if (kind === 'callback-all-reset' || kind === 'callback-replace-subtree') {
      expect(result.nativeFinalVisibility).toBe('visible')
      expect(result.differentChannels).toBe(0)
      expect(result.alphaDifferentPixels).toBe(0)
      expect(result.resetPriorityPreserved).toBe(true)
      expect(result.replacedSubtreePreserved).toBe(true)
    }
    if (kind === 'callback-all-reset') {
      expect(result.nativeFinalOpacity).toBe('1')
    }
    if (kind === 'style-inherit-fallback') {
      expect(result.nativeFinalVisibility).toBe('visible')
      expect(result.nativeTopInset).toBe(24)
      expect(result.differentChannels).toBe(0)
      expect(result.alphaDifferentPixels).toBe(0)
    }
  })
})
