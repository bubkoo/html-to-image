import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import * as api from '../../src'
import { embedImages, embedClonedStyles } from '../../src/embed-images'

const fixtureURL = '/test/browser/fixtures/mask-longhands.mjs'
async function readNative(id: string) {
  const image = new Image()
  image.src =
    'data:image/png;base64,' + (await commands.screenshotScrollSource('#' + id))
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d')!.drawImage(image, 0, 0)
  return canvas.getContext('2d')!.getImageData(0, 0, image.width, image.height)
}
async function check(mode: string) {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  const result = await fixture.checkMaskLonghands(
    api,
    mode,
    readNative,
    async (record: unknown) =>
      commands.recordScrollbarBoxEvidence(JSON.stringify(record)),
  )
  expect(result.nativeLeft).toEqual([255, 0, 0, 255])
  expect(result.nativeRight).toEqual([0, 255, 0, 255])
  expect(result.sourceUnchanged).toBe(true)
  expect(result.differentChannels).toBe(0)
  expect(result.alphaDifferentPixels).toBe(0)
  expect(result.embeddedURL).toBe(true)
  expect(result.originalURLRetained).toBe(false)
  expect(result.resourceCalls).toBe(mode.startsWith('gradient-border') ? 0 : 1)
  if (mode === 'gradient-border-alias')
    expect(result.cssTextReads).toBeGreaterThan(0)
  if (mode.startsWith('gradient-border-child-animation')) {
    expect(result.animationTime).toBe(500)
    expect(result.animationPlayState).toBe('paused')
    expect(result.frozenAnimation).toBe(true)
    expect(result.nativePoseInside).toEqual([0, 0, 255, 255])
    expect(result.nativePoseRight).toEqual(
      mode.endsWith('-mask') ? [255, 0, 0, 255] : [0, 0, 255, 255],
    )
  }
}
test('mask-image URL embedding preserves native paint and binary alpha', () =>
  check('mask-image-url'))
;[
  'pending-background-inline',
  'pending-background-stylesheet',
  'pending-mask-inline',
  'pending-mask-stylesheet',
].forEach((mode) => {
  test(`image resources embed pending shorthand fallbacks: ${mode}`, () =>
    check(mode))
})
;[
  'gradient-border',
  'gradient-border-alias',
  'background-image-url-border',
  'mask-border-url',
  'gradient-border-child-animation',
  'gradient-border-child-animation-mask',
  'pending-mask-border-inline',
  'pending-mask-border-stylesheet',
].forEach((mode) => {
  test.runIf(server.browser === 'webkit')(
    `mask resources preserve native mask-border: ${mode}`,
    () => check(mode),
  )
})

;[
  'inline-normal',
  'stylesheet-normal',
  'inline-important',
  'stylesheet-important',
  'nested-stylesheet-normal',
  'nested-stylesheet-important',
  'inline-mixed',
  'stylesheet-mixed',
].forEach((mode) => {
  test(`image resource longhands preserve mask reset-only values and priorities: ${mode}`, async () => {
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const root = document.createElement('div')
    const important = mode.endsWith('important')
    const mixed = mode.endsWith('mixed')
    const priorityFlag = important ? '!important' : ''
    root.style.cssText = `background:red;mask:none${priorityFlag};mask-position:2px 3px${priorityFlag};mask-repeat:no-repeat${priorityFlag}`
    fixture.setMaskBorder(
      root.style,
      undefined,
      important || mixed ? 'important' : '',
    )
    if (mixed) root.style.setProperty('mask-position', '2px 3px', 'important')
    const before = fixture.borderState(root.style)
    const unchanged = root.style.cssText
    await embedImages(root, { skipFonts: true })
    expect(root.style.cssText).toBe(unchanged)
    expect(fixture.borderState(root.style)).toEqual(before)
    const url = URL.createObjectURL(
      new Blob(
        [
          '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="white"/></svg>',
        ],
        { type: 'image/svg+xml' },
      ),
    )
    try {
      root.style.setProperty(
        'mask-image',
        `url("${url}")`,
        important ? 'important' : '',
      )
      const position = root.style.getPropertyValue('mask-position')
      const priority = root.style.getPropertyPriority('mask-position')
      const options = {
        resources: {
          resolve: () =>
            new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], {
              type: 'image/svg+xml',
            }),
        },
      }
      let output = root.style
      if (mode.startsWith('inline')) await embedImages(root, options)
      else {
        const borderProperty = CSS.supports(
          '-webkit-mask-box-image',
          fixture.maskBorder,
        )
          ? '-webkit-mask-box-image'
          : 'mask-border'
        const borderPriorityFlag = important || mixed ? '!important' : ''
        const originalCSS = `.probe{background:red;mask:none${priorityFlag};mask-position:2px 3px${borderPriorityFlag};mask-repeat:no-repeat${priorityFlag};${borderProperty}:${fixture.maskBorder}${borderPriorityFlag};mask-image:url("${url}")${priorityFlag}}`
        const inputDocument = document.implementation.createHTMLDocument()
        const inputStyle = inputDocument.createElement('style')
        inputStyle.textContent = originalCSS
        inputDocument.head.append(inputStyle)
        const inputDeclaration = (inputStyle.sheet!.cssRules[0] as CSSStyleRule)
          .style
        expect(fixture.borderState(inputDeclaration)).toEqual(before)
        expect(inputDeclaration.getPropertyValue('mask-position')).toBe(
          position,
        )
        expect(inputDeclaration.getPropertyPriority('mask-position')).toBe(
          priority,
        )
        const text = await embedClonedStyles(
          mode.startsWith('nested')
            ? `@media all{@layer mask-resources{${originalCSS}}}`
            : originalCSS,
          document,
          options,
        )
        const parsed = document.implementation.createHTMLDocument()
        const style = parsed.createElement('style')
        style.textContent = text
        parsed.head.append(style)
        output = (
          mode.startsWith('nested')
            ? ((
                (style.sheet!.cssRules[0] as CSSGroupingRule)
                  .cssRules[0] as CSSGroupingRule
              ).cssRules[0] as CSSStyleRule)
            : (style.sheet!.cssRules[0] as CSSStyleRule)
        ).style
      }
      expect(output.getPropertyValue('mask-image')).toContain(
        'data:image/svg+xml',
      )
      expect(output.getPropertyValue('mask-image')).not.toContain(url)
      expect(fixture.borderState(output)).toEqual(before)
      expect(output.getPropertyValue('mask-position')).toBe(position)
      expect(output.getPropertyPriority('mask-position')).toBe(priority)
    } finally {
      URL.revokeObjectURL(url)
    }
  })
})
