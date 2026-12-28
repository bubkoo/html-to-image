import { expect, test } from 'vitest'
import * as api from '../../src'

test('freezes external SVG in both UTF-16 byte orders and UTF-8', async () => {
  const fixture = '/test/browser/fixtures/svg-document-encoding.mjs'
  const { checkSVGDocumentEncoding } = await import(/* @vite-ignore */ fixture)
  expect(await checkSVGDocumentEncoding(api)).toBe(true)
})

test.each([
  { name: 'truncated UTF-16', bytes: [0xff, 0xfe, 0x3c] },
  { name: 'invalid UTF-8 without a BOM', bytes: [0xff, 0xff, 0x3c] },
])('preserves the external reference for $name', async ({ bytes }) => {
  const host = document.createElement('div')
  host.style.cssText = 'width:8px;height:8px'
  host.innerHTML = '<svg width="8" height="8"><use/></svg>'
  document.body.appendChild(host)
  const warnings: api.CaptureDiagnostic[] = []
  const href = new URL('/broken.svg#icon', location.href).href
  try {
    const svg = await api.toSvg(host, {
      skipFonts: true,
      onClone: ({ root }) => {
        root.querySelector('use')!.setAttribute('href', href)
      },
      resources: {
        resolve: () => new Blob([new Uint8Array(bytes)]),
      },
      onEvent: (event) => {
        if (event.type === 'warning') warnings.push(event.diagnostic)
      },
    })
    expect(decodeURIComponent(svg.split(',')[1])).toContain(href)
    expect(warnings).toEqual([
      expect.objectContaining({ kind: 'image', fallback: 'preserve' }),
    ])
  } finally {
    host.remove()
  }
})
