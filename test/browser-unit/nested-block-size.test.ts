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
