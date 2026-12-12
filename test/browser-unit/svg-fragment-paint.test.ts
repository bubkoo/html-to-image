import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import * as api from '../../src'
const moduleURL = '/test/browser/fixtures/svg-fragment-paint.mjs'
const cases = [
  'attribute-page',
  'attribute-missing',
  'inline-page',
  'inline-missing',
  'inner-page',
  'inner-missing',
  'nested-page',
  'nested-missing',
].flatMap((name) => [
  { name, paint: 'gradient', shadow: false },
  { name, paint: 'pattern', shadow: false },
  { name, paint: 'pattern', shadow: true },
])
cases.push(
  ...['graph-page', 'graph-missing'].flatMap((name) => [
    { name, paint: 'pattern', shadow: false },
    { name, paint: 'pattern', shadow: true },
  ]),
)
const resolvedCases = [
  { name: 'inline-page', paint: 'pattern', shadow: false, resolved: true },
]
test.each([...cases, ...resolvedCases])(
  '$paint $name shadow=$shadow resolved=$resolved preserves native fragment scope',
  async (mode) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkSVGFragmentPaint(
      api,
      mode,
      async (id: string) => {
        const png = await commands.screenshotScrollSource('#' + id),
          image = new Image()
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
    expect(result.sourceUnchanged).toBe(true)
    expect(result.imagePixelMatch).toBe(true)
    expect(result.nativeSourceMatchesReference).toBe(true)
    if (mode.paint === 'pattern') expect(result.nativePixelMatch).toBe(true)
  },
)

test.each(['removed', 'kept', 'local', 'renamed', 'collision'])(
  'sibling SVG tree scopes %s remain distinct',
  async (mode) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkSVGFragmentSiblingScopes(
      api,
      mode,
      async (id: string) => {
        const png = await commands.screenshotScrollSource('#' + id),
          image = new Image()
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
    expect(result.sourceUnchanged).toBe(true)
    expect(result.imagePixelMatch).toBe(true)
    expect(result.nativePixelMatch).toBe(true)
  },
)

test.each([
  'attribute-relative',
  'inline-important',
  'selector-external-smil',
  'external-smil-dependency',
  'external-smil-dependency-timed',
  'external-smil-dependency-event',
])(
  'HTTP relative paint %s keeps native output and source declarations',
  async (kind) => {
    // Keep the real page base and a viewport tall enough for independent native
    // capability controls. Clip only the screenshot wrapper to the 60x20 scene.
    const wrapper = document.createElement('div')
    wrapper.id = 'relative-paint-source-' + crypto.randomUUID()
    wrapper.style.cssText =
      'width:60px;height:20px;overflow:hidden;border:0;margin:0;padding:0'
    const frame = document.createElement('iframe')
    frame.style.cssText =
      'display:block;width:60px;height:80px;border:0;margin:0;padding:0'
    const loaded = new Promise<void>((resolve) => {
      frame.onload = () => resolve()
    })
    frame.src = '/test/browser/fixtures/svg-relative-paint/page.html'
    wrapper.append(frame)
    document.body.append(wrapper)
    try {
      await loaded
      frame.onload = null
      const view = frame.contentWindow as Window & typeof globalThis
      const fixture = await view.Function(
        'return import("/test/browser/fixtures/svg-relative-paint.mjs")',
      )()
      const result = await fixture.checkRelativePaintBase(
        api,
        kind,
        async (id: string) => {
          const rect = view.document.getElementById(id)!.getBoundingClientRect()
          expect([rect.x, rect.y, rect.width, rect.height]).toEqual([
            0, 0, 60, 20,
          ])
          const png = await commands.screenshotScrollSource('#' + wrapper.id)
          const image = new Image()
          image.src = 'data:image/png;base64,' + png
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
      if (kind === 'external-smil-dependency-event') {
        // Unobserved event-driven timing keeps its exact legacy safety fallback.
        // This assertion deliberately makes no native-fidelity claim.
        expect(result.legacyFallbackPreserved).toBe(true)
      } else expect(result.differentChannels).toBe(0)
    } finally {
      frame.onload = null
      wrapper.remove()
    }
  },
)
