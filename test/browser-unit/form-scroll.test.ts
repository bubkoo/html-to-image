import { expect, test } from 'vitest'
import * as api from '../../src'

test.each(['all', 'frame', 'owner', 'snap'])(
  'keeps the scroll position when a field hides a form selector (%s)',
  async (mode) => {
    const path = '/test/browser/fixtures/form-scroll.mjs'
    const { checkFormScroll } = await import(/* @vite-ignore */ path)
    expect(await checkFormScroll(api, mode)).toBe(true)
  },
)

test('retains querySelector errors when checking the scrollbar owner', async () => {
  const form = document.createElement('form')
  const sheet = document.createElement('style')
  sheet.textContent =
    '#form-owner::-webkit-scrollbar{width:8px;background:lime}'
  form.style.cssText = 'width:64px;height:40px'
  form.innerHTML =
    '<div id="form-owner" style="height:40px;overflow-y:scroll"><div style="height:80px"></div></div>'
  document.body.append(sheet, form)
  let reads = 0
  const error = new Error('Custom scrollbar owner query failed')
  try {
    const result = api.toSvg(form, {
      skipFonts: true,
      onClone({ root }) {
        // A style URL bypasses the earlier singular query in SVG discovery.
        ;(root as HTMLElement).style.setProperty('--marker', 'url(#missing)')
        Object.defineProperty(root, 'querySelector', {
          get() {
            reads += 1
            return function (this: Element, selector: string) {
              if (this === root && selector.startsWith('.')) throw error
              throw new Error('Unexpected selector or receiver')
            }
          },
        })
      },
    })
    if (CSS.supports('selector(::-webkit-scrollbar)')) {
      await expect(result).rejects.toBe(error)
      expect(reads).toBe(1)
    } else {
      await expect(result).resolves.toContain('image/svg+xml')
      expect(reads).toBe(0)
    }
  } finally {
    form.remove()
    sheet.remove()
  }
})
