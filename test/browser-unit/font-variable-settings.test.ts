import { afterEach, expect, test } from 'vitest'
import { toImageData } from '../../src'

const nodes: HTMLElement[] = []

function attach<T extends HTMLElement>(node: T) {
  document.body.append(node)
  nodes.push(node)
  return node
}

afterEach(() => nodes.splice(0).forEach((node) => node.remove()))

function pixel(image: ImageData, x: number, y: number) {
  const offset = 4 * (y * image.width + x)
  return Array.from(image.data.slice(offset, offset + 4))
}

test('Issue #439 preserves variable axes and OpenType stylistic sets in a font-ready capture', async () => {
  const sheet = attach(document.createElement('style'))
  sheet.textContent =
    '@font-face { font-family: "Capture Variable"; src: url("/test/browser/fixtures/font-variable-settings.ttf") format("truetype"); }'
  const root = attach(document.createElement('div'))
  root.style.cssText =
    'display:inline-block;font:100px/100px "Capture Variable";color:red;background:white;white-space:nowrap'
  root.textContent = 'A'
  root.style.fontFeatureSettings = '"ss01" 1'
  root.style.fontVariationSettings = '"YTFI" 500'
  const capture = async () => {
    const style = root.style.cssText
    const image = await toImageData(root, { pixelRatio: 1, waitForFonts: true })
    expect(root.style.cssText).toBe(style)
    expect(image.width).toBe(100)
    expect(image.height).toBe(100)
    return image
  }
  const both = await capture()
  const red = [255, 0, 0, 255]
  const white = [255, 255, 255, 255]
  // ss01 selects a shorter glyph. YTFI expands it horizontally.
  expect(pixel(both, 60, 60)).toEqual(red)
  expect(pixel(both, 60, 30)).toEqual(white)
  root.style.fontFeatureSettings = 'normal'
  const noFeature = await capture()
  expect(pixel(noFeature, 60, 30)).toEqual(red)
  root.style.fontFeatureSettings = '"ss01" 1'
  root.style.fontVariationSettings = 'normal'
  const noAxis = await capture()
  expect(pixel(noAxis, 20, 60)).toEqual(red)
  expect(pixel(noAxis, 60, 60)).toEqual(white)
  root.style.fontFeatureSettings = 'normal'
  const neither = await capture()
  expect(pixel(neither, 20, 30)).toEqual(red)
  expect(pixel(neither, 60, 30)).toEqual(white)
})
