import { expect, test } from 'vitest'
import * as api from '../../src'

test.each([
  'before',
  'legacy',
  'noop',
  'inactive',
  'resolver',
  'plugin',
  'broken',
  'later',
  'metadata',
])(
  'a pending SVG sibling respects image recovery for %s',
  async (mode) => {
    const fixture = '/test/browser/fixtures/svg-sibling-recovery.mjs'
    const { checkSVGSiblingRecovery } = await import(/* @vite-ignore */ fixture)
    expect(await checkSVGSiblingRecovery(api, mode)).toBe(true)
  },
)
