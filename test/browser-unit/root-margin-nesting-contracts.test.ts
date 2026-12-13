import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'

const fixtureURL = '/test/browser/fixtures/root-margin-nesting-contracts.mjs'
const cases = [
  'color-quoted',
  'color-comment',
  'color-escaped',
  'color-list',
  'explicit-quoted',
  'explicit-comment',
  'explicit-escaped',
  'explicit-list',
  'unknown-mixed-before',
  'unknown-mixed-after',
  'unknown-group',
  'unknown-layer',
  'untouched',
  'unknown-ancestor',
  'unknown-callback-mixed',
]

test.each(cases)(
  'nested margin %s preserves its complete contract',
  async (kind) => {
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const result = await fixture.checkRootMarginNesting(
      api,
      kind,
      (id: string) => commands.screenshotScrollSource('#' + id),
    )
    const mode = kind.startsWith('unknown-')
      ? 'unknown'
      : kind.startsWith('explicit-')
        ? 'explicit'
        : kind === 'untouched'
          ? 'untouched'
          : 'color'
    expect(result).toEqual({
      kind,
      mode,
      differentChannels: 0,
      alphaDifferentPixels: 0,
      sourceUnchanged: true,
      privateInstalled: mode !== 'unknown',
      legacyStylesRetained: true,
    })
  },
)
