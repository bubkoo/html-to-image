import { expect, test, vi } from 'vitest'
import * as api from '../../src'
import { blobToDataURL } from '../../src/resource-loader'

test('selects a font when a URL contains closing parentheses', async () => {
  const fixture = '/test/browser/fixtures/font-source-list.mjs'
  const { checkFontSourceList } = await import(/* @vite-ignore */ fixture)
  expect(await checkFontSourceList(api)).toBe(true)
})

test('keeps a preferred trailing variable source and its tech qualifier', async () => {
  const fixture = '/test/browser/fixtures/font-source-list.mjs'
  const { checkVariationSource } = await import(/* @vite-ignore */ fixture)
  expect(await checkVariationSource(api)).toBe(true)
})

test('keeps all required technologies on a preferred variable font', async () => {
  const fixture = '/test/browser/fixtures/font-source-list.mjs'
  const { checkVariationSource } = await import(/* @vite-ignore */ fixture)
  expect(await checkVariationSource(api, true)).toBe(true)
})

test('keeps the previous selection if one required technology is unsupported', async () => {
  const style = document.createElement('style')
  const root = document.createElement('div')
  root.style.fontFamily = 'SeveralTechnologies'
  style.textContent = `@font-face {font-family: SeveralTechnologies; src:
    url("/test/browser/fixtures/font-metrics.ttf") format("opentype"),
    url("/test/browser/fixtures/font-variable-settings.ttf") format("truetype") tech(variations, features-opentype)}`
  document.head.append(style)
  const probe = vi.spyOn(CSS, 'supports').mockReturnValue(false)
  try {
    const read = () =>
      api.getFontEmbedCSS(root, { preferredFontFormat: 'truetype' })
    const original = await read()
    // Browsers can serialize the same list in a different order.
    const check = async (unsupported: string) => {
      probe.mockImplementation((query) => query !== `font-tech(${unsupported})`)
      expect(await read()).toBe(original)
      expect(probe).toHaveBeenCalledWith(`font-tech(${unsupported})`)
    }
    await check('features-opentype')
    await check('variations')
  } finally {
    probe.mockRestore()
    style.remove()
  }
})

test('keeps a fallback when a leading variable font cannot be decoded', async () => {
  const sheet = document.createElement('style')
  const root = document.createElement('div')
  const family = 'FirstVariable'
  root.style.cssText = `width:20px;height:20px;font:20px/20px ${family};background:white;color:red`
  root.textContent = 'A'
  sheet.textContent = `@font-face {font-family: ${family}; src:
    url("/test/browser/fixtures/font-variable-settings.ttf") format("truetype") tech(variations),
    url("/test/browser/fixtures/font-metrics.ttf") format("opentype")}`
  document.head.append(sheet)
  document.body.append(root)
  try {
    const calls: string[] = []
    const result = await api.toImageData(root, {
      pixelRatio: 1,
      preferredFontFormat: 'truetype',
      resources: {
        resolve({ kind, url }) {
          if (kind !== 'font') return undefined
          calls.push(new URL(url).pathname)
          return calls.length === 1
            ? new Blob(['invalid'], { type: 'font/ttf' })
            : undefined
        },
      },
    })
    expect(calls).toEqual([
      '/test/browser/fixtures/font-variable-settings.ttf',
      '/test/browser/fixtures/font-metrics.ttf',
    ])
    const offset = (8 * result.width + 12) * 4
    expect(Array.from(result.data.slice(offset, offset + 4))).toEqual([
      255, 0, 0, 255,
    ])
  } finally {
    root.remove()
    sheet.remove()
  }
})

test('uses the same font requests if the technology check throws', async () => {
  const root = document.createElement('div')
  root.style.fontFamily = 'GuardedVariable'
  const style = document.createElement('style')
  style.textContent = String.raw`@font-face {font-family: GuardedVariable; src:
    url("/test/browser/fixtures/font-metrics.ttf?v=x,y;z\"a") format("opentype"),
    url("/test/browser/fixtures/font-variable-settings.ttf") format("truetype") tech(variations)}`
  document.head.append(style)
  const calls: string[] = []
  const read = () =>
    api.getFontEmbedCSS(root, {
      preferredFontFormat: 'truetype',
      resources: {
        resolve({ kind, url }) {
          if (kind === 'font') calls.push(new URL(url).pathname)
          return undefined
        },
      },
    })
  const probe = vi.spyOn(CSS, 'supports').mockReturnValue(false)
  try {
    const original = await read()
    probe.mockImplementation(() => {
      throw new Error('Feature checks unavailable')
    })
    expect(await read()).toBe(original)
    expect(probe).toHaveBeenCalledWith('font-tech(variations)')
    expect(calls).toEqual(
      Array(2).fill('/test/browser/fixtures/font-variable-settings.ttf'),
    )
  } finally {
    probe.mockRestore()
    style.remove()
  }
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
