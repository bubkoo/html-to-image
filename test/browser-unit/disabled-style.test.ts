import { expect, test } from 'vitest'
import * as api from '../../src'

test.each([true, false])(
  'keeps a disabled style inert without changing selector matches (shadow=%s)',
  async (shadow) => {
    const path = '/test/browser/fixtures/disabled-style.mjs'
    const { checkDisabledStyle } = await import(/* @vite-ignore */ path)
    expect(await checkDisabledStyle(api, shadow)).toBe(true)
  },
)

test.each([
  'disabled',
  'active',
  'reenabled',
  'visible',
  'empty',
  'no-sheet',
  'hook',
  'plugin',
  'parent',
  'custom',
])('keeps the intended style rules for %s', async (mode) => {
  const root = document.createElement('div')
  root.style.cssText = 'width:16px;height:16px'
  const style = document.createElement('style')
  if (mode === 'visible') style.style.display = 'block'
  if (mode === 'no-sheet') style.type = 'text/plain'
  const css = '.box{background:red!important}'
  style.textContent = mode === 'empty' ? '' : css
  const panel = document.createElement('div')
  panel.style.cssText = 'width:16px;height:16px;background:lime'
  panel.className = 'box'
  root.append(style, panel)
  document.body.append(root)
  const replacement = '.box{background:blue!important}'
  try {
    if (mode !== 'no-sheet' && mode !== 'active') style.disabled = true
    if (mode === 'reenabled') style.disabled = false
    const svg = await api.toSvg(root, {
      skipFonts: true,
      onCloneNode:
        mode === 'hook'
          ? (original, copy) => {
              if (original === style) copy.textContent = replacement
            }
          : undefined,
      onClone:
        mode === 'parent'
          ? async ({ root: copy }) => {
              copy.querySelector('style')!.textContent = replacement
            }
          : undefined,
      plugins:
        mode === 'plugin'
          ? [
              {
                name: 'override',
                transformClone: ({ root: copy }) => {
                  copy.querySelector('style')!.textContent = replacement
                },
              },
            ]
          : [],
      includeStyleProperties:
        mode === 'custom' ? ['width', 'height', 'display'] : undefined,
    })
    const doc = new DOMParser().parseFromString(
      decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
      'image/svg+xml',
    )
    const copy = doc.querySelector('style')!
    if (mode === 'disabled') {
      expect(copy.textContent).not.toContain('.box')
      expect(copy.textContent).not.toBe('')
    } else if (['hook', 'parent', 'plugin'].includes(mode)) {
      expect(copy.textContent).toBe(replacement)
    } else {
      expect(copy.textContent).toBe(style.textContent)
    }
  } finally {
    root.remove()
  }
})

test('preserves text that determines the direction of a disabled style', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'width:16px;height:16px'
  root.innerHTML = `
    <style>#inactive:dir(ltr) + .box {background:red!important}</style>
    <style id="inactive" dir="AUTO">א{background:blue}</style>
    <div class="box" style="width:16px;height:16px;background:lime"></div>
  `
  document.body.append(root)
  try {
    root.querySelector<HTMLStyleElement>('#inactive')!.sheet!.disabled = true
    const color = getComputedStyle(root.querySelector('.box')!).backgroundColor
    const expected =
      color === 'rgb(0, 255, 0)' ? [0, 255, 0, 255] : [255, 0, 0, 255]
    expect(['rgb(0, 255, 0)', 'rgb(255, 0, 0)']).toContain(color)
    const { data, width, height } = await api.toImageData(root, {
      skipFonts: true,
      pixelRatio: 1,
    })
    expect([width, height]).toEqual([16, 16])
    expect(data.every((value, i) => value === expected[i % 4])).toBe(true)
  } finally {
    root.remove()
  }
})

test('retains disabled style text when SVG can display its containing element', async () => {
  const root = document.createElement('div')
  root.innerHTML = `<div hidden id="source"><style>FOO{}</style></div>
    <svg width="160" height="30"><text y="20"><tref href="#source"/></text></svg>`
  document.body.append(root)
  try {
    root.querySelector('style')!.disabled = true
    const svg = await api.toSvg(root, { skipFonts: true })
    const doc = new DOMParser().parseFromString(
      decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
      'image/svg+xml',
    )
    expect(doc.querySelector('tref')?.getAttribute('href')).toBe('#source')
    expect(doc.querySelector('#source style')?.textContent).toBe('FOO{}')
  } finally {
    root.remove()
  }
})

test('handles a disabled sheet on a form with a control named querySelector', async () => {
  const form = document.createElement('form')
  form.style.cssText =
    'width:16px;height:16px;background:lime;--paint:url(#paint)'
  const style = document.createElement('style')
  style.textContent = 'form{background:red!important}'
  const input = document.createElement('input')
  input.type = 'hidden'
  input.name = 'querySelector'
  form.append(style, input)
  document.body.append(form)
  try {
    style.disabled = true
    const { width, height, data } = await api.toImageData(form, {
      skipFonts: true,
      pixelRatio: 1,
    })
    expect([width, height]).toEqual([16, 16])
    expect(data.every((v, i) => v === (i % 2 ? 255 : 0))).toBe(true)
  } finally {
    form.remove()
  }
})

test.each(['sheet', 'disabled', 'overridden'])(
  'keeps an active sheet with a shadowed %s property',
  async (property) => {
    const root = document.createElement('div')
    root.style.cssText = 'width:16px;height:16px'
    const style = document.createElement('style')
    style.textContent = '.box{background:lime!important}'
    // Isolate cloning from the separate document margin-cascade inspection.
    root.attachShadow({ mode: 'open' }).append(style)
    document.body.append(root)
    try {
      let reads = 0
      Object.defineProperty(
        property === 'sheet' ? style : style.sheet!,
        property === 'sheet' ? 'sheet' : 'disabled',
        {
          get() {
            reads += 1
            if (property === 'overridden') return true
            throw new Error('Unexpected property read')
          },
        },
      )
      const svg = await api.toSvg(root, { skipFonts: true })
      expect(reads).toBe(0)
      expect(decodeURIComponent(svg)).toContain(style.textContent)
    } finally {
      root.remove()
    }
  },
)
