import { expect, test } from 'vitest'
import * as api from '../../src'

const fixtureURL = '/test/browser/fixtures/responsive-images.mjs'
const artDirectionURL = '/test/browser/fixtures/art-directed-images.mjs'

test.each([
  'density',
  'srcset-only',
  'sizes',
  'sizes-auto',
  'sizes-auto-contain',
  'sizes-auto-cover',
  'picture',
  'picture-image-root',
  'picture-fallback',
  'onCloneNode',
  'onClone',
  'picture-filtered',
  'picture-source-change',
  'selected-resource',
  'selected-error',
  'cors',
  'cors-denied',
  'density-none',
  'density-scale-down',
  'clone-fit-none',
  'clone-rule-fit-none',
  'clone-error-fit-none',
])('exports the selected responsive image: %s', async (mode) => {
  const { checkResponsiveImage } = await import(/* @vite-ignore */ fixtureURL)
  expect(await checkResponsiveImage(api, mode)).toBe(true)
})

test.each([
  'none',
  'scale-down',
  'image-root',
  'srcset-only',
  'lazy',
  'clone-source',
  'clone-node-source',
  'selected-resource',
  'selected-error',
  'image-error-hook',
  'non-unit-density',
  'width-none',
  'width-scale-down',
  'width-srcset-only',
  'width-clone-sizes',
  'width-clone-node-source',
  'width-selected-error',
  'width-image-error-hook',
  'width-non-unit-density',
  'width-ambiguous-url',
])('preserves intrinsic size and art direction: %s', async (mode) => {
  const { checkArtDirectedImage } = await import(
    /* @vite-ignore */ artDirectionURL
  )
  expect(await checkArtDirectedImage(api, mode)).toBe(true)
})

test('retains intrinsic size when the browser recovers a width candidate after a leading comma', async () => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 40
  const context = canvas.getContext('2d')!
  context.fillStyle = 'blue'
  context.fillRect(0, 0, 40, 40)
  const url = canvas.toDataURL()

  const picture = document.createElement('picture')
  picture.style.cssText =
    'display:block;width:60px;height:60px;background:white'
  const source = document.createElement('source')
  source.srcset = `,${url} 40w`
  source.sizes = '20px'
  const image = document.createElement('img')
  image.style.cssText = 'display:block;width:60px;height:60px;object-fit:none'
  image.src = url
  picture.append(source, image)
  const renderer = api.createRenderer({ skipFonts: true, pixelRatio: 1 })
  document.body.append(picture)
  try {
    await image.decode()
    expect(image.currentSrc).toBe(url)
    expect(image.naturalWidth).toBe(20)

    const capture = await renderer.capture(picture)
    try {
      const { width, height, data } = await capture.toImageData()
      expect([width, height]).toEqual([60, 60])
      const pixel = (x: number, y: number) => {
        const offset = 4 * (y * width + x)
        return Array.from(data.subarray(offset, offset + 4))
      }
      expect(pixel(20, 30)).toEqual([0, 0, 255, 255])
      expect(pixel(39, 30)).toEqual([0, 0, 255, 255])
      expect(pixel(19, 30)).toEqual([255, 255, 255, 255])
      expect(pixel(40, 30)).toEqual([255, 255, 255, 255])
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    picture.remove()
  }
})
