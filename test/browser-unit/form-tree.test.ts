import { expect, test } from 'vitest'
import * as api from '../../src'
import { sharePseudoStyles } from '../../src/clone-pseudos'
import { rememberPseudoStyle } from '../../src/style-serialization'
import { readDOMProperty } from '../../src/dom'

const fields = [
  'tagName',
  'childNodes',
  'shadowRoot',
  'ownerDocument',
  'getAttribute',
  'clientWidth',
  'clientHeight',
  'appendChild',
] as const
const names = [...fields, 'children', 'insertBefore', 'firstChild'] as const

test.each([...fields, 'frame', 'duplicate'])(
  'captures the form subtree with a named field (%s)',
  async (mode) => {
    const path = '/test/browser/fixtures/form-tree.mjs'
    const { checkFormTree } = await import(/* @vite-ignore */ path)
    expect(await checkFormTree(api, mode)).toBe(true)
  },
)

test('named fields preserve font discovery and insertion', async () => {
  const path = '/test/browser/fixtures/form-tree.mjs'
  const { checkFormFont } = await import(/* @vite-ignore */ path)
  expect(await checkFormFont(api)).toBe(true)
})

test.each(names)('does not register a past form name for %s', (key) => {
  const form = document.createElement('form')
  if (key === 'firstChild') form.append('before the field')
  const expected = form[key]
  const field = document.createElement('input')
  field.name = key
  form.append(field)
  expect(readDOMProperty(form, key)).toBe(expected)
  field.name = 'other'
  expect(form[key]).toBe(expected)
})

test.each(names)('respects an explicit form override for %s', (key) => {
  const form = document.createElement('form')
  const error = new Error(key)
  Object.defineProperty(form, key, {
    get() {
      expect(this).toBe(form)
      throw error
    },
  })
  expect(() => readDOMProperty(form, key)).toThrow(error)
})

test('a shadowed size getter still receives the form', () => {
  const form = document.createElement('form')
  form.innerHTML = '<input name="clientWidth">'
  const proto = Object.create(Object.getPrototypeOf(form))
  Object.defineProperty(proto, 'clientWidth', {
    get() {
      expect(this).toBe(form)
      return 23
    },
  })
  Object.setPrototypeOf(form, proto)
  expect(readDOMProperty(form, 'clientWidth')).toBe(23)
})

test.each(['ordinary', 'name', 'foreign', 'duplicate', 'media', 'hook'])(
  'preserves paired form pseudos with a field named className (%s)',
  async (mode) => {
    const path = '/test/browser/fixtures/form-tree.mjs'
    const { checkFormPseudos } = await import(/* @vite-ignore */ path)
    expect(await checkFormPseudos(api, mode)).toBe(true)
  },
)

test.each([
  'setter',
  'prototype',
  'before',
  'after',
  'both',
  'author',
  'missing',
])(
  'keeps paired form pseudos unchanged outside the proven case (%s)',
  (mode) => {
    const form = document.createElement('form')
    form.setAttribute('class', mode === 'both' ? 'first last' : 'last')
    if (mode === 'missing') form.removeAttribute('class')
    if (mode === 'prototype') {
      Object.setPrototypeOf(form, Object.create(Object.getPrototypeOf(form)))
    }
    if (mode === 'setter' || mode === 'prototype') {
      Object.defineProperty(
        mode === 'setter' ? form : Object.getPrototypeOf(form),
        'className',
        {
          set() {
            throw new Error('Unexpected class write')
          },
        },
      )
    }
    // Browsers reject defining an own setter after the control is named.
    form.innerHTML = '<input type="hidden" name="className">'
    const before = document.createElement('style')
    const after = document.createElement('style')
    const braces = '--custom:{x:y}'
    before.textContent =
      '.first::before{content:"a";' + (mode === 'before' ? braces : '') + '}'
    after.textContent =
      '.last::after{content:"b";' + (mode === 'after' ? braces : '') + '}'
    form.append(before, after)
    rememberPseudoStyle(before)
    rememberPseudoStyle(after)
    if (mode === 'author') form.append(document.createElement('style'))
    const original = form.outerHTML
    sharePseudoStyles(form)
    expect(form.outerHTML).toBe(original)
  },
)

test('keeps the pseudo class removed by image recovery disabled', async () => {
  const sheet = document.createElement('style')
  sheet.textContent =
    '#pair-recovery::before,#pair-recovery::after{' +
    'content:"";display:block;width:16px;height:8px;background:lime}' +
    '#pair-recovery::after{background:red}'
  const form = document.createElement('form')
  form.id = 'pair-recovery'
  form.style.cssText = 'margin:0;width:16px;height:16px;background:cyan'
  form.innerHTML =
    '<input type="hidden" name="other"><img hidden src="data:image/png;base64,broken">'
  document.head.append(sheet)
  document.body.append(form)
  const original = form.outerHTML
  let calls = 0
  const renderer = api.createRenderer({ skipFonts: true, pixelRatio: 1 })
  try {
    const snap = await renderer.capture(form, {
      async onImageErrorHandler() {
        const image = this as unknown as HTMLImageElement
        const copy = image.parentElement!
        await Promise.resolve()
        copy.classList.remove(copy.classList[0])
        copy.querySelector('input')!.name = 'className'
        image.remove()
        calls += 1
      },
    })
    try {
      expect(calls).toBe(1)
      expect(form.outerHTML).toBe(original)
      form.remove()
      const { data, width, height } = await snap.toImageData()
      expect([width, height]).toEqual([16, 16])
      expect(Array.from(data.slice(0, 4))).toEqual([255, 0, 0, 255])
      expect(Array.from(data.slice(-4))).toEqual([0, 255, 255, 255])
    } finally {
      snap.dispose()
    }
  } finally {
    renderer.dispose()
    form.remove()
    sheet.remove()
  }
})
