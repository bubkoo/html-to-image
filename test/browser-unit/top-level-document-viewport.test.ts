import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import * as api from '../../src'

declare module 'vitest/browser' {
  interface BrowserCommands {
    topLevelViewport: (name: string, resize?: boolean) => Promise<string>
  }
}

const fixtureURL = '/test/browser/fixtures/top-level-document-viewport.mjs'
const cases = ['ltr', 'rtl'].flatMap((direction) =>
  ['auto', 'stable', 'stable both-edges']
    .flatMap((gutter) => [
      { gutter, direction, verticalOverflow: false, atInlineEnd: false },
      { gutter, direction, verticalOverflow: true, atInlineEnd: false },
    ])
    .concat([
      {
        gutter: 'stable both-edges',
        direction,
        verticalOverflow: true,
        atInlineEnd: true,
      },
    ]),
)

// The test runner's iframe places an RTL scrollbar on the other edge.
test.runIf(server.browser === 'chromium').each(cases)(
  'top-level $direction viewport with $gutter gutter and vertical overflow $verticalOverflow at end $atInlineEnd',
  async ({ gutter, direction, verticalOverflow, atInlineEnd }) => {
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const name = `top-level-viewport-${crypto.randomUUID()}`
    const popup = window.open('about:blank', name)
    if (!popup) throw new Error('Failed to open the top-level viewport fixture')
    try {
      await commands.topLevelViewport(name, true)
      popup.document.open()
      popup.document.write(
        fixture.topLevelViewportMarkup(gutter, verticalOverflow, direction),
      )
      popup.document.close()
      await fixture.scrollTopLevelViewport(popup, verticalOverflow, atInlineEnd)
      const png = await commands.topLevelViewport(name)
      expect(
        await fixture.compareTopLevelViewport(api, popup, png, atInlineEnd),
      ).toEqual({
        size: [240, 120],
        differentChannels: 0,
        sourceUnchanged: true,
      })
    } finally {
      popup.close()
    }
  },
)
