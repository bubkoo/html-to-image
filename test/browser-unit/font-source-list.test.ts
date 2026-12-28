import { expect, test } from 'vitest'
import * as api from '../../src'
import { blobToDataURL } from '../../src/resource-loader'

test('selects a font when a URL contains closing parentheses', async () => {
  const fixture = '/test/browser/fixtures/font-source-list.mjs'
  const { checkFontSourceList } = await import(/* @vite-ignore */ fixture)
  expect(await checkFontSourceList(api)).toBe(true)
})

test('ignores a missing font source and keeps ordinary format selection', async () => {
  const style = document.createElement('style')
  style.textContent = `
    @font-face { font-family: NoSource; font-weight: 700; }
    @font-face {
      font-family: Ordinary;
      src: url("/test/browser/fixtures/font-metrics.ttf") format("truetype");
    }
  `
  const root = document.createElement('div')
  root.style.fontFamily = 'NoSource, Ordinary'
  document.head.append(style)
  document.body.append(root)
  try {
    const calls: string[] = []
    const resources: api.ResourceOptions = {
      resolve({ kind }) {
        calls.push(kind)
        return undefined
      },
    }
    const absent = await api.getFontEmbedCSS(root, {
      preferredFontFormat: 'woff2',
      resources,
    })
    expect(calls).toEqual([])
    expect(absent).not.toContain('NoSource')
    expect(absent).not.toContain('url(')
    const present = await api.getFontEmbedCSS(root, {
      preferredFontFormat: 'truetype',
      resources,
    })
    expect(calls).toEqual(['font'])
    expect(present).not.toContain('NoSource')
    expect(present).toContain('data:font/ttf;base64,')
  } finally {
    root.remove()
    style.remove()
  }
})

test('a font preference leaves background image URLs intact', async () => {
  const pixel = document.createElement('canvas')
  pixel.width = pixel.height = 1
  const context = pixel.getContext('2d')!
  context.fillStyle = 'lime'
  context.fillRect(0, 0, 1, 1)
  const root = document.createElement('div')
  root.style.cssText = `width:1px;height:1px;background-image:url("${pixel.toDataURL()}")`
  document.body.append(root)
  try {
    const image = await api.toImageData(root, {
      pixelRatio: 1,
      skipFonts: true,
      preferredFontFormat: 'woff2',
    })
    expect(Array.from(image.data)).toEqual([0, 255, 0, 255])
  } finally {
    root.remove()
  }
})

test.each([
  ['font/ttf', 'font/ttf'],
  ['font/ttf; name="a,b"', 'font/ttf; name="a%2cb"'],
  ['font/ttf; name="a#b"', 'font/ttf; name="a%23b"'],
  ['font/ttf; name="a%2cb%23c"', 'font/ttf; name="a%2cb%23c"'],
  ['font/ttf; name="a,b#c", font/woff2', 'font/ttf; name="a%2cb%23c"'],
])('preserves font bytes with MIME type %s', async (type, expected) => {
  const url = await blobToDataURL(new Blob(['ABC'], { type }))
  expect(url).toBe(`data:${expected};base64,QUJD`)
})
