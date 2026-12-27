import { expect, test } from 'vitest'
import * as api from '../../src'
import { readDOMProperty } from '../../src/dom'

test.each(['name', 'id', 'frame', 'clone'])(
  'captures inline form styles hidden by a field (%s)',
  async (mode) => {
    const path = '/test/browser/fixtures/form-style.mjs'
    const { checkFormStyle } = await import(/* @vite-ignore */ path)
    expect(await checkFormStyle(api, mode)).toBe(true)
  },
)

test.each(['input', 'img'])(
  'font discovery leaves no past form name (%s)',
  async (tag) => {
    const form = document.createElement('form')
    form.style.fontFamily = 'sans-serif'
    const field = document.createElement(tag)
    field.setAttribute('name', 'style')
    form.append(field)
    document.body.append(form)
    try {
      await expect(api.getFontEmbedCSS(form)).resolves.toBeTypeOf('string')
      field.setAttribute('name', 'ordinary')
      expect(form.style.fontFamily).toBe('sans-serif')
    } finally {
      form.remove()
    }
  },
)

test('a form style remains usable after a clone hook remembers and renames a field', async () => {
  const form = document.createElement('form')
  form.style.cssText = 'width:8px;height:8px;background:lime'
  form.innerHTML = '<input type="hidden" name="style">'
  document.body.append(form)
  try {
    const { data } = await api.toImageData(form, {
      pixelRatio: 1,
      onClone({ root }) {
        const field = root.querySelector('input')!
        expect((root as HTMLElement).style).toBe(field)
        field.name = 'other'
      },
    })
    expect(data.every((v, i) => v === (i % 2 ? 255 : 0))).toBe(true)
  } finally {
    form.remove()
  }
})

test.each(['throw', 'invalid', 'before'])(
  'preserves custom form style access (%s)',
  async (mode) => {
    const form = document.createElement('form')
    form.style.cssText = 'width:8px;height:8px'
    form.innerHTML = '<input type="hidden" name="other">'
    document.body.append(form)
    const error = new Error('Custom style getter')
    let reads = 0
    let hidden = false
    try {
      const output = api.toSvg(form, {
        onClone({ root }) {
          const field = root.querySelector('input')!
          Object.defineProperty(root, 'style', {
            get() {
              expect(this).toBe(root)
              reads += 1
              if (mode === 'invalid') return field
              throw error
            },
          })
          if (mode === 'before') {
            field.name = 'style'
            hidden =
              Object.getOwnPropertyDescriptor(root, 'style')?.value === field
          }
        },
      })
      if (mode === 'before') {
        const result = await output.catch((e: unknown) => e)
        if (hidden) expect(result).toBeTypeOf('string')
        else expect(result).toBe(error)
      } else if (mode === 'invalid')
        await expect(output).rejects.toThrow(TypeError)
      else await expect(output).rejects.toBe(error)
      expect(reads).toBe(hidden ? 0 : 1)
    } finally {
      form.remove()
    }
  },
)

test('style reads preserve the original proxy traps and receiver', () => {
  const calls: string[] = []
  const proxy = new Proxy(
    { style: {} },
    {
      getPrototypeOf(target) {
        calls.push('prototype')
        return Reflect.getPrototypeOf(target)
      },
      get(target, key, receiver) {
        expect(receiver).toBe(proxy)
        calls.push(String(key))
        return Reflect.get(target, key, receiver)
      },
    },
  )
  expect(readDOMProperty(proxy, 'style')).toEqual({})
  expect(calls).toEqual(['style'])
})

test.each(['frame', 'nested'])(
  'keeps the receiver and error from a form prototype style getter (%s)',
  async (mode) => {
    const frame = document.createElement('iframe')
    if (mode === 'frame') document.body.append(frame)
    const doc = frame.contentDocument ?? document
    const form = doc.createElement('form')
    const failure = new Error('Inherited style getter')
    let reads = 0
    Object.setPrototypeOf(
      form,
      Object.create(Object.getPrototypeOf(form), {
        style: {
          get() {
            expect(this).toBe(form)
            reads += 1
            throw failure
          },
        },
      }),
    )
    const field = doc.createElement(mode === 'nested' ? 'img' : 'input')
    field.setAttribute('name', 'style')
    if (mode === 'nested') {
      const inner = doc.createElement('form')
      inner.append(field)
      form.append(inner)
    } else form.append(field)
    doc.body.append(form)
    try {
      await expect(api.getFontEmbedCSS(form)).rejects.toBe(failure)
      expect(reads).toBe(1)
    } finally {
      form.remove()
      frame.remove()
    }
  },
)

test('XML elements named form keep their own style accessors', () => {
  const doc = document.implementation.createDocument(null, 'xml')
  ;[null, 'urn:test', 'http://www.w3.org/2000/svg'].forEach((ns) => {
    const element = doc.createElementNS(ns, 'form')
    const value = document.createElement('span').style
    Object.defineProperty(element, 'style', { get: () => value })
    expect(readDOMProperty(element as HTMLElement, 'style')).toBe(value)
  })
})

test('style reads retain ordinary failures for missing receivers', () => {
  expect(() =>
    readDOMProperty(null as unknown as HTMLElement, 'style'),
  ).toThrow(TypeError)
})
