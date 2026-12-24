import { expect, test } from 'vitest'
import { toImageData } from '../../src'

const pathStyles = [
  'fill',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
]

function differentPixels(a: ImageData, b: ImageData) {
  expect([a.width, a.height]).toEqual([b.width, b.height])
  let count = 0
  for (let offset = 0; offset < a.data.length; offset += 4) {
    if (
      a.data[offset] !== b.data[offset] ||
      a.data[offset + 1] !== b.data[offset + 1] ||
      a.data[offset + 2] !== b.data[offset + 2] ||
      a.data[offset + 3] !== b.data[offset + 3]
    ) {
      count += 1
    }
  }
  return count
}

test('known chart paths need six paint properties when their stylesheet is filtered', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'width:120px;height:80px;background:white'
  root.innerHTML = `
    <svg data-chart width="120" height="80" viewBox="0 0 120 80"
      style="display:block" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="chart-gradient">
        <stop offset="0" stop-color="orange"/>
        <stop offset="1" stop-color="blue"/>
      </linearGradient></defs>
      <style>
        .chart-paint { fill:url(#chart-gradient); fill-rule:evenodd;
          stroke:green; stroke-width:6; stroke-linecap:round; stroke-linejoin:round; }
      </style>
      <path class="chart-paint" d="M8 8H62V62H8Z M22 22H48V48H22Z"/>
      <path class="chart-paint" d="M76 62L93 12 110 62"/>
    </svg>`
  document.body.append(root)
  try {
    const before = root.innerHTML
    const options = {
      pixelRatio: 4,
      skipFonts: true,
      filter: (node: Element) => node.localName !== 'style',
    }
    const capture = (selection: readonly string[]) =>
      toImageData(root, {
        ...options,
        stylePropertiesForNode: (node) =>
          node.namespaceURI === 'http://www.w3.org/2000/svg' &&
          node.localName === 'path' &&
          node.closest('svg[data-chart]')
            ? selection
            : undefined,
      })

    const reference = await toImageData(root, options)
    const selected = await capture(pathStyles)
    const incomplete = await capture(['fill', 'stroke', 'stroke-width'])
    const empty = await capture([])

    expect(differentPixels(reference, selected)).toBe(0)
    expect(differentPixels(reference, incomplete)).toBeGreaterThan(0)
    expect(differentPixels(reference, empty)).toBeGreaterThan(0)
    expect(root.innerHTML).toBe(before)
  } finally {
    root.remove()
  }
})
