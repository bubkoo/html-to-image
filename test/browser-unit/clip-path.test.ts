import { afterEach, expect, test, vi } from 'vitest'
import { toImageData, toSvg } from '../../src'

const svgNamespace = 'http://www.w3.org/2000/svg'
const nodes: HTMLElement[] = []

afterEach(() => {
  nodes.splice(0).forEach((node) => node.remove())
})

function fixture(reference: string, useStyle: boolean, id = 'capture-clip') {
  const root = document.createElement('div')
  root.style.cssText = 'width:40px;height:40px;background:green'
  const svg = document.createElementNS(svgNamespace, 'svg')
  svg.setAttribute('width', '40')
  svg.setAttribute('height', '40')
  const defs = document.createElementNS(svgNamespace, 'defs')
  const clip = document.createElementNS(svgNamespace, 'clipPath')
  clip.id = id
  const region = document.createElementNS(svgNamespace, 'rect')
  region.setAttribute('width', '20')
  region.setAttribute('height', '40')
  clip.append(region)
  defs.append(clip)
  const color = document.createElementNS(svgNamespace, 'rect')
  color.setAttribute('data-test', 'color')
  color.setAttribute('width', '40')
  color.setAttribute('height', '40')
  color.setAttribute('fill', 'red')
  if (useStyle) color.style.setProperty('clip-path', `url("${reference}")`)
  else color.setAttribute('clip-path', `url("${reference}")`)
  svg.append(defs, color)
  root.append(svg)
  document.body.append(root)
  nodes.push(root)
  return { root, color }
}

function pixel(image: ImageData, x: number, y: number) {
  return Array.from(
    image.data.slice(4 * (y * image.width + x), 4 * (y * image.width + x + 1)),
  )
}

test.each(['attribute', 'inline style'])(
  'normalizes an absolute same-document clip path in an SVG %s',
  async (source) => {
    const documentUrl = new URL(document.URL)
    documentUrl.hash = 'capture-clip'
    const { root, color } = fixture(documentUrl.href, source === 'inline style')
    const originalValue =
      source === 'inline style'
        ? color.style.getPropertyValue('clip-path')
        : color.getAttribute('clip-path')

    const dataURL = await toSvg(root, { skipFonts: true })
    const output = await fetch(dataURL).then((response) => response.text())
    const copy = new DOMParser()
      .parseFromString(output, 'image/svg+xml')
      .querySelector('[data-test="color"]')!
    if (source === 'inline style') {
      expect(copy.getAttribute('style')).toMatch(
        /url\(["']?#capture-clip["']?\)/,
      )
    } else {
      expect(copy.getAttribute('clip-path')).toBe('url(#capture-clip)')
    }
    expect(copy.getAttribute('style')).not.toContain(documentUrl.href)
    expect(
      source === 'inline style'
        ? color.style.getPropertyValue('clip-path')
        : color.getAttribute('clip-path'),
    ).toBe(originalValue)

    const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
    expect(pixel(image, 10, 20)).toEqual([255, 0, 0, 255])
    expect(pixel(image, 30, 20)).toEqual([0, 128, 0, 255])
  },
)

test.each([
  ['plot(1)', 'plot(1)'],
  ['plot)end', 'plot)end'],
  ["plot's", "plot's"],
  ['plot(1)', 'plot\\28 1\\29'],
])(
  'localizes quoted clip IDs with CSS punctuation: %s from %s',
  async (id, spelling) => {
    const url = new URL(document.URL)
    url.hash = ''
    const reference = `${url.href}#${spelling}`
    const { root, color } = fixture(reference, false, id)
    // Rely on the SVG attribute alone. A copied computed style could otherwise
    // hide a malformed attribute in the rendered output.
    const options = {
      includeStyleProperties: [
        'width',
        'height',
        'background-color',
        'display',
      ],
      pixelRatio: 1,
      skipFonts: true,
    }
    const output = await fetch(await toSvg(root, options)).then((r) => r.text())
    const copy = new DOMParser()
      .parseFromString(output, 'image/svg+xml')
      .querySelector('[data-test="color"]')!
    expect(copy.getAttribute('clip-path')).toBe(`url("#${id}")`)
    expect(copy.getAttribute('style') || '').not.toContain('clip-path')
    expect(color.getAttribute('clip-path')).toBe(`url("${reference}")`)
    const image = await toImageData(root, options)
    expect(pixel(image, 10, 20)).toEqual([255, 0, 0, 255])
    expect(pixel(image, 30, 20)).toEqual([0, 128, 0, 255])
  },
)

test('a quoted inline clip retains its priority and leaves the source intact', async () => {
  const url = new URL(document.URL)
  url.hash = 'plot(1)'
  const { root, color } = fixture(url.href, true, 'plot(1)')
  color.style.setProperty('clip-path', `url("${url.href}")`, 'important')
  const original = color.style.cssText
  const output = await fetch(await toSvg(root, { skipFonts: true })).then(
    (response) => response.text(),
  )
  const copy = new DOMParser()
    .parseFromString(output, 'image/svg+xml')
    .querySelector<SVGRectElement>('[data-test="color"]')!
  expect(copy.style.getPropertyValue('clip-path')).toContain('#plot(1)')
  expect(copy.style.getPropertyValue('clip-path')).not.toContain(url.href)
  expect(copy.style.getPropertyPriority('clip-path')).toBe('important')
  expect(color.style.cssText).toBe(original)
  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 10, 20)).toEqual([255, 0, 0, 255])
  expect(pixel(image, 30, 20)).toEqual([0, 128, 0, 255])
})

test('normalizes a root-relative same-document clip path', async () => {
  const documentUrl = new URL(document.URL)
  const reference = `${documentUrl.pathname}${documentUrl.search}#capture-clip`
  const { root } = fixture(reference, false)
  const dataURL = await toSvg(root, { skipFonts: true })
  const output = await fetch(dataURL).then((response) => response.text())
  const copy = new DOMParser()
    .parseFromString(output, 'image/svg+xml')
    .querySelector('[data-test="color"]')!
  expect(copy.getAttribute('clip-path')).toBe('url(#capture-clip)')
})

test('normalizes a computed clip path from a stylesheet', async () => {
  const documentUrl = new URL(document.URL)
  documentUrl.hash = 'capture-clip'
  const { root, color } = fixture('', false)
  color.removeAttribute('clip-path')
  color.classList.add('styled-clip')
  const sheet = document.createElement('style')
  sheet.textContent = `.styled-clip { clip-path: url("${documentUrl.href}") }`
  document.head.append(sheet)
  try {
    const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
    expect(pixel(image, 10, 20)).toEqual([255, 0, 0, 255])
    expect(pixel(image, 30, 20)).toEqual([0, 128, 0, 255])
  } finally {
    sheet.remove()
  }
})

const unavailableSVG = 'https://example.invalid/external.svg'
const unavailableClip = `${unavailableSVG}#capture-clip`

test.each([
  unavailableClip,
  `${new URL(document.URL).origin}/another-page#plot(1)`,
  `${new URL(document.URL).origin}/another-page#capture-clip`,
  `${new URL(document.URL).origin}${
    new URL(document.URL).pathname
  }?different-query#capture-clip`,
])(
  'keeps a different-document clip-path reference unchanged: %s',
  async (reference) => {
    // Exercise the network failure fallback without waiting for DNS or a proxy.
    let rejected = false
    if (reference === unavailableClip) {
      const original = window.fetch
      vi.spyOn(window, 'fetch').mockImplementation((input, init) => {
        if (String(input) !== unavailableSVG)
          return original.call(window, input, init)
        rejected = true
        return Promise.reject(new TypeError('External SVG unavailable'))
      })
    }
    const { root } = fixture(reference, false)
    const dataURL = await toSvg(root, { skipFonts: true })
    const output = await fetch(dataURL).then((response) => response.text())
    const copy = new DOMParser()
      .parseFromString(output, 'image/svg+xml')
      .querySelector('[data-test="color"]')!
    expect(rejected).toBe(reference === unavailableClip)
    expect(copy.getAttribute('clip-path')).toBe(`url("${reference}")`)
  },
)

test.each(['', '#capture-clip', '/no-fragment', 'http://[invalid#plot(1)'])(
  'keeps clip syntax without a new same-document fragment: %s',
  async (reference) => {
    const { root, color } = fixture(reference, false)
    const requests: string[] = []
    const dataURL = await toSvg(root, {
      skipFonts: true,
      includeStyleProperties: [],
      resources: {
        resolve({ url }) {
          requests.push(url)
          return undefined
        },
      },
    })
    const output = await fetch(dataURL).then((response) => response.text())
    const copy = new DOMParser()
      .parseFromString(output, 'image/svg+xml')
      .querySelector('[data-test="color"]')!
    const original = `url("${reference}")`
    expect(copy.getAttribute('clip-path')).toBe(original)
    expect(color.getAttribute('clip-path')).toBe(original)
    expect(requests).toEqual([])
  },
)
