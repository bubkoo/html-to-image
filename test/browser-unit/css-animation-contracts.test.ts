import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import * as api from '../../src'

const moduleURL = '/test/browser/fixtures/css-animation-contracts.mjs'
const cases = [
  'after',
  'same-name-filter',
  'inactive-rule',
  'losing-name',
  'losing-duration',
  'remove-style',
  'edit-keyframes',
  'remove-pseudo-helper',
  'remove-pseudo-class',
  'hidden-is',
  'attr-style',
  'unknown-namespace',
]

test.each(cases)(
  'CSS animation contract %s preserves native pose and author changes',
  async (kind) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkAnimationContract(
      api,
      kind,
      async (id: string) => {
        const data = await commands.screenshotScrollSource('#' + id)
        const image = new Image()
        image.src = 'data:image/png;base64,' + data
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        canvas.getContext('2d')!.drawImage(image, 0, 0)
        return canvas
          .getContext('2d')!
          .getImageData(0, 0, canvas.width, canvas.height)
      },
      async (record: Record<string, unknown>) =>
        commands.recordScrollbarBoxEvidence(
          JSON.stringify({
            ...record,
            engine: server.browser,
            kind: 'animation-contract-' + kind,
          }),
        ),
    )
    expect(result.differentChannels).toBe(0)
    expect(result.privateInstalled).toBe(result.privateExpected)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.userChangeRetained).toBe(true)
  },
)
