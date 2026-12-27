import { expect, test, vi } from 'vitest'
import { commands } from 'vitest/browser'
import { createRenderer } from '../../src'
import { ResourceLoader } from '../../src/resource-loader'

test.each(['', '&%5FhtmlToImage=a%20b&_htmlToImage=two'])(
  'cache busting preserves unrelated query fields across redirects with caller fields %s',
  async (caller) => {
    const query = 'q=a%20b~&flag&v=x&v=y&empty=&path=%2f'
    const suffix = caller ? '&tail=~' : ''
    const url = 'https://example.test/a?' + query + caller + suffix + '#icon'
    const loader = new ResourceLoader(
      { cacheBust: true },
      { signal: new AbortController().signal },
    )
    const fetch = vi
      .spyOn(window, 'fetch')
      .mockImplementation(async (input) => {
        const response = new Response('image')
        return Object.defineProperty(response, 'url', {
          value: String(input).replace('/a?', '/b?more=~&'),
        })
      })
    await loader.load(url, 'image')
    const request = String(fetch.mock.calls[0][0])
    expect(request.split('&_htmlToImage=')[0]).toBe(
      'https://example.test/a?' + query,
    )
    expect(request.replace(/&_htmlToImage=\d+/, '')).toBe(
      'https://example.test/a?' + query + suffix,
    )
    expect(request).toMatch(/&_htmlToImage=\d+/)
    expect(loader.responseURL(url, 'image')).toBe(
      'https://example.test/b?more=~&' + query + caller + suffix,
    )
  },
)

test.each(['img', 'background'])(
  'cache busting fetches an unchanged Blob URL for %s',
  async (kind) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 16
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'blue'
    ctx.fillRect(0, 0, 16, 16)
    const url = URL.createObjectURL(
      await (await fetch(canvas.toDataURL())).blob(),
    )
    const root = document.createElement('div')
    root.style.cssText = 'width:16px;height:16px'
    const image = new Image()
    if (kind === 'img') {
      image.src = url
      image.style.display = 'block'
      root.append(image)
    } else root.style.backgroundImage = 'url(' + url + ')'
    const renderer = createRenderer({
      pixelRatio: 1,
      skipFonts: true,
      cacheBust: true,
    })
    const calls = vi.spyOn(window, 'fetch')
    document.body.append(root)
    try {
      if (kind === 'img') await image.decode()
      const capture = await renderer.capture(root)
      try {
        root.remove()
        URL.revokeObjectURL(url)
        const { data, width, height } = await capture.toImageData()
        expect([width, height]).toEqual([16, 16])
        expect(data.every((c, i) => c === (i % 4 < 2 ? 0 : 255))).toBe(true)
        expect(
          calls.mock.calls
            .map(([key]) => String(key))
            .filter((key) => key.startsWith(url)),
        ).toEqual([url])
      } finally {
        capture.dispose()
      }
    } finally {
      calls.mockRestore()
      root.remove()
      URL.revokeObjectURL(url)
      renderer.dispose()
    }
  },
)

test('cache busting preserves native cross-file Blob use paint', async () => {
  const ns = 'http://www.w3.org/2000/svg'
  const svgURL = (body: string) =>
    URL.createObjectURL(
      new Blob([`<svg xmlns="${ns}">${body}</svg>`], { type: 'image/svg+xml' }),
    )
  const leaf = svgURL('<rect id="leaf" width="16" height="16" fill="lime"/>')
  const host = svgURL(
    `<g id="host"><rect width="16" height="16" fill="blue"/><use x="16" href="${leaf}#leaf"/></g>`,
  )
  const root = document.createElementNS(ns, 'svg')
  root.id = 'cache-bust-blob-use'
  root.style.cssText = 'display:block;width:48px;height:16px'
  root.innerHTML = `<rect width="48" height="16" fill="white"/><use href="${leaf}#leaf"/><use x="16" href="${host}#host"/>`
  document.body.append(root)
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    cacheBust: true,
  })
  try {
    const uses = Array.from(root.querySelectorAll('use'))
    await vi.waitFor(() => {
      expect(uses[0].getBBox().width).toBe(16)
      expect(uses[1].getBBox().width).toBeGreaterThanOrEqual(16)
    })
    const native = new Image()
    native.src =
      'data:image/png;base64,' +
      (await commands.screenshotScrollSource('#' + root.id))
    await native.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 48
    canvas.height = 16
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(native, 0, 0)
    const expected = ctx.getImageData(0, 0, 48, 16)
    const capture = await renderer.capture(root)
    try {
      root.remove()
      URL.revokeObjectURL(leaf)
      URL.revokeObjectURL(host)
      const { data, width, height } = await capture.toImageData()
      expect([width, height]).toEqual([48, 16])
      expect(data.findIndex((c, i) => c !== expected.data[i])).toBe(-1)
    } finally {
      capture.dispose()
    }
  } finally {
    root.remove()
    URL.revokeObjectURL(host)
    URL.revokeObjectURL(leaf)
    renderer.dispose()
  }
})
