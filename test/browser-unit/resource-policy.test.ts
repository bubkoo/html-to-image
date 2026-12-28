import { expect, test, vi } from 'vitest'
import * as api from '../../src'
import { embedResources } from '../../src/embed-resources'
import { CaptureTask } from '../../src/task'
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

test('a repeated missing background retries on the next capture', async () => {
  const fixture = await import(/* @vite-ignore */ moduleURL)
  expect(await fixture.checkRepeatedBackground(api)).toEqual({
    statuses: [404, 404],
    pixels: ['0,255,0,255', '0,255,0,255'],
  })
})

test('a repeated font URL is read once and keeps each source', async () => {
  const style = document.createElement('style')
  const node = document.createElement('div')
  node.style.fontFamily = 'RepeatURL'
  style.textContent =
    '@font-face{font-family:RepeatURL;src:url("/repeat.ttf") format("truetype"),url("/repeat.ttf")}'
  document.head.append(style)
  try {
    const fetch = vi.spyOn(window, 'fetch').mockImplementation(
      async () =>
        new Response(Uint8Array.of(1, 2, 3), {
          headers: { 'Content-Type': 'font/ttf' },
        }),
    )
    const read = vi.spyOn(FileReader.prototype, 'readAsDataURL')
    const css = await api.getFontEmbedCSS(node)
    expect(css.match(/base64,AQID/g)).toHaveLength(2)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(read).toHaveBeenCalledTimes(1)
  } finally {
    style.remove()
  }
})

test('a failed CSS URL can be retried by a different declaration', async () => {
  const fetch = vi
    .spyOn(window, 'fetch')
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(Uint8Array.of(1, 2, 3)))
  const options = {}
  const task = new CaptureTask(options)
  try {
    const url = 'url("asset:missing.png")'
    expect(await embedResources(url + ', ' + url, null, options)).toBe(
      'url(""), url("")',
    )
    expect(await embedResources(url, null, options)).toContain('base64,AQID')
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(task.diagnostics).toHaveLength(1)
  } finally {
    task.dispose()
  }
})

test.each(['resolver', 'plugin', 'observer'])(
  'keeps repeated CSS failures observable to a %s',
  async (kind) => {
    vi.spyOn(window, 'fetch').mockImplementation(
      async () => new Response(null, { status: 404 }),
    )
    let calls = 0
    const error = new Error('second attempt')
    const visit = () => {
      calls += 1
      if (calls === 2) throw error
      return undefined
    }
    const options =
      kind === 'resolver'
        ? { resources: { resolve: visit } }
        : kind === 'plugin'
          ? { plugins: [{ name: 'visit', resolveResource: visit }] }
          : { onEvent: visit }
    const task = new CaptureTask(options)
    try {
      const result = embedResources('url(a.png), url(a.png)', null, options)
      if (kind === 'observer') await expect(result).rejects.toBe(error)
      else await expect(result).rejects.toMatchObject({ cause: error })
      expect(calls).toBe(2)
    } finally {
      task.dispose()
    }
  },
)

test('preserves legacy query aliases, URL placeholders and POST retries', async () => {
  const fetch = vi.spyOn(window, 'fetch')
  const url = 'url("asset:a.png?x")'
  const css = url + ', ' + url
  const check = async (options: api.Options, value = css) => {
    fetch
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(Uint8Array.of(1, 2, 3)))
    const task = new CaptureTask(options)
    try {
      const result = await embedResources(value, null, options)
      expect(fetch).toHaveBeenCalledTimes(2)
      expect(fetch.mock.calls[1][0]).toBe('asset:a.png?x')
      return result
    } finally {
      fetch.mockClear()
      task.dispose()
    }
  }
  expect(await check({ fetchRequestInit: { method: 'POST' } })).toBe(
    'url(""), url("")',
  )
  expect(await check({ imagePlaceholder: 'asset:a.png?x' })).toContain(
    'base64,AQID',
  )
  expect(
    await check({ includeQueryParams: false }, css + ', url("asset:a.png?y")'),
  ).toContain('base64,AQID')
})

test('a fetchRequestInit function chooses options for each resource request', async () => {
  const fetch = vi
    .spyOn(window, 'fetch')
    .mockImplementation(async () => new Response(Uint8Array.of(1, 2, 3)))
  const requests: api.ResourceRequest[] = []
  const options: api.Options = {
    fetchRequestInit: (request) => {
      requests.push(request)
      return request.url.includes('private')
        ? { credentials: 'include', headers: { 'X-Policy': 'private' } }
        : undefined
    },
  }
  const task = new CaptureTask(options)
  try {
    const css = await embedResources(
      'url("asset:private.png"), url("asset:public.woff2")',
      null,
      options,
      'font',
    )
    expect(css).toContain('base64,AQID')
    expect(requests.map(({ url, kind }) => [url, kind])).toEqual([
      ['asset:private.png', 'font'],
      ['asset:public.woff2', 'font'],
    ])
    expect(requests.every(Object.isFrozen)).toBe(true)
    const init = (url: string) =>
      fetch.mock.calls.find(([input]) => input === url)![1]!
    expect(init('asset:private.png').credentials).toBe('include')
    expect(new Headers(init('asset:private.png').headers).get('X-Policy')).toBe(
      'private',
    )
    expect(init('asset:public.woff2').credentials).toBeUndefined()
    expect(init('asset:public.woff2').signal).toBeInstanceOf(AbortSignal)
  } finally {
    task.dispose()
  }
})

test('a throwing fetchRequestInit function rejects the capture like a resolver', async () => {
  const fetch = vi
    .spyOn(window, 'fetch')
    .mockImplementation(async () => new Response(Uint8Array.of(1, 2, 3)))
  const root = document.createElement('div')
  root.style.cssText =
    'width:10px;height:10px;background-image:url("asset:throws.png")'
  document.body.append(root)
  const error = new Error('request policy failed')
  const diagnostics: api.CaptureDiagnostic[] = []
  try {
    const capture = api.toSvg(root, {
      fetchRequestInit: () => {
        throw error
      },
      onEvent: (event) => {
        if (event.type === 'warning') diagnostics.push(event.diagnostic)
      },
    })
    await expect(capture).rejects.toThrow('Custom resource resolver failed')
    await expect(capture).rejects.toHaveProperty('cause', error)
    expect(diagnostics).toMatchObject([
      {
        code: 'resource-error',
        resource: 'asset:throws.png',
        kind: 'image',
        reason: 'resolver',
        fallback: 'reject',
      },
    ])
    expect(fetch).not.toHaveBeenCalled()
  } finally {
    root.remove()
  }
})

test('a renderer fetchRequestInit function applies to each capture until overridden', async () => {
  const fetch = vi
    .spyOn(window, 'fetch')
    .mockImplementation(async () => new Response(Uint8Array.of(1, 2, 3)))
  const root = document.createElement('div')
  root.style.cssText =
    'width:10px;height:10px;background-image:url("asset:renderer.png")'
  document.body.append(root)
  const urls: string[] = []
  const renderer = api.createRenderer({
    fetchRequestInit: ({ url }) => {
      urls.push(url)
      return { headers: { 'X-Policy': 'renderer' } }
    },
  })
  const header = () =>
    new Headers(fetch.mock.calls.at(-1)![1]!.headers).get('X-Policy')
  try {
    await renderer.toSvg(root)
    expect(header()).toBe('renderer')
    await renderer.toSvg(root)
    expect(header()).toBe('renderer')
    expect(urls).toEqual(['asset:renderer.png', 'asset:renderer.png'])
    await renderer.toSvg(root, {
      fetchRequestInit: { headers: { 'X-Policy': 'call' } },
    })
    expect(header()).toBe('call')
    expect(urls).toHaveLength(2)
  } finally {
    renderer.dispose()
    root.remove()
  }
})

test('a fetchRequestInit function applies a per-URL credential policy over HTTP', async () => {
  const fixture = await import(/* @vite-ignore */ moduleURL)
  expect(await fixture.checkResourceRequestInit(api)).toMatchObject({
    negativeControl: true,
    privateCredential: true,
    publicCredential: false,
    font: true,
    publicImage: true,
    sourceUnchanged: true,
  })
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
