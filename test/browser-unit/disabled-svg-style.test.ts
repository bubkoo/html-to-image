import { expect, test } from 'vitest'
import * as api from '../../src'

test('a disabled SVG style cannot repaint the snapshot or request resources', async () => {
  const fixture = '/test/browser/fixtures/disabled-svg-style.mjs'
  const { checkDisabledSVGStyle } = await import(/* @vite-ignore */ fixture)
  expect(await checkDisabledSVGStyle(api)).toBe(true)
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
