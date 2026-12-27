import { expect, test } from 'vitest'
import * as api from '../../src'
import { resourceToDataURL } from '../../src/dataurl'

test.each([false, true])(
  'preserves SVG view fragments in image and CSS URLs (blob=%s)',
  async (useBlob) => {
    const url = '/test/browser/fixtures/image-views.mjs'
    const { checkImageViews } = await import(/* @vite-ignore */ url)
    expect(await checkImageViews(api, useBlob)).toBe(true)
  },
)

test('image replacements own their fragment, while a delegating resolver keeps the requested view', async () => {
  const url = new URL(
    '/test/browser/fixtures/image-views.svg#right',
    location.href,
  ).href
  const blob = await (await fetch(url)).blob()
  const external = await resourceToDataURL(url, undefined, {
    resources: { resolve: () => undefined },
  })
  expect(external).toMatch(/#right$/)
  const inline = external.slice(0, external.lastIndexOf('#'))
  expect(
    await resourceToDataURL(url, undefined, {
      resources: { resolve: () => blob },
    }),
  ).toBe(inline)
  expect(
    await resourceToDataURL(url, undefined, {
      plugins: [{ name: 'replacement', resolveResource: () => blob }],
    }),
  ).toBe(inline)
  const unavailable = URL.createObjectURL(blob)
  URL.revokeObjectURL(unavailable)
  const imagePlaceholder = inline + '#left'
  expect(
    await resourceToDataURL(unavailable + '#right', undefined, {
      imagePlaceholder,
    }),
  ).toBe(imagePlaceholder)
})

test.each(['chain.svg', 'sprite.svg?redirect=1'])(
  'leaves the fragment off a redirected SVG with an unknown final view (%s)',
  async (path) => {
    const url = new URL(
      '/test/browser/svg-response-url/' +
        crypto.randomUUID() +
        '/' +
        path +
        '#icon',
      location.href,
    ).href
    const inline = await resourceToDataURL(url, undefined, { cacheBust: true })
    expect(inline).toMatch(/^data:image\/svg\+xml/)
    expect(inline).not.toContain('#')
  },
)

test('keeps video posters independent of an image using the same URL', async () => {
  const url = new URL(
    '/test/browser/fixtures/image-views.svg#right',
    location.href,
  ).href
  const root = document.createElement('div')
  root.style.cssText = 'display:flex;width:32px;height:16px'
  root.innerHTML = `<video width="16" height="16" poster="${url}"></video><img width="16" height="16" src="${url}">`
  const requests: string[][] = []
  try {
    document.body.append(root)
    await root.querySelector('img')!.decode()
    const svg = await api.toSvg(root, {
      skipFonts: true,
      resources: {
        resolve({ kind, url: value }) {
          requests.push([kind, value])
          return undefined
        },
      },
    })
    const doc = new DOMParser().parseFromString(
      decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
      'image/svg+xml',
    )
    const images = Array.from(doc.querySelectorAll('img'), (img) =>
      img.getAttribute('src'),
    )
    expect(requests).toEqual([['image', url]])
    expect(images).toHaveLength(2)
    expect(images[0]).toMatch(/^data:image\/svg\+xml;[^#]+$/)
    expect(images[1]).toBe(images[0] + '#right')
  } finally {
    root.remove()
  }
})
