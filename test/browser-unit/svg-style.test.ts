import { afterEach, expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import { createRenderer, getFontEmbedCSS, toImageData, toSvg } from '../../src'

const attached: Element[] = []

function attach<T extends Element>(node: T): T {
  document.body.append(node)
  attached.push(node)
  return node
}

function pixel(image: ImageData, x: number, y: number) {
  const offset = 4 * (y * image.width + x)
  return Array.from(image.data.slice(offset, offset + 4))
}

afterEach(() => {
  attached.splice(0).forEach((node) => node.remove())
})

test('SVG descendants keep CSS custom properties from a stylesheet', async () => {
  const style = document.createElement('style')
  style.textContent =
    '.svg-var-scene { --shape-fill: rgb(0, 128, 0) }' +
    '.svg-var-scene rect { fill: var(--shape-fill) }'
  document.head.append(style)
  attached.push(style)
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:20px;height:20px'
  root.innerHTML =
    '<svg class="svg-var-scene" width="20" height="20"><rect width="20" height="20"/></svg>'

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 10, 10)).toEqual([0, 128, 0, 255])
  const output = await fetch(await toSvg(root, { skipFonts: true })).then(
    (response) => response.text(),
  )
  expect(output).toContain('fill: rgb(0, 128, 0)')
  expect(root.querySelector('rect')?.getAttribute('style')).toBeNull()
})

test('a repeating gradient keeps its tiles after style serialization', async () => {
  const style = document.createElement('style')
  style.textContent =
    '.repeating-gradient { background-image: repeating-linear-gradient(90deg, red 0px, red 10px, blue 10px, blue 20px) }'
  document.head.append(style)
  attached.push(style)
  const root = attach(document.createElement('div'))
  root.className = 'repeating-gradient'
  root.style.cssText = 'width:40px;height:20px'

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 5, 10)[0]).toBeGreaterThan(250)
  expect(pixel(image, 15, 10)[2]).toBeGreaterThan(250)
  expect(pixel(image, 25, 10)[0]).toBeGreaterThan(250)
  expect(pixel(image, 35, 10)[2]).toBeGreaterThan(250)
  const svg = await fetch(await toSvg(root, { skipFonts: true })).then(
    (response) => response.text(),
  )
  expect(svg).toContain('repeating-linear-gradient')
  expect(root.style.backgroundImage).toBe('')
})

test('a CSS SVG data image keeps its own gradient references', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:20px;height:20px'
  const markup =
    "<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20'>" +
    "<defs><linearGradient id='paint'><stop stop-color='green'/></linearGradient></defs>" +
    "<rect width='20' height='20' fill='url(#paint)'/></svg>"
  const encoded = encodeURIComponent(markup)
    .replace(/%28/g, '(')
    .replace(/%29/g, ')')
  root.style.backgroundImage = `url("data:image/svg+xml,${encoded}")`
  const requests: string[] = []
  const image = await toImageData(root, {
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve({ url }) {
        requests.push(url)
        return new Blob()
      },
    },
  })
  expect(requests).toEqual([])
  expect(pixel(image, 10, 10)).toEqual([0, 128, 0, 255])
})

test('an SVG text font-family attribute selects its font face', async () => {
  const style = document.createElement('style')
  style.textContent =
    '@font-face { font-family: SvgAttributeFont; src: url(asset:svg-font.woff2) format("woff2") }'
  document.head.append(style)
  attached.push(style)
  const root = attach(document.createElement('div'))
  root.innerHTML =
    '<svg width="40" height="20"><text x="0" y="16" font-family="SvgAttributeFont">SVG</text></svg>'

  const css = await getFontEmbedCSS(root, {
    resources: {
      resolve: ({ url }) =>
        url === 'asset:svg-font.woff2'
          ? new Blob(['font bytes'], { type: 'font/woff2' })
          : undefined,
    },
  })
  expect(css).toContain('font-family: SvgAttributeFont')
  expect(css).toContain('data:font/woff2;base64,')
  expect(root.querySelector('text')?.getAttribute('font-family')).toBe(
    'SvgAttributeFont',
  )
})

test('CSS font-family overrides an SVG text font-family attribute in the output', async () => {
  const style = document.createElement('style')
  style.textContent = '.svg-font-scene .styled { font-family: SvgCssFont }'
  document.head.append(style)
  attached.push(style)
  const root = attach(document.createElement('div'))
  root.className = 'svg-font-scene'
  root.innerHTML =
    '<svg width="60" height="60">' +
    '<text id="attribute" y="16" font-family="SvgAttributeFont">a</text>' +
    '<text id="inline" y="32" font-family="SvgAttributeFont" style="font-family: SvgCssFont">b</text>' +
    '<text id="rule" y="48" font-family="SvgAttributeFont" class="styled">c</text>' +
    '</svg>'
  const ids = ['attribute', 'inline', 'rule']
  const family = (doc: Document, id: string) =>
    getComputedStyle(doc.getElementById(id)!).fontFamily
  const source = ids.map((id) => family(document, id))
  expect(source).toEqual(['SvgAttributeFont', 'SvgCssFont', 'SvgCssFont'])

  const output = await fetch(await toSvg(root, { skipFonts: true })).then(
    (response) => response.text(),
  )
  // A separate document drops the page stylesheet, so only styles carried by
  // the output decide each text's family.
  const frame = attach(document.createElement('iframe'))
  const loaded = new Promise((resolve) =>
    frame.addEventListener('load', resolve, { once: true }),
  )
  frame.srcdoc = `<!DOCTYPE html><body>${output}</body>`
  await loaded
  expect(ids.map((id) => family(frame.contentDocument!, id))).toEqual(source)
  expect(root.querySelector('#rule')?.getAttribute('style')).toBeNull()
})

test('stylesheet rules style HTML inside an authored SVG foreignObject', async () => {
  const style = document.createElement('style')
  style.textContent =
    '.svg-foreign-scene span.styled { display:inline-block; width:16px; height:16px; background:rgb(0, 128, 0) }'
  document.head.append(style)
  attached.push(style)
  const root = attach(document.createElement('div'))
  root.className = 'svg-foreign-scene'
  root.style.cssText = 'width:40px;height:20px'
  root.innerHTML =
    '<svg width="40" height="20"><foreignObject width="40" height="20">' +
    '<div xmlns="http://www.w3.org/1999/xhtml" style="font-size:0;line-height:0">' +
    '<span style="display:inline-block;width:16px;height:16px;background:rgb(0, 0, 255)"></span>' +
    '<span class="styled"></span>' +
    '</div></foreignObject></svg>'

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 8, 8)).toEqual([0, 0, 255, 255])
  expect(pixel(image, 24, 8)).toEqual([0, 128, 0, 255])
  expect(root.querySelector('.styled')?.getAttribute('style')).toBeNull()
})

test.each(['issue', 'nested', 'stripes', 'linear-root', 'linear-nested'])(
  'snapshot preserves native gradient pixels (%s)',
  async (kind) => {
    const fixtureURL = '/test/browser/fixtures/repeating-gradient.mjs'
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const result = await fixture.checkRepeatingGradient(
      { createRenderer },
      kind,
      (id: string) => commands.screenshotScrollSource('#' + id),
    )
    expect(result).toEqual({
      dimensions: [240, 120],
      nativeDimensions: [240, 120],
      differentChannels: 0,
      alphaAtCorner: kind === 'issue' || kind === 'linear-root' ? 255 : 0,
      alphaAtCenter: 255,
      returnedCanvasCanClear: true,
      sourceUnchanged: true,
      svgUnchanged: true,
      svgHasGradient: true,
      sharedRasterUntouched: true,
    })
  },
)
