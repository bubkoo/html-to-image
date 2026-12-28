import { expect, test } from 'vitest'
import * as api from '../../src'

test('a disabled SVG style cannot repaint the snapshot or request resources', async () => {
  const fixture = '/test/browser/fixtures/disabled-svg-style.mjs'
  const { checkDisabledSVGStyle } = await import(/* @vite-ignore */ fixture)
  expect(await checkDisabledSVGStyle(api)).toBe(true)
})

test('an SVG style with default display stays disabled', async () => {
  const fixture = '/test/browser/fixtures/disabled-svg-style.mjs'
  const { checkDisabledSVGStyle } = await import(/* @vite-ignore */ fixture)
  expect(await checkDisabledSVGStyle(api, true)).toBe(true)
})

test.each(['active', 'reenabled', 'hook', 'direction', 'disabled'])(
  'retains SVG stylesheet semantics for %s',
  async (mode) => {
    const root = document.createElement('div')
    root.innerHTML = `
      <svg width="16" height="16">
        <style style="display:none">rect{fill:red!important}</style>
        <rect width="16" height="16"/>
      </svg>`
    document.body.append(root)
    try {
      const style = root.querySelector<SVGStyleElement>('svg style')!
      const rule = style.textContent
      if (mode !== 'active') style.disabled = true
      if (mode === 'reenabled') style.disabled = false
      if (mode === 'direction') style.setAttribute('dir', 'AUTO')
      const replacement = 'rect{fill:blue!important}'
      const result = await api.toSvg(root, {
        skipFonts: true,
        onClone:
          mode === 'hook'
            ? ({ root: copy }) => {
                const sheet = copy.querySelector('svg style')!
                expect(sheet.textContent).toEqual(rule)
                sheet.textContent = replacement
              }
            : undefined,
      })
      const svg = new DOMParser().parseFromString(
        decodeURIComponent(result.slice(result.indexOf(',') + 1)),
        'image/svg+xml',
      )
      const text = svg.querySelector('foreignObject svg style')!.textContent
      if (mode === 'disabled') {
        expect(text).not.toContain('fill')
        expect(text).not.toBe('')
      } else {
        expect(text).toBe(mode === 'hook' ? replacement : rule)
      }
    } finally {
      root.remove()
    }
  },
)

test.each(['html', 'inline', 'block', 'nested', 'tref', 'dir'])(
  'preserves disabled sheet text for %s',
  async (mode) => {
    const host = document.createElement('div')
    const rule = 'rect{fill:red!important}'
    host.innerHTML =
      mode === 'html'
        ? `<style style="display:inline">${rule}</style>`
        : `<svg width="16" height="16"><style>${rule}</style></svg>`
    const sheet = host.querySelector('style')!
    if (mode === 'inline' || mode === 'block') sheet.style.display = mode
    if (mode === 'nested') {
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g')
      sheet.parentElement!.append(group)
      group.append(sheet)
      const active = document.createElement('style')
      active.textContent = 'g > style { display: inline }'
      host.append(active)
    }
    if (mode === 'tref')
      sheet.parentElement!.append(
        document.createElementNS('http://www.w3.org/2000/svg', 'tref'),
      )
    if (mode === 'dir') sheet.setAttribute('dir', 'auto')
    document.body.append(host)
    try {
      sheet.sheet!.disabled = true
      const result = await api.toSvg(host, { skipFonts: true })
      const copy = new DOMParser().parseFromString(
        decodeURIComponent(result.slice(result.indexOf(',') + 1)),
        'image/svg+xml',
      )
      expect(copy.querySelector('foreignObject style')!.textContent).toBe(rule)
      expect(sheet.sheet!.disabled).toBe(true)
    } finally {
      host.remove()
    }
  },
)

test('a sheet hidden after its display was copied keeps its visible text', async () => {
  const host = document.createElement('div')
  const sheet = document.createElement('style')
  const rule = 'rect{fill:red!important}'
  sheet.textContent = rule
  sheet.style.display = 'block'
  host.append(sheet)
  document.body.append(host)
  try {
    sheet.sheet!.disabled = true
    const result = await api.toSvg(host, {
      skipFonts: true,
      stylePropertiesForNode(node) {
        if (node === sheet) {
          queueMicrotask(() => {
            sheet.style.display = 'none'
          })
        }
        return undefined
      },
    })
    const copy = new DOMParser().parseFromString(
      decodeURIComponent(result.slice(result.indexOf(',') + 1)),
      'image/svg+xml',
    )
    const frozen = copy.querySelector('foreignObject style') as HTMLStyleElement
    expect(sheet.style.display).toBe('none')
    expect(frozen.style.display).toBe('block')
    expect(frozen.textContent).toBe(rule)
  } finally {
    host.remove()
  }
})
