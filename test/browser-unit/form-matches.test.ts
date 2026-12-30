import { expect, test } from 'vitest'
import * as api from '../../src'

test.each(['field', 'frame', 'svg', 'clone', 'keep', 'drop'])(
  'respects a form control named matches (%s)',
  async (mode) => {
    const path = '/test/browser/fixtures/form-matches.mjs'
    const { checkFormMatches } = await import(/* @vite-ignore */ path)
    expect(await checkFormMatches(api, mode)).toBe(true)
  },
)

test.each(['root', 'nested', 'invalid'])(
  'preserves custom matches overrides (%s)',
  async (mode) => {
    const outer = document.createElement('div')
    const form = document.createElement('form')
    form.innerHTML = '<input type="hidden" name="other">'
    form.style.cssText = 'width:16px;height:16px'
    outer.append(form)
    document.body.append(outer)
    const marker = new Error('Custom matches failure')
    let reads = 0
    const install = (node: Element) => {
      Object.defineProperty(node, 'matches', {
        get() {
          reads += 1
          if (mode === 'invalid') return node.firstElementChild
          return function (this: Element) {
            if (this === node) throw marker
            throw new Error('Unexpected receiver')
          }
        },
      })
    }
    try {
      if (mode === 'nested') install(form)
      const result =
        mode === 'nested'
          ? api.toSvg(outer, { exclude: ['form'] })
          : api.toSvg(form, { onClone: ({ root }) => install(root) })
      if (mode === 'invalid') await expect(result).rejects.toThrow(TypeError)
      else await expect(result).rejects.toBe(marker)
      expect(reads).toBe(1)
    } finally {
      outer.remove()
    }
  },
)

test.each(['root', 'nested'])(
  'retains authored scrollbar borders on forms with a matches field (%s)',
  async (mode) => {
    const outer = document.createElement('div')
    const form = document.createElement('form')
    form.id = 'scroll-form'
    form.style.cssText =
      'width:64px;height:40px;overflow-y:scroll;background:lime'
    form.innerHTML =
      '<input type="hidden" name="matches"><div style="height:100px"></div>'
    const style = document.createElement('style')
    style.textContent =
      '#scroll-form::-webkit-scrollbar{width:8px;background:red}' +
      '#scroll-form::-webkit-scrollbar-track{border-left:3px solid blue}'
    outer.append(form)
    document.body.append(style, outer)
    try {
      const url = await api.toSvg(mode === 'root' ? form : outer, {
        skipFonts: true,
      })
      const copy = new DOMParser().parseFromString(
        decodeURIComponent(url.slice(url.indexOf(',') + 1)),
        'image/svg+xml',
      )
      expect(copy.querySelector('input')?.name).toBe('matches')
      if (CSS.supports('selector(::-webkit-scrollbar)')) {
        const css = Array.from(copy.querySelectorAll('style'))
          .map((sheet) => sheet.textContent)
          .join('')
        expect(css).toContain('::-webkit-scrollbar-track')
        expect(css).toMatch(/border-left(?:-width)?:\s*3px/)
      }
    } finally {
      outer.remove()
      style.remove()
    }
  },
)

test.each(['field', 'duplicate', 'image', 'keep', 'root'])(
  'respects exclude on forms with a field named nodeType (%s)',
  async (mode) => {
    const path = '/test/browser/fixtures/form-matches.mjs'
    const { checkFormExclusion } = await import(/* @vite-ignore */ path)
    const included = mode === 'keep' || mode === 'root'
    expect(await checkFormExclusion(api, mode)).toEqual({
      included,
      requests: included ? 1 : 0,
      visits: mode === 'keep' ? 1 : 0,
    })
  },
)

test('exclusion does not expose a hidden nodeType getter', async () => {
  const root = document.createElement('div')
  const form = document.createElement('form')
  const proto = Object.create(Object.getPrototypeOf(form))
  Object.defineProperty(proto, 'nodeType', {
    get() {
      return Node.COMMENT_NODE
    },
  })
  Object.setPrototypeOf(form, proto)
  form.innerHTML = '<input type="hidden" name="nodeType">'
  root.append(form)
  document.body.append(root)
  try {
    const svg = await api.toSvg(root, { exclude: ['.unused'], skipFonts: true })
    expect(decodeURIComponent(svg)).toContain('<form')
  } finally {
    root.remove()
  }
})

test.each([null, {}])(
  'preserves explicit non-element nodeType values (%s)',
  async (value) => {
    const root = document.createElement('div')
    const form = document.createElement('form')
    Object.defineProperty(form, 'nodeType', { value })
    root.append(form)
    document.body.append(root)
    try {
      const svg = await api.toSvg(root, { exclude: ['form'], skipFonts: true })
      expect(decodeURIComponent(svg)).toContain('<form')
    } finally {
      root.remove()
    }
  },
)
