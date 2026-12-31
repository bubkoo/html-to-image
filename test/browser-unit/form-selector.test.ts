import { expect, test } from 'vitest'
import * as api from '../../src'

test('freezes form images when fields or images hide selectors', async () => {
  const path = '/test/browser/fixtures/form-selector.mjs'
  const { checkFormSelector } = await import(/* @vite-ignore */ path)
  expect(await checkFormSelector(api)).toBe(true)
})

test.each(['id', 'duplicates', 'iframe', 'clone'])(
  'keeps an image named querySelector on a form (%s)',
  async (mode) => {
    const frame = document.createElement('iframe')
    if (mode === 'iframe') document.body.append(frame)
    const doc = mode === 'iframe' ? frame.contentDocument! : document
    const form = doc.createElement('form')
    form.style.cssText = 'width:16px;height:16px;background:lime'
    const image = doc.createElement('img')
    image.hidden = true
    if (mode === 'id') image.id = 'querySelector'
    else if (mode !== 'clone') image.name = 'querySelector'
    form.append(image)
    if (mode === 'duplicates') form.append(image.cloneNode())
    doc.body.append(form)
    try {
      const svg = await api.toSvg(form, {
        skipFonts: true,
        onClone:
          mode === 'clone'
            ? ({ root }) => {
                root.querySelector('img')!.name = 'querySelector'
              }
            : undefined,
      })
      const copy = new DOMParser().parseFromString(
        decodeURIComponent(svg.split(',')[1]),
        'image/svg+xml',
      )
      expect(
        copy.querySelectorAll('img[name="querySelector"], img#querySelector'),
      ).toHaveLength(mode === 'duplicates' ? 2 : 1)
    } finally {
      form.remove()
      frame.remove()
    }
  },
)

test.each(['id', 'duplicates', 'iframe', 'clone', 'elements'])(
  'captures a form with a shadowed selector method (%s)',
  async (mode) => {
    const frame = document.createElement('iframe')
    if (mode === 'iframe') document.body.append(frame)
    const doc = mode === 'iframe' ? frame.contentDocument! : document
    const form = doc.createElement('form')
    form.style.cssText = 'width:16px;height:16px;background:lime'
    const input = doc.createElement('input')
    input.type = 'hidden'
    if (mode === 'id') input.id = 'querySelector'
    else if (mode !== 'clone') input.name = 'querySelector'
    form.append(input)
    if (mode === 'duplicates' || mode === 'iframe')
      form.append(input.cloneNode())
    if (mode === 'elements')
      form.insertAdjacentHTML(
        'afterbegin',
        '<input type="hidden" name="elements">',
      )
    doc.body.append(form)
    try {
      const { data, width, height } = await api.toImageData(form, {
        skipFonts: true,
        pixelRatio: 1,
        onClone:
          mode === 'clone'
            ? ({ root }) => {
                root.querySelector('input')!.name = 'querySelector'
              }
            : undefined,
      })
      expect([width, height]).toEqual([16, 16])
      expect(data.every((v, i) => v === (i % 2 ? 255 : 0))).toBe(true)
    } finally {
      form.remove()
      frame.remove()
    }
  },
)

test.each(['div', 'form'])(
  'preserves a custom querySelector on a cloned %s',
  async (tag) => {
    const source = document.createElement(tag)
    source.style.cssText = 'width:16px;height:16px'
    document.body.append(source)
    const failure = new Error('Custom querySelector')
    let reads = 0
    let receivedRoot = false
    try {
      await expect(
        api.toSvg(source, {
          skipFonts: true,
          onClone({ root }) {
            Object.defineProperty(root, 'querySelector', {
              get() {
                reads += 1
                return function (this: Element) {
                  receivedRoot = this === root
                  throw failure
                }
              },
            })
          },
        }),
      ).rejects.toBe(failure)
      expect(reads).toBe(1)
      expect(receivedRoot).toBe(true)
    } finally {
      source.remove()
    }
  },
)

test.each(['div', 'form', 'image', 'null'])(
  'preserves a non-callable selector override (%s)',
  async (mode) => {
    const source = document.createElement(mode === 'div' ? 'div' : 'form')
    source.style.cssText = 'width:16px;height:16px'
    source.innerHTML =
      mode === 'image'
        ? '<img hidden name="other">'
        : '<input type="hidden" name="other">'
    document.body.append(source)
    try {
      await expect(
        api.toSvg(source, {
          skipFonts: true,
          onClone({ root }) {
            Object.defineProperty(root, 'querySelector', {
              value: mode === 'null' ? null : root.firstElementChild,
            })
          },
        }),
      ).rejects.toThrow(TypeError)
    } finally {
      source.remove()
    }
  },
)

test.each(['input', 'image', 'duplicate', 'iframe', 'past name'])(
  'waits for fonts on a form with a hidden layout method (%s)',
  async (mode) => {
    const frame = document.createElement('iframe')
    if (mode === 'iframe') document.body.append(frame)
    const doc = mode === 'iframe' ? frame.contentDocument! : document
    const form = doc.body.appendChild(doc.createElement('form'))
    form.style.cssText = 'margin:0;width:16px;height:16px;background:lime'
    const field = form.appendChild(
      mode === 'image' ? doc.createElement('img') : doc.createElement('input'),
    )
    field.name = 'getBoundingClientRect'
    field.hidden = true
    if (mode === 'duplicate') form.append(field.cloneNode())
    if (mode === 'past name') {
      // Reading a named field can keep the alias alive after a rename.
      void form.getBoundingClientRect
      field.name = 'renamed'
    }
    const before = form.outerHTML
    const renderer = api.createRenderer({
      skipFonts: true,
      waitForFonts: true,
      pixelRatio: 1,
    })
    try {
      const capture = await renderer.capture(form)
      expect(form.outerHTML).toBe(before)
      form.remove()
      frame.remove()
      const { data, width, height } = await capture.toImageData()
      expect([width, height]).toEqual([16, 16])
      expect(data.every((v, i) => v === (i % 2 ? 255 : 0))).toBe(true)
    } finally {
      renderer.dispose()
      form.remove()
      frame.remove()
    }
  },
)

test.each(['method', 'getter', 'object'])(
  'retains a custom form layout %s when waiting for fonts',
  async (mode) => {
    const form = document.body.appendChild(document.createElement('form'))
    const failure = new Error('custom layout')
    let reads = 0
    let receivedForm = false
    Object.defineProperty(form, 'getBoundingClientRect', {
      get() {
        reads += 1
        if (mode === 'getter') throw failure
        if (mode === 'object') return {}
        return function (this: Element) {
          receivedForm = this === form
          throw failure
        }
      },
    })
    try {
      const result = api.toSvg(form, { waitForFonts: true, skipFonts: true })
      if (mode === 'object') await expect(result).rejects.toThrow(TypeError)
      else await expect(result).rejects.toBe(failure)
      expect(reads).toBe(1)
      expect(receivedForm).toBe(mode === 'method')
    } finally {
      form.remove()
    }
  },
)
