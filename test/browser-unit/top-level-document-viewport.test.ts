import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import * as api from '../../src'
import { supportedSafari272 } from '../../src/webkit-fractional-grid'

declare module 'vitest/browser' {
  interface BrowserCommands {
    topLevelViewport: (name: string, resize?: boolean) => Promise<string>
  }
}

const fixtureURL = '/test/browser/fixtures/top-level-document-viewport.mjs'
const cases = [
  ...['ltr', 'rtl'].flatMap((direction) =>
    ['auto', 'stable', 'stable both-edges']
      .flatMap((gutter) => [
        {
          gutter,
          direction,
          verticalOverflow: false,
          atInlineEnd: false,
          bodyOverflow: false,
        },
        {
          gutter,
          direction,
          verticalOverflow: true,
          atInlineEnd: false,
          bodyOverflow: false,
        },
      ])
      .concat([
        {
          gutter: 'stable both-edges',
          direction,
          verticalOverflow: true,
          atInlineEnd: true,
          bodyOverflow: false,
        },
      ]),
  ),
  {
    gutter: 'stable both-edges',
    direction: 'ltr',
    verticalOverflow: true,
    atInlineEnd: false,
    bodyOverflow: true,
  },
]

// The test runner's iframe places an RTL scrollbar on the other edge.
test.runIf(server.browser === 'chromium').each(cases)(
  'top-level $direction viewport with $gutter gutter, vertical overflow $verticalOverflow, end $atInlineEnd and body overflow $bodyOverflow',
  async ({
    gutter,
    direction,
    verticalOverflow,
    atInlineEnd,
    bodyOverflow,
  }) => {
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const name = `top-level-viewport-${crypto.randomUUID()}`
    const popup = window.open('about:blank', name)
    if (!popup) throw new Error('Failed to open the top-level viewport fixture')
    try {
      await commands.topLevelViewport(name, true)
      popup.document.open()
      popup.document.write(
        fixture.topLevelViewportMarkup(
          gutter,
          verticalOverflow,
          direction,
          false,
          bodyOverflow,
        ),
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

test
  .runIf(
    server.browser === 'webkit' &&
      navigator.platform.startsWith('Mac') &&
      supportedSafari272(),
  )
  .each(
    ['ltr', 'rtl'].flatMap((direction) =>
      ['stable', 'stable both-edges'].flatMap((gutter) => [
        ...[
          { atInlineEnd: false, bodyOverflow: false },
          { atInlineEnd: true, bodyOverflow: false },
          { atInlineEnd: false, bodyOverflow: true },
        ].map((scroll) => ({
          direction,
          gutter,
          horizontalOverflow: true,
          oppositeBodyDirection: false,
          ...scroll,
        })),
        ...[false, true].flatMap((bodyOverflow) =>
          [false, true].map((oppositeBodyDirection) => ({
            direction,
            gutter,
            horizontalOverflow: false,
            atInlineEnd: false,
            bodyOverflow,
            oppositeBodyDirection,
          })),
        ),
      ]),
    ),
  )(
  'WebKit top-level $direction with $gutter gutter, end $atInlineEnd, body overflow $bodyOverflow, horizontal overflow $horizontalOverflow and opposite body direction $oppositeBodyDirection',
  async ({
    direction,
    gutter,
    atInlineEnd,
    bodyOverflow,
    horizontalOverflow,
    oppositeBodyDirection,
  }) => {
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const name = `top-level-viewport-${crypto.randomUUID()}`
    const popup = window.open('about:blank', name)
    if (!popup) throw new Error('Failed to open the top-level viewport fixture')
    try {
      await commands.topLevelViewport(name, true)
      popup.document.open()
      popup.document.write(
        fixture.topLevelViewportMarkup(
          gutter,
          true,
          direction,
          false,
          bodyOverflow,
          horizontalOverflow,
          oppositeBodyDirection,
        ),
      )
      popup.document.close()
      await fixture.scrollTopLevelViewport(
        popup,
        true,
        atInlineEnd,
        horizontalOverflow,
      )
      const single = gutter === 'stable'
      expect(popup.document.documentElement.clientWidth).toBe(
        single ? 230 : 220,
      )
      expect(popup.document.documentElement.clientHeight).toBe(
        horizontalOverflow ? 112 : 120,
      )
      const png = await commands.topLevelViewport(name)
      expect(
        await fixture.compareTopLevelViewport(
          api,
          popup,
          png,
          single && direction === 'ltr' ? 0 : 10,
        ),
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
