import { expect, test, vi } from 'vitest'
import { getFontEmbedCSS } from '../../src'
import { blobToDataURL, ResourceLoader } from '../../src/resource-loader'

test.each([false, true])(
  'redirect metadata keeps semantic URLs and cached identity with cacheBust=%s',
  async (cacheBust) => {
    const base = new URL(
      '/test/browser/svg-response-url/' + crypto.randomUUID() + '/',
      location.href,
    )
    const url = new URL(
      'chain.svg?token=original&_htmlToImage=caller#icon',
      base,
    ).href
    const expected = new URL(
      'assets/sprite.svg?token=original&_htmlToImage=caller',
      base,
    ).href
    const loader = new ResourceLoader(
      { cacheBust },
      { signal: new AbortController().signal },
    )
    expect(loader.responseURL(url, 'image', 'image/svg+xml')).toBe(url)
    const first = loader.load(url, 'image', 'image/svg+xml')
    expect(loader.load(url, 'image', 'image/svg+xml')).toBe(first)
    const blob = await first
    expect(await blob.text()).toContain('stop-color="green"')
    expect(loader.responseURL(url, 'image', 'image/svg+xml')).toBe(expected)
    expect(loader.responseURL(url, 'stylesheet', 'text/css')).toBe(url)
    loader.clear()
    expect(loader.responseURL(url, 'image', 'image/svg+xml')).toBe(url)
    expect(loader.load(url, 'image', 'image/svg+xml')).not.toBe(first)
    await loader.load(url, 'image', 'image/svg+xml')
    loader.clear()
  },
)

test('custom resolvers sharing a Blob retain each requested base', async () => {
  const blob = new Blob(['<svg/>'], { type: 'image/svg+xml' })
  const resolver = vi.fn(() => blob)
  const loader = new ResourceLoader(
    { resources: { resolve: resolver } },
    { signal: new AbortController().signal },
  )
  const first = 'https://custom.invalid/one/source.svg',
    second = 'https://custom.invalid/two/source.svg'
  expect(await loader.load(first, 'image')).toBe(blob)
  expect(await loader.load(second, 'image')).toBe(blob)
  expect(loader.isCustomResponse(first, 'image')).toBe(true)
  expect(loader.isCustomResponse(second, 'image')).toBe(true)
  expect(loader.isCustomResponse(first, 'stylesheet')).toBe(false)
  expect(loader.responseURL(first, 'image')).toBe(first)
  expect(loader.responseURL(second, 'image')).toBe(second)
  expect(resolver).toHaveBeenCalledTimes(2)
  loader.clear()
  expect(loader.isCustomResponse(first, 'image')).toBe(false)
})

test('query-omitting legacy cache keeps metadata with the bytes actually reused', async () => {
  const base = new URL(
    '/test/browser/svg-response-url/' + crypto.randomUUID() + '/',
    location.href,
  )
  const first = new URL('entry.svg?token=one', base).href,
    second = new URL('entry.svg?token=two', base).href
  const loader = new ResourceLoader(
    { includeQueryParams: false },
    { signal: new AbortController().signal },
  )
  const pending = loader.load(first, 'image')
  expect(loader.load(second, 'image')).toBe(pending)
  await pending
  expect(loader.responseURL(second, 'image')).toBe(
    new URL('assets/sprite.svg?token=one', base).href,
  )
  loader.clear()
})

test.each(['resolver', 'plugin'])(
  'query omission preserves the fragment passed to each %s',
  async (kind) => {
    const resolve = vi.fn(({ url }: { url: string }) => new Blob([url]))
    const loader = new ResourceLoader(
      {
        includeQueryParams: false,
        ...(kind === 'resolver'
          ? { resources: { resolve } }
          : { plugins: [{ name: 'swatches', resolveResource: resolve }] }),
      },
      { signal: new AbortController().signal },
    )
    const base = 'https://assets.invalid/pixel'
    const first = base + '?v=1#red'
    const urls = [
      first,
      base + '?v=2#blue',
      base + '?v=3#red',
      base + '#red?one',
      base + '#red?two',
      base + '#red',
    ]
    const pending = urls.map((url) => loader.load(url, 'image'))
    expect(pending[2]).toBe(pending[0])
    expect(pending[5]).toBe(pending[0])
    const expected = [first, urls[1], first, urls[3], urls[4], first]
    const blobs = await Promise.all(pending)
    expect(await Promise.all(blobs.map((blob) => blob.text()))).toEqual(
      expected,
    )
    expect(urls.map((url) => loader.responseURL(url, 'image'))).toEqual(
      expected,
    )
    expect(resolve).toHaveBeenCalledTimes(4)
    loader.clear()
  },
)

test('clearing an in-flight fetch does not restore stale response metadata', async () => {
  let release!: (response: Response) => void
  const response = new Response('<svg/>', {
    headers: { 'Content-Type': 'image/svg+xml' },
  })
  Object.defineProperty(response, 'url', {
    value: 'https://final.invalid/assets/source.svg',
  })
  vi.spyOn(window, 'fetch').mockImplementation(
    () =>
      new Promise((resolve) => {
        release = resolve
      }),
  )
  const url = 'https://requested.invalid/source.svg'
  const loader = new ResourceLoader(
    {},
    { signal: new AbortController().signal },
  )
  const pending = loader.load(url, 'image')
  loader.clear()
  release(response)
  await pending
  expect(loader.responseURL(url, 'image')).toBe(url)
})

test('failed HTTP loads leave no response base and remain retryable', async () => {
  const url = new URL(
    '/test/browser/svg-response-url/' + crypto.randomUUID() + '/missing.svg',
    location.href,
  ).href
  const loader = new ResourceLoader(
    {},
    { signal: new AbortController().signal },
  )
  const first = loader.load(url, 'image')
  await expect(first).rejects.toThrow(/404/)
  expect(loader.responseURL(url, 'image')).toBe(url)
  const second = loader.load(url, 'image')
  expect(second).not.toBe(first)
  await expect(second).rejects.toThrow(/404/)
  loader.clear()
})

test('clearing a pending custom result does not restore its provenance', async () => {
  let release!: (blob: Blob) => void
  const loader = new ResourceLoader(
    {
      resources: {
        resolve: () =>
          new Promise<Blob>((resolve) => {
            release = resolve
          }),
      },
    },
    { signal: new AbortController().signal },
  )
  const url = 'https://custom.invalid/late.svg',
    pending = loader.load(url, 'image')
  await Promise.resolve()
  loader.clear()
  release(new Blob(['<svg/>']))
  await pending
  expect(loader.isCustomResponse(url, 'image')).toBe(false)
})

test.each([true, false])(
  'font GETs share inferred hints but preserve each untyped fallback with includeQueryParams=%s',
  async (includeQueryParams) => {
    const bytes = Uint8Array.of(1, 2, 3)
    const fetch = vi
      .spyOn(window, 'fetch')
      .mockImplementation(async () => new Response(bytes))
    const style = document.createElement('style')
    style.textContent = ['', '#bold', '#italic.woff2', '?v=1#bold']
      .map(
        (suffix, i) =>
          `@font-face{font-family:HintBatch;font-weight:${100 * (i + 1)};src:url("/face.ttf${suffix}")}`,
      )
      .join('')
    const node = document.createElement('div')
    node.style.fontFamily = 'HintBatch'
    document.head.append(style)
    try {
      const css = await getFontEmbedCSS(node, { includeQueryParams })
      expect(fetch).toHaveBeenCalledTimes(includeQueryParams ? 2 : 1)
      expect(css.match(/base64,/g)).toHaveLength(4)
      expect(css).toContain('data:application/font-truetype;base64,AQID')
      expect(css).toContain('data:application/font-woff;base64,AQID')
      expect(css).toContain(await blobToDataURL(new Blob([bytes])))
    } finally {
      style.remove()
    }
  },
)

test('explicit font MIME hints still distinguish shared GETs', async () => {
  const fetch = vi
    .spyOn(window, 'fetch')
    .mockImplementation(async () => new Response('font'))
  const loader = new ResourceLoader(
    {},
    { signal: new AbortController().signal },
  )
  const base = 'https://example.test/file.ttf'
  const url = base + '#italic.woff2'
  const woff = loader.load(url, 'font', 'application/font-woff')
  const ttf = loader.load(url, 'font', 'application/font-truetype')
  expect(woff).not.toBe(ttf)
  expect(loader.load(base + '#bold', 'font', 'application/font-woff')).toBe(
    woff,
  )
  await Promise.all([woff, ttf])
  expect(fetch).toHaveBeenCalledTimes(2)
  loader.clear()
})

test('default font GET shares fragment variants within one capture only', async () => {
  const fetch = vi
    .spyOn(window, 'fetch')
    .mockImplementation(async () => new Response('font'))
  const loader = new ResourceLoader(
    {},
    { signal: new AbortController().signal },
  )
  const url = 'https://example.test/font.ttf?v=1'
  const first = loader.load(url + '#regular', 'font')
  expect(loader.load(url + '#bold', 'font')).toBe(first)
  await first
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(loader.responseURL(url + '#bold', 'font')).toBe(url)
  await loader.load(url + '2#regular', 'font')
  await loader.load(url + '#regular', 'image')
  await loader.load(url + '#bold', 'image')
  expect(fetch).toHaveBeenCalledTimes(4)
  loader.clear()
  await loader.load(url + '#regular', 'font')
  expect(fetch).toHaveBeenCalledTimes(5)
})

test.each(['plugin', 'resolver'])(
  'font fragment identity reaches each %s',
  async (kind) => {
    const resolve = vi.fn(({ url }: { url: string }) => new Blob([url]))
    const loader = new ResourceLoader(
      kind === 'resolver'
        ? { resources: { resolve } }
        : { plugins: [{ name: 'faces', resolveResource: resolve }] },
      { signal: new AbortController().signal },
    )
    const base = 'https://example.test/font.ttf#'
    const a = await loader.load(base + 'A', 'font')
    const b = await loader.load(base + 'B', 'font')
    expect(await a.text()).toBe(base + 'A')
    expect(await b.text()).toBe(base + 'B')
    expect(resolve).toHaveBeenCalledTimes(2)
  },
)

test('non-GET font requests and failed fetches do not share results', async () => {
  const fetch = vi
    .spyOn(window, 'fetch')
    .mockImplementation(async () => new Response('font'))
  const context = { signal: new AbortController().signal }
  const loader = new ResourceLoader(
    { fetchRequestInit: { method: 'POST' } },
    context,
  )
  const url = 'https://example.test/font.ttf#'
  await loader.load(url + '1', 'font')
  await loader.load(url + '2', 'font')
  expect(fetch).toHaveBeenCalledTimes(2)
  const retry = new ResourceLoader({}, context)
  fetch.mockResolvedValueOnce(new Response(null, { status: 503 }))
  await expect(retry.load(url + '1', 'font')).rejects.toThrow(/503/)
  await retry.load(url + '2', 'font')
  expect(fetch).toHaveBeenCalledTimes(4)
})
