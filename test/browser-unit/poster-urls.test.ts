import { expect, test, vi } from 'vitest'
import { ResourceLoader } from '../../src/resource-loader'
import * as api from '../../src'

test.each([false, true])(
  'preserves inline video poster bytes (cacheBust=%s)',
  async (cacheBust) => {
    const path = '/test/browser/fixtures/poster-urls.mjs'
    const { checkPosterURLs } = await import(/* @vite-ignore */ path)
    expect(await checkPosterURLs(api, cacheBust)).toBe(true)
  },
)

test.each([false, true])(
  'preserves posters with an empty fragment (cacheBust=%s)',
  async (cacheBust) => {
    const path = '/test/browser/fixtures/poster-urls.mjs'
    const { checkPosterURLs } = await import(/* @vite-ignore */ path)
    expect(await checkPosterURLs(api, cacheBust, '#')).toBe(true)
  },
)

test.each([false, true])(
  'a cache-busted SVG document does not reuse inline poster bytes (poster first=%s)',
  async (first) => {
    const url =
      'data:image/svg+xml;base64,' +
      btoa(
        '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect id="tile" width="16" height="16" fill="blue"/></svg>',
      )
    const poster = `<video width="16" height="16" poster="${url}"></video>`
    const use = `<svg width="16" height="16"><use href="${url}#tile"/></svg>`
    const root = document.createElement('div')
    root.style.cssText = 'display:flex;width:48px;height:16px'
    root.innerHTML = first ? poster + poster + use : use + poster + poster
    const calls = vi.spyOn(window, 'fetch')
    try {
      document.body.append(root)
      await api.toSvg(root, { skipFonts: true, cacheBust: true })
      const inputs = calls.mock.calls
        .map(([input]) => String(input))
        .filter((input) => input.startsWith(url))
      expect(inputs.filter((input) => input === url)).toHaveLength(1)
      expect(
        inputs.filter((input) => input.startsWith(url + '?_htmlToImage=')),
      ).toHaveLength(1)
    } finally {
      calls.mockRestore()
      root.remove()
    }
  },
)

const inline = 'data:image/png;base64,YQ=='

test.each(['#tile', '#svgView(viewBox(0,0,8,16))', '##', '#?'])(
  'keeps the existing transport for a nonempty poster fragment %s',
  async (fragment) => {
    const calls = vi
      .spyOn(window, 'fetch')
      .mockResolvedValue(new Response('poster'))
    try {
      const loader = new ResourceLoader(
        { cacheBust: true },
        { signal: new AbortController().signal },
      )
      await loader.load(inline + fragment, 'poster')
      expect(calls).toHaveBeenCalledTimes(1)
      expect(String(calls.mock.calls[0][0])).toMatch(
        /^data:image\/png;base64,YQ==\?_htmlToImage=\d+$/,
      )
    } finally {
      calls.mockRestore()
    }
  },
)

test.each([false, true])(
  'keeps the empty fragment in shared resolver requests (poster first=%s)',
  async (first) => {
    const url = inline + '#'
    const resolve = vi.fn(() => undefined)
    const loader = new ResourceLoader(
      { cacheBust: true, resources: { resolve } },
      { signal: new AbortController().signal },
    )
    const a = loader.load(url, first ? 'poster' : 'image')
    const b = loader.load(url, first ? 'image' : 'poster')
    const poster = first ? a : b
    await expect(first ? b : a).rejects.toThrow()
    expect(await (await poster).text()).toBe('a')
    expect(resolve).toHaveBeenCalledTimes(1)
    expect(resolve).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'image', url }),
      expect.anything(),
    )
  },
)

test.each([false, true])(
  'a custom image shared with an inline poster resolves once (poster first=%s)',
  async (first) => {
    const provided = new Blob(['replacement'])
    const resolve = vi.fn(async () => undefined)
    const resolveResource = vi.fn(async (request: { kind: string }) =>
      request.kind === 'image' ? provided : undefined,
    )
    const loader = new ResourceLoader(
      {
        cacheBust: true,
        resources: { resolve },
        plugins: [{ name: 'replace', resolveResource }],
      },
      { signal: new AbortController().signal },
    )
    const a = loader.load(inline, first ? 'poster' : 'image')
    const b = loader.load(inline, first ? 'image' : 'poster')
    expect(await a).toBe(provided)
    expect(await b).toBe(provided)
    expect(loader.load(inline, 'image')).toBe(first ? b : a)
    expect(resolve).toHaveBeenCalledTimes(1)
    expect(resolveResource).toHaveBeenCalledTimes(1)
    expect(resolveResource.mock.calls[0][0]).toMatchObject({
      kind: 'image',
      url: inline,
    })
    expect(loader.isCustomResponse(inline, 'image')).toBe(true)
  },
)

test('a failed SVG document transport does not invalidate an inline poster', async () => {
  const resolve = vi.fn(() => undefined)
  const loader = new ResourceLoader(
    { cacheBust: true, resources: { resolve } },
    { signal: new AbortController().signal },
  )
  const svg = loader.load(inline, 'image')
  const poster = loader.load(inline, 'poster')
  await expect(svg).rejects.toThrow()
  expect(await (await poster).text()).toBe('a')
  expect(resolve).toHaveBeenCalledTimes(1)
})

test.each([false, true])(
  'shared inline resolver failure keeps its cause and does not poison later requests (abort=%s)',
  async (abort) => {
    const controller = new AbortController()
    const cause = new Error('interrupted')
    const warn = vi.fn()
    const resolve = vi.fn(() => {
      if (abort) controller.abort(cause)
      throw cause
    })
    const loader = new ResourceLoader(
      { cacheBust: true, resources: { resolve } },
      { signal: controller.signal },
      warn,
    )
    const rejected = await Promise.allSettled([
      loader.load(inline, 'poster'),
      loader.load(inline, 'image'),
    ])
    expect(resolve).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledTimes(abort ? 0 : 1)
    for (let i = 0; i < 2; i++) {
      const result = rejected[i]
      if (result.status !== 'rejected')
        throw new Error('Resolver should reject')
      expect(abort ? result.reason : result.reason.cause).toBe(cause)
    }
    if (!abort) {
      await expect(loader.load(inline, 'poster')).rejects.toThrow()
      expect(resolve).toHaveBeenCalledTimes(2)
    }
  },
)

test('an inline poster replacement owns the response URL with query omission', async () => {
  const resolve = vi.fn(({ url }: { url: string }) => new Blob([url]))
  const loader = new ResourceLoader(
    { cacheBust: true, includeQueryParams: false, resources: { resolve } },
    { signal: new AbortController().signal },
  )
  const a = inline + '?v=1'
  const b = inline + '?v=2'
  await loader.load(a, 'poster')
  expect(await (await loader.load(b, 'image')).text()).toBe(a)
  expect(loader.responseURL(b, 'image')).toBe(a)
  loader.clear()
  await loader.load(b, 'image')
  expect(loader.responseURL(b, 'image')).toBe(b)
  expect(resolve).toHaveBeenCalledTimes(2)
})

test('cancelling while awaiting a shared replacement preserves the reason', async () => {
  const controller = new AbortController()
  const reason = new Error('cancelled')
  const loader = new ResourceLoader(
    {
      cacheBust: true,
      resources: { resolve: () => new Blob(['replacement']) },
    },
    { signal: controller.signal },
  )
  await loader.load(inline, 'poster')
  const result = loader.load(inline, 'image')
  controller.abort(reason)
  await expect(result).rejects.toBe(reason)
})
