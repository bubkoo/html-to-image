import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'

declare module 'vitest/browser' {
  interface BrowserCommands {
    screenshotScrollSource: (selector: string) => Promise<string>
  }
}
const moduleURL = '/test/browser/fixtures/svg-font-glyphs.mjs'
const cases = [
  'attribute',
  'inline',
  'inherited',
  'attribute-root',
  'inline-root',
  'inherited-root',
]

cases.forEach((kind) => {
  test(`SVG font glyph ${kind} preserves the actual visible source pixels`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const readNative = async (id: string) => {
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
    }
    const result = await fixture.checkSVGFontGlyphs(api, kind, readNative)
    expect(result.fontEmbedded).toBe(true)
  })
})

test.each([
  'plain',
  'active-media',
  'inactive-media',
  'inactive-supports',
  'inactive-sheet-media',
  'inactive-cloned-style-media',
])('SVG font-family keeps source context in %s', async (mode) => {
  const fixtureURL = '/test/browser/fixtures/svg-conditional-font-faces.mjs'
  const { checkConditionalSVGFontFace } = await import(
    /* @vite-ignore */ fixtureURL
  )
  await checkConditionalSVGFontFace(api, mode, (id: string) =>
    commands.screenshotScrollSource('#' + id),
  )
})
