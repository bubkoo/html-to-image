import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'

const fixtureURL = '/test/browser/fixtures/top-level-document-viewport.mjs'
const cases = ['ltr', 'rtl'].flatMap((direction) =>
  ['auto', 'stable', 'stable both-edges'].map((gutter) => ({
    direction,
    gutter,
  })),
)

test.each(cases)(
  '$direction viewport preserves $gutter without a scrollbar reservation',
  async ({ direction, gutter }) => {
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const result = await fixture.checkUnoccupiedViewport(
      api,
      (id: string) => commands.screenshotScrollSource(`#${id}`),
      direction,
      gutter,
    )
    expect(result).toEqual({
      size: [240, 120],
      differentChannels: 0,
      sourceUnchanged: true,
      callbackSize: ['173px', '91px'],
      callbackPriority: 'important',
    })
  },
)
