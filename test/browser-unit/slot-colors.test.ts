import { expect, test, vi } from 'vitest'
import * as api from '../../src'

test('preserves assigned and fallback colors across shadow roots', async () => {
  const fixture = '/test/browser/fixtures/slot-colors.mjs'
  const { checkSlotColors } = await import(/* @vite-ignore */ fixture)
  expect(await checkSlotColors(api)).toBe(true)
})

test.each([
  'conic-gradient',
  'repeating-linear-gradient',
  'repeating-radial-gradient',
])('preserves currentColor in generated %s content', async (gradient) => {
  const fixture = '/test/browser/fixtures/slot-colors.mjs'
  const { checkSlotGradient } = await import(/* @vite-ignore */ fixture)
  expect(await checkSlotGradient(api, gradient)).toBe(true)
})

test.each(['shadow', 'outer', 'embedded'])(
  'keeps inline priority unobservable to a second %s stylesheet',
  async (location) => {
    const wrapper = document.createElement('div')
    const host = wrapper.appendChild(document.createElement('div'))
    wrapper.style.cssText = 'width:16px;height:16px'
    host.style.cssText = wrapper.style.cssText
    const shadow = host.attachShadow({ mode: 'open' })
    shadow.innerHTML =
      '<style>slot > div {color:transparent!important}</style><slot></slot>'
    const panel = host.appendChild(document.createElement('div'))
    panel.style.cssText =
      'width:16px;height:16px;background:lime;color:transparent;content:radial-gradient(currentColor,currentColor)'
    const observer = document.createElement('style')
    observer.textContent =
      'slot > div[style*="!important"] {background-color:red!important}'
    const outer = location === 'outer'
    if (outer) wrapper.append(observer)
    if (location === 'shadow') shadow.append(observer)
    document.body.append(wrapper)
    try {
      const image = await api.toImageData(outer ? wrapper : host, {
        pixelRatio: 1,
        skipFonts: location !== 'embedded',
        fontEmbedCSS:
          location === 'embedded' ? observer.textContent : undefined,
      })
      expect(image.data.length).toBe(16 * 16 * 4)
      const lime = [0, 255, 0, 255]
      expect(image.data.every((v, i) => v === lime[i % 4])).toBe(true)
    } finally {
      wrapper.remove()
    }
  },
)

test.each([
  'callback',
  'plugin',
  'empty',
  'nested',
  'normal',
  'foreground',
  'fixed',
  'counter',
  'quoted',
  'comment',
  'compound',
  'unrelated',
  'duplicate',
  'extra',
  'conditional',
  'variable',
  'media',
  'disabled',
  'unavailable',
])('leaves copied slot color priority alone for %s', async (mode) => {
  const host = document.createElement('div')
  host.style.cssText = 'width:16px;height:16px'
  const shadow = host.attachShadow({ mode: 'open' })
  shadow.innerHTML = '<style></style><slot name="title"></slot>'
  const style = shadow.querySelector('style')!
  const selector = mode === 'compound' ? 'slot > div.fallback' : 'slot > *'
  style.textContent =
    selector +
    '{ background-color:red' +
    (mode === 'normal' ? '' : '!important') +
    ' }'
  if (mode === 'empty') style.textContent = ''
  if (mode === 'nested')
    style.textContent =
      'slot > * { background-color:red!important; & > span { color:blue } }'
  if (['foreground', 'fixed', 'counter', 'quoted'].includes(mode))
    style.textContent =
      'slot > * { color:purple!important; background-color:red }'
  if (mode === 'comment')
    style.textContent = 'slot > * { color:purple /* !important */ }'
  if (mode === 'unrelated')
    style.textContent = 'slot > * { background-color:red!important; margin:0 }'
  if (mode === 'duplicate')
    style.textContent =
      'slot > * { background-color:blue; background-color:red!important }'
  if (mode === 'extra')
    style.textContent =
      'slot > * { color:blue; color:red; background-color:red!important }'
  if (mode === 'conditional')
    style.textContent =
      '@media all { slot > * { color:purple; background-color:red!important } }'
  if (mode === 'variable')
    style.textContent =
      'slot > * { color:var(--ink); background-color:red!important }'
  if (mode === 'media') style.media = 'print'
  const panel = host.appendChild(document.createElement('div'))
  panel.style.backgroundColor = 'lime'
  if (mode === 'comment')
    panel.style.content = 'linear-gradient(currentColor, currentColor)'
  if (mode === 'fixed')
    panel.style.content = 'radial-gradient(transparent, transparent)'
  if (mode === 'counter')
    panel.style.content =
      'radial-gradient(transparent, transparent) counter(currentColor)'
  if (mode === 'quoted')
    panel.style.content = '"conic-gradient(currentColor, currentColor)"'
  panel.slot = 'title'
  document.body.append(host)
  try {
    if (mode === 'disabled') style.disabled = true
    if (mode === 'unavailable')
      vi.spyOn(CSSStyleSheet.prototype, 'replaceSync').mockImplementationOnce(
        () => {
          throw new Error('No constructed sheets')
        },
      )
    let callback = false
    const changeColor = ({ root }: api.CloneContext) => {
      const element = root.querySelector<HTMLElement>('slot > div')!
      expect(element.style.getPropertyPriority('background-color')).toBe('')
      element.style.backgroundColor = 'blue'
      callback = true
    }
    const svg = await api.toSvg(host, {
      skipFonts: true,
      onClone: mode === 'callback' ? changeColor : undefined,
      plugins:
        mode === 'plugin'
          ? [{ name: 'color', transformClone: changeColor }]
          : undefined,
    })
    const copy = new DOMParser().parseFromString(
      decodeURIComponent(svg.split(',')[1]),
      'image/svg+xml',
    )
    const color = copy.querySelector<HTMLElement>('slot > div')!.style
    expect(color.getPropertyPriority('background-color')).toBe('')
    expect(color.getPropertyPriority('color')).toBe('')
    expect(callback).toBe(mode === 'callback' || mode === 'plugin')
    if (callback) expect(color.backgroundColor).toBe('blue')
  } finally {
    host.remove()
    vi.restoreAllMocks()
  }
})

test('a universal fallback selector leaves SVG and existing priorities alone', async () => {
  const host = document.createElement('div')
  host.style.cssText = 'width:16px;height:16px'
  host.attachShadow({ mode: 'open' }).innerHTML =
    '<style>slot > * {background-color:red!important}</style><slot></slot>'
  host.innerHTML =
    '<div style="background-color:lime!important"></div><svg width="8" height="8" style="background-color:blue"></svg>'
  document.body.append(host)
  try {
    const svg = await api.toSvg(host, { skipFonts: true })
    const copy = new DOMParser().parseFromString(
      decodeURIComponent(svg.split(',')[1]),
      'image/svg+xml',
    )
    const panel = copy.querySelector<HTMLElement>('slot > div')!
    const icon = copy.querySelector<SVGSVGElement>('slot > svg')!
    expect(panel.style.getPropertyPriority('background-color')).toBe(
      'important',
    )
    expect(icon.style.getPropertyPriority('background-color')).toBe('')
  } finally {
    host.remove()
  }
})

test.each(['display:none', 'visibility:hidden', 'opacity:0'])(
  'a hidden fallback (%s) leaves distributed content visible',
  async (declaration) => {
    const host = document.createElement('div')
    host.style.cssText = 'width:16px;height:16px;background:white'
    host.attachShadow({ mode: 'open' }).innerHTML =
      `<style>slot > div {${declaration}!important}</style>` +
      '<slot><div style="width:16px;height:16px;background:red"></div></slot>'
    const panel = host.appendChild(document.createElement('div'))
    panel.style.cssText = 'width:16px;height:16px;background:lime'
    document.body.append(host)
    try {
      const pixel = async () => {
        const image = await api.toImageData(host, {
          pixelRatio: 1,
          skipFonts: true,
        })
        return Array.from(image.data.slice(0, 4))
      }
      expect(await pixel()).toEqual([0, 255, 0, 255])
      panel.remove()
      expect(await pixel()).toEqual([255, 255, 255, 255])
    } finally {
      host.remove()
    }
  },
)

test('a distributed panel does not require the shadow mode accessor', async () => {
  const host = document.createElement('div')
  host.style.cssText = 'width:16px;height:16px;background:white'
  const shadow = host.attachShadow({ mode: 'open' })
  shadow.innerHTML =
    '<style>slot > * {display:none!important}</style><slot></slot>'
  Object.defineProperty(shadow, 'mode', {
    get() {
      throw new Error('unexpected mode read')
    },
  })
  const panel = host.appendChild(document.createElement('div'))
  panel.style.cssText = 'width:16px;height:16px;background:lime'
  document.body.append(host)
  try {
    const image = await api.toImageData(host, {
      pixelRatio: 1,
      skipFonts: true,
    })
    expect(Array.from(image.data.slice(0, 4))).toEqual([0, 255, 0, 255])

    panel.style.setProperty('display', 'none', 'important')
    const hidden = await api.toImageData(host, {
      pixelRatio: 1,
      skipFonts: true,
    })
    expect(Array.from(hidden.data.slice(0, 4))).toEqual([255, 255, 255, 255])
  } finally {
    host.remove()
  }
})

test.each(['display:none', 'visibility:hidden', 'opacity:0'])(
  'a fallback rule (%s) stays in its own shadow tree',
  async (declaration) => {
    const host = document.createElement('div')
    host.style.cssText = 'width:16px;height:16px;background:white'
    const shadow = host.attachShadow({ mode: 'open' })
    shadow.innerHTML =
      `<style>slot[name="a"] > div {${declaration}!important}</style>` +
      '<slot name="a"><div style="position:absolute;inset:0;background:red"></div></slot>'
    const inner = shadow
      .appendChild(document.createElement('div'))
      .attachShadow({ mode: 'open' })
    inner.innerHTML =
      '<slot name="a"><div style="width:16px;height:8px;background:lime"></div></slot>'
    Object.defineProperty(inner, 'mode', {
      get() {
        throw new Error('unexpected mode read')
      },
    })
    document.body.append(host)
    try {
      const image = await api.toImageData(host, {
        pixelRatio: 1,
        skipFonts: true,
      })
      expect(Array.from(image.data.slice(0, 4))).toEqual([0, 255, 0, 255])
      expect(Array.from(image.data.slice(-4))).toEqual([255, 255, 255, 255])
    } finally {
      host.remove()
    }
  },
)

test.each(['fragment', 'text', 'document'])(
  'does not promote a stale inner fallback after moving to a different %s',
  async (change) => {
    const host = document.createElement('div')
    host.style.cssText = 'width:16px;height:16px'
    const outer = host.attachShadow({ mode: 'open' })
    outer.innerHTML = '<style>slot > div {display:none!important}</style>'
    const panel = outer.appendChild(document.createElement('div'))
    const inner = panel.attachShadow({ mode: 'open' })
    inner.innerHTML = '<slot><div style="display:block">fallback</div></slot>'
    const slot = inner.querySelector('slot')!
    const last = outer.appendChild(document.createElement('span'))
    document.body.append(host)
    try {
      const svg = await api.toSvg(host, {
        skipFonts: true,
        filter(node) {
          if (node === last) {
            if (change === 'fragment') {
              const fragment = document.createDocumentFragment()
              Object.defineProperty(fragment, 'mode', { value: 'open' })
              fragment.append(slot)
            } else if (change === 'text') {
              panel.append(' ')
            } else {
              document.implementation.createHTMLDocument().adoptNode(panel)
            }
          }
          return true
        },
      })
      const copy = new DOMParser().parseFromString(
        decodeURIComponent(svg.split(',')[1]),
        'image/svg+xml',
      )
      expect(
        copy
          .querySelector<HTMLElement>('slot > div')!
          .style.getPropertyPriority('display'),
      ).toBe('')
    } finally {
      host.remove()
    }
  },
)
