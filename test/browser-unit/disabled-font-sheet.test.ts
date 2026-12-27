import { expect, test } from 'vitest'
import * as api from '../../src'

const face =
  '@font-face{font-family:InactiveFont;src:url("/test/browser/fixtures/font-metrics.ttf") format("truetype")}'

test('keeps fallback pixels when a disabled font sheet is later re-enabled', async () => {
  const path = '/test/browser/fixtures/disabled-font-sheet.mjs'
  const { checkDisabledFontSheet } = await import(/* @vite-ignore */ path)
  expect(await checkDisabledFontSheet(api)).toBe(true)
})

test.each(['inline', 'adopted', 'shadow'])(
  'does not recreate disabled font rules from a %s sheet',
  async (kind) => {
    const root = document.createElement('div')
    const scope = kind === 'shadow' ? root.attachShadow({ mode: 'open' }) : root
    const text = document.createElement('span')
    text.style.fontFamily = 'InactiveFont, monospace'
    text.textContent = 'AAAA'
    scope.append(text)
    document.body.append(root)
    const adopted = [...document.adoptedStyleSheets]
    try {
      if (kind === 'adopted') {
        const sheet = new CSSStyleSheet()
        sheet.replaceSync(face)
        sheet.disabled = true
        document.adoptedStyleSheets = [...adopted, sheet]
      } else {
        const style = document.createElement('style')
        style.textContent = face
        scope.append(style)
        style.disabled = true
      }
      const options = {
        plugins: [{ name: 'no-transform' }],
        resources: {
          resolve() {
            throw new Error('Disabled sheet should not be requested')
          },
        },
      }
      expect(await api.getFontEmbedCSS(root, options)).toBe('')
      expect(await api.toPng(root, options)).toMatch(/^data:image\/png;/)
    } finally {
      if (kind === 'adopted') document.adoptedStyleSheets = adopted
      root.remove()
    }
  },
)

test('keeps active imported faces and stylesheet filter errors', async () => {
  const style = document.createElement('style')
  const text = document.createElement('div')
  text.style.fontFamily = 'InactiveFont, monospace'
  text.textContent = 'AAAA'
  const url = URL.createObjectURL(
    new Blob([face.replace('/test/', location.origin + '/test/')], {
      type: 'text/css',
    }),
  )
  style.textContent = `@import url("${url}");`
  try {
    const ready = new Promise<void>((resolve, reject) => {
      style.onload = () => resolve()
      style.onerror = () => reject(new Error('Missing imported font sheet'))
    })
    document.body.append(style, text)
    await ready
    const sheet = style.sheet!
    const child = (sheet.cssRules[0] as CSSImportRule).styleSheet!
    child.disabled = true
    expect(await api.getFontEmbedCSS(text)).toContain('data:')
    sheet.disabled = true
    expect(await api.getFontEmbedCSS(text)).toBe('')
    const failure = new Error('Filter rejected this import')
    await expect(
      api.getFontEmbedCSS(text, {
        stylesheetFilter({ href }) {
          if (href === url) throw failure
          return true
        },
      }),
    ).rejects.toBe(failure)
  } finally {
    style.remove()
    text.remove()
    URL.revokeObjectURL(url)
  }
})

test.each(['same', 'unrelated'])(
  'respects a separately registered %s font family',
  async (mode) => {
    const style = document.createElement('style')
    style.textContent = face
    const node = document.createElement('span')
    node.style.font = '24px InactiveFont, monospace'
    node.style.fontKerning = 'none'
    node.style.whiteSpace = 'pre'
    node.textContent = 'AAAA BBBB'
    const family = mode === 'same' ? 'inactivefont' : 'Unrelated'
    const fonts = document.fonts as FontFaceSet &
      Pick<Set<FontFace>, 'add' | 'delete'>
    const manual = new FontFace(
      family,
      'url("/test/browser/fixtures/font-metrics.ttf")',
    )
    const control = node.cloneNode(true) as HTMLSpanElement
    try {
      document.head.append(style)
      style.disabled = true
      fonts.add(manual)
      await manual.load()
      const loaded = await fonts.load(`24px ${family}`, node.textContent)
      expect(loaded).toContain(manual)

      // WebKit can report a fractional advance for the fixture. Measure
      // both font choices at the same position before comparing DOMRects.
      document.body.append(control)
      control.style.fontFamily = `${family}, monospace`
      const registered = control.getBoundingClientRect().width
      control.style.fontFamily = 'monospace'
      const fallback = control.getBoundingClientRect().width
      control.replaceWith(node)
      expect(registered).toBeGreaterThan(fallback)
      const width = node.getBoundingClientRect().width
      if (mode === 'same') {
        expect(node.offsetWidth).toBe(216)
        expect(width).toBe(registered)
      } else {
        expect(width).toBeLessThan(216)
        expect(width).toBe(fallback)
      }
      const css = await api.getFontEmbedCSS(node)
      if (mode === 'same') expect(css).toContain('data:')
      else expect(css).toBe('')
    } finally {
      fonts.delete(manual)
      control.remove()
      style.remove()
      node.remove()
    }
  },
)

test.each(['disabled', 'sheet'])(
  'retains active fonts after an inaccessible %s property',
  async (property) => {
    const root = document.createElement('div')
    root.style.fontFamily = 'InactiveFont,monospace'
    const first = document.createElement('style')
    first.textContent = '.unused{color:red}'
    const active = document.createElement('style')
    active.textContent = face
    root.append(first, 'AAAA')
    document.body.append(root)
    document.head.append(active)
    try {
      Object.defineProperty(
        property === 'sheet' ? first : first.sheet!,
        property,
        {
          get() {
            throw new Error('inaccessible')
          },
        },
      )
      expect(await api.getFontEmbedCSS(root)).toContain('data:')
    } finally {
      root.remove()
      active.remove()
    }
  },
)

test.each([
  ['CaptureS', 'Captureſ'],
  ['ς', 'Σ'],
])(
  'preserves the existing font source for non-ASCII family comparisons (%s and %s)',
  async (cssName, registeredName) => {
    const style = document.createElement('style')
    style.textContent = face.replace('InactiveFont', cssName)
    const node = document.createElement('span')
    node.style.fontFamily = cssName + ', monospace'
    node.textContent = 'AAAA'
    const fonts = document.fonts as FontFaceSet &
      Pick<Set<FontFace>, 'add' | 'delete'>
    const manual = new FontFace(
      registeredName,
      'url("/test/browser/fixtures/font-metrics.ttf")',
    )
    try {
      document.head.append(style)
      style.disabled = true
      document.body.append(node)
      fonts.add(manual)
      await manual.load()
      expect(await api.getFontEmbedCSS(node)).toContain('data:')
    } finally {
      fonts.delete(manual)
      style.remove()
      node.remove()
    }
  },
)
