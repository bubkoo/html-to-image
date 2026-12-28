import { expect, test } from 'vitest'
import * as api from '../../src'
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
