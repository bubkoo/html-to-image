import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'

const moduleURL = '/test/browser/fixtures/css-animation-snapshots.mjs'
const cases = [
  'normal',
  'pseudo-important',
  'data-link-important',
  'uri-identity',
  'callback-transform',
  'callback-transform-important',
  'callback-delay',
  'callback-delay-important',
  'callback-append-important',
  'imperative-updateTiming',
  'imperative-setKeyframes',
  'source-important-callback-delay',
  'native-duration-callback-duration',
  'native-duration-same-css-rewrite',
]

test.each(cases)(
  'CSS animation %s preserves its native current pose',
  async (mode) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkCSSAnimationSnapshot(
      api,
      mode,
      async (id: string) => {
        const png = await commands.screenshotScrollSource('#' + id)
        const image = new Image()
        image.src = 'data:image/png;base64,' + png
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        canvas.getContext('2d')!.drawImage(image, 0, 0)
        return canvas
          .getContext('2d')!
          .getImageData(0, 0, canvas.width, canvas.height)
      },
    )
    expect(result).toEqual({
      mode,
      differentChannels: 0,
      sourceUnchanged: true,
      hrefsUnchanged: true,
      sourceStylesRetained: true,
    })
  },
)
