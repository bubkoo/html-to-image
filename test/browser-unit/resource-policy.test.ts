import { expect, test, vi } from 'vitest'
import * as api from '../../src'
import { blobToDataURL, ResourceLoader } from '../../src/resource-loader'

const moduleURL = '/test/browser/fixtures/resource-policy.mjs'

test.each([false, true])(
  'MIME hints exclude inherited properties with plugin=%s',
  async (plugin) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    expect(await fixture.checkMimeHints(api, plugin)).toEqual([
      '0,255,0,255',
      '0,255,0,255',
      '0,255,0,255',
      '0,0,255,255',
    ])
  },
)

test.each([false, true])(
  'image MIME parameters cannot truncate a data URL with plugin=%s',
  async (plugin) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    expect(await fixture.checkImageParameters(api, plugin)).toEqual([
      '0,255,0,255',
      '0,0,255,255',
    ])
  },
)

test('escapes image parameters after selecting the first media type', async () => {
  const type = 'image/svg+xml;charset=utf-8;name="a;Base64,b%2c#c", image/png'
  const blob = new Blob([Uint8Array.of(1, 2, 3)], { type })
  expect(await blobToDataURL(blob)).toBe(
    'data:image/svg+xml;charset=utf-8;name="a;base64%2cb%2c%23c";base64,AQID',
  )
  const custom = new Blob(['x'], { type: 'image/x#a;name=plain' })
  expect(await blobToDataURL(custom)).toBe(
    'data:image/x#a;name=plain;base64,eA==',
  )
})

test('HTTP resources deduplicate without clone preloads and expire with captures', async () => {
  const fixture = await import(/* @vite-ignore */ moduleURL)
  expect(await fixture.checkResourceCache(api)).toEqual({
    fetches: 3,
    nativeDuplicates: 0,
    disposed: true,
    rendererDisposed: true,
    sourceUnchanged: true,
  })
})

test('a reusable SVG snapshot releases its fetched image and font inputs', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'width:60px;height:20px;font:18px SnapshotInput'
  const image = '/test/resources/images/image.png'
  const font = '/test/browser/fixtures/font-metrics.ttf'
  root.innerHTML = `<img src="${image}" width="20" height="20"><img src="${image}" width="20" height="20"><span>A</span>`
  const style = document.createElement('style')
  style.textContent = `@font-face{font-family:SnapshotInput;src:url("${font}") format("truetype")}`
  document.head.append(style)
  document.body.append(root)
  const originalLoad = ResourceLoader.prototype.load
  const owners = new Set<ResourceLoader>()
  vi.spyOn(ResourceLoader.prototype, 'load').mockImplementation(function (
    this: ResourceLoader,
    ...args
  ) {
    owners.add(this)
    return Reflect.apply(originalLoad, this, args)
  })
  const entries = () =>
    [...owners].flatMap((owner) => [
      ...(Reflect.get(owner, 'pending') as Map<string, Promise<Blob>>).keys(),
    ])
  let atSerialization: string[] = []
  const renderer = api.createRenderer({
    pixelRatio: 1,
    onEvent(event) {
      if (event.type === 'stage' && event.stage === 'serialize')
        atSerialization = entries()
    },
  })
  try {
    const original = root.outerHTML
    const capture = await renderer.capture(root)
    expect(owners.size).toBe(1)
    expect(atSerialization).toHaveLength(2)
    expect(atSerialization.some((key) => key.includes(image))).toBe(true)
    expect(atSerialization.some((key) => key.includes(font))).toBe(true)
    expect(entries()).toEqual([])
    const svg = decodeURIComponent(await capture.toSvg())
    expect(svg).toContain('data:image/png;base64,')
    expect(svg).toMatch(/data:(?:font\/ttf|application\/[^;]+);base64,/)
    expect((await capture.toImageData()).width).toBe(60)
    expect(root.outerHTML).toBe(original)
    capture.dispose()
    await expect(capture.toSvg()).rejects.toThrow(/disposed/)
  } finally {
    renderer.dispose()
    root.remove()
    style.remove()
  }
})

test('fetchRequestInit no-cache revalidates the real HTTP cache', async () => {
  const fixture = await import(/* @vite-ignore */ moduleURL)
  expect(await fixture.checkNativeCachePolicy(api)).toEqual({
    revalidated: 'blue',
    requestRevalidated: true,
  })
})

test('relative styles, clone transforms and iframe resources keep source URL context and errors', async () => {
  const fixture = await import(/* @vite-ignore */ moduleURL)
  expect(await fixture.checkRelativeCloneAssets(api)).toEqual({
    relativeBackground: true,
    insertedImage: true,
    iframeImage: true,
    originalError: true,
    sourceUnchanged: true,
  })
})

test('a malformed SVG image URL still reaches clone-only image recovery', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'width:20px;height:20px;background:green'
  root.innerHTML =
    '<svg width="20" height="20"><image href="http://[" width="20" height="20"/></svg>'
  document.body.append(root)
  const source = root.querySelector('image')!
  let handled: SVGImageElement | undefined
  try {
    const image = await api.toImageData(root, {
      skipFonts: true,
      pixelRatio: 1,
      onImageErrorHandler: function () {
        handled = this as unknown as SVGImageElement
        handled.remove()
      },
    })
    expect(
      Array.from(
        image.data.slice(
          4 * (10 * image.width + 10),
          4 * (10 * image.width + 10) + 4,
        ),
      ),
    ).toEqual([0, 128, 0, 255])
    expect(handled).toBeDefined()
    expect(handled).not.toBe(source)
    expect(root.querySelector('image')).toBe(source)
    expect(source.getAttribute('href')).toBe('http://[')
  } finally {
    root.remove()
  }
})
