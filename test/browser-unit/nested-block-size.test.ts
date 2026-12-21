import { expect, test } from 'vitest'
import * as api from '../../src'

const fixtureURL = '/test/browser/fixtures/nested-block-size.mjs'

;[
  'auto',
  'nested-auto',
  'closed-slot-fixed',
  'negative-end',
  'following-margin',
  'following-margin-negative-end',
  'following-margin-fixed',
  'following-margin-dominant-fixed',
  'wrapper-margin',
  'wrapper-margin-negative-end',
  'wrapper-margin-fixed',
  'wrapper-margin-dominant-fixed',
  'nested-opposing-margins',
  'nested-masked-fixed',
  'intervening-boxless',
  'inline-auto',
  'stylesheet-auto',
  'mixed-fixed-important',
  'fixed-inline',
  'fixed-logical',
  'fixed-stylesheet',
  'flow-root',
  'selected-height',
  'clone-height',
  'inline-following-auto',
  'inline-following-margin-node',
  'inline-following-margin-clone',
  'inline-following-fixed',
  'inline-following-clone-fixed',
].forEach((mode) => {
  test(`nested block size preserves the native following box: ${mode}`, async () => {
    const { checkNestedBlockSize } = await import(/* @vite-ignore */ fixtureURL)
    const result = await checkNestedBlockSize(api, mode)
    expect(result.redRows).toEqual(result.expectedRows)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.sourceOffset).toBe(35)
  })
})

test.each([false, true])(
  'keeps the following block positioned after a fractional wrapper (fixed: %s)',
  async (fixed) => {
    const root = document.createElement('div')
    root.style.cssText =
      'position:relative;width:60px;height:100px;padding-top:.4px;background:#fff'
    root.innerHTML = `
      <div style="${fixed ? 'height:50.2px' : ''}">
        <div style="height:50.2px;margin-bottom:24px"></div>
      </div>
      <div style="height:12px;background:#f00000"></div>
    `
    document.body.append(root)
    try {
      const following = root.lastElementChild as HTMLElement
      const middle = following.offsetTop + 6
      const canvas = await api.toCanvas(root, { pixelRatio: 1 })
      const context = canvas.getContext('2d')!
      const sample = (y: number) => [...context.getImageData(30, y, 1, 1).data]
      expect(sample(middle)).toEqual([240, 0, 0, 255])
      expect(sample(fixed ? middle + 24 : middle - 24)).toEqual([
        255, 255, 255, 255,
      ])
    } finally {
      root.remove()
    }
  },
)
