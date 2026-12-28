import { expect, test, vi } from 'vitest'
import * as api from '../../src'

test('preserves assigned and fallback colors across shadow roots', async () => {
  const fixture = '/test/browser/fixtures/slot-colors.mjs'
  const { checkSlotColors } = await import(/* @vite-ignore */ fixture)
  expect(await checkSlotColors(api)).toBe(true)
})

test.each([
  'callback',
  'plugin',
  'empty',
  'nested',
  'normal',
  'foreground',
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
  if (mode === 'foreground')
    style.textContent = 'slot > * { color:purple!important; background-color:red }'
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
