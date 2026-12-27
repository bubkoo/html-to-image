import { expect, test } from 'vitest'
import * as api from '../../src'

test.each([
  'field',
  'frame',
  'svg',
  'clone',
  'getter',
  'throw',
  'unrelated',
  'unknown',
])('keeps form animation selector semantics (%s)', async (mode) => {
  const path = '/test/browser/fixtures/form-animation.mjs'
  const { checkFormAnimation } = await import(/* @vite-ignore */ path)
  expect(await checkFormAnimation(api, mode)).toBe(true)
})

test('preserves pseudo-element paint with a field named querySelectorAll', async () => {
  const form = document.createElement('form')
  const style = document.createElement('style')
  style.textContent =
    '#pseudo-form::before{content:"";display:block;width:16px;height:16px;background:lime}'
  form.id = 'pseudo-form'
  form.style.cssText = 'width:16px;height:16px;background:red'
  form.innerHTML = '<input type="hidden" name="querySelectorAll">'
  document.body.append(style, form)
  try {
    const frame = await api.toImageData(form, {
      skipFonts: true,
      pixelRatio: 1,
    })
    expect([frame.width, frame.height]).toEqual([16, 16])
    expect(frame.data.every((v, i) => v === (i % 2 ? 255 : 0))).toBe(true)
  } finally {
    style.remove()
    form.remove()
  }
})

test('a custom selector error during SVG discovery remains fatal', async () => {
  const root = document.createElement('form')
  root.style.cssText = 'width:16px;height:16px'
  root.innerHTML = '<svg width="16" height="16"></svg>'
  document.body.append(root)
  const failure = new Error('Custom query failed')
  let reads = 0
  try {
    await expect(
      api.toSvg(root, {
        skipFonts: true,
        onClone({ root: copy }) {
          Object.defineProperty(copy, 'querySelectorAll', {
            get() {
              reads += 1
              return function (this: Element) {
                if (this === copy) throw failure
                throw new Error('Unexpected receiver')
              }
            },
          })
        },
      }),
    ).rejects.toBe(failure)
    expect(reads).toBe(1)
  } finally {
    root.remove()
  }
})
