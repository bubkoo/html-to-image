import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import * as api from '../../src'

const cases = [
  'plain-attribute',
  'quoted-attribute',
  'quoted-inline',
  'escaped-inline',
  'case-function',
  'variable',
  'fallback',
  'important',
  'query-literal',
  'query-percent-encoded',
  'fragment-bytes',
  'fragment-document-encoding',
]
test.each(cases)(
  'SVG paint URL tokens %s preserve native pixels',
  async (mode) => {
    const moduleURL = '/test/browser/fixtures/svg-paint-url-tokens.mjs'
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkSVGPaintURLTokens(
      api,
      mode,
      async (id: string) => {
        const png = await commands.screenshotScrollSource('#' + id)
        const image = new Image()
        image.src = 'data:image/png;base64,' + png
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        canvas.getContext('2d')!.drawImage(image, 0, 0)
        return canvas
          .getContext('2d')!
          .getImageData(0, 0, canvas.width, canvas.height)
      },
      (record: object) =>
        commands.recordScrollbarBoxEvidence(
          JSON.stringify({ ...record, engine: server.browser }),
        ),
    )
    expect(result).toEqual({
      sourceUnchanged: true,
      fullPixelMatch: true,
      queryIdentitiesPreserved: true,
    })
  },
)
