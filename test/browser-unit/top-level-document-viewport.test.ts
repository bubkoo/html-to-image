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
    ['ltr', 'rtl'].flatMap((direction) => [
      ...['stable', 'stable both-edges'].flatMap((gutter) => [
        ...[
          { atInlineEnd: false, bodyOverflow: false },
          { atInlineEnd: true, bodyOverflow: false },
          { atInlineEnd: false, bodyOverflow: true },
        ].map((scroll) => ({
          direction,
          gutter,
          verticalOverflow: true,
          horizontalOverflow: true,
          oppositeBodyDirection: false,
          ...scroll,
        })),
        ...[false, true].flatMap((bodyOverflow) =>
          [false, true].map((oppositeBodyDirection) => ({
            direction,
            gutter,
            verticalOverflow: true,
            horizontalOverflow: false,
            atInlineEnd: false,
            bodyOverflow,
            oppositeBodyDirection,
          })),
        ),
      ]),
      ...[
        ...['stable', 'stable both-edges'].flatMap((gutter) => [
          { gutter },
          { gutter, atInlineEnd: true },
          { gutter, bodyOverflow: true },
          { gutter, oppositeBodyDirection: true },
          { gutter, oppositeBodyDirection: true, horizontalOverflow: false },
          { gutter, oppositeBodyDirection: true, verticalOverflow: true },
        ]),
        { gutter: 'auto' },
      ].map((variant) => ({
        direction,
        verticalOverflow: false,
        horizontalOverflow: true,
        atInlineEnd: false,
        bodyOverflow: false,
        oppositeBodyDirection: false,
        ...variant,
      })),
    ]),
  )(
  'WebKit top-level $direction with $gutter gutter, end $atInlineEnd, body overflow $bodyOverflow, vertical overflow $verticalOverflow, horizontal overflow $horizontalOverflow and opposite body direction $oppositeBodyDirection',
  async ({
    direction,
    gutter,
    atInlineEnd,
    bodyOverflow,
    verticalOverflow,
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
          verticalOverflow,
          direction,
          false,
          bodyOverflow,
          horizontalOverflow,
          oppositeBodyDirection,
        ),
      )
      popup.document.close()
      const root = popup.document.documentElement
      const horizontalOffset =
        !verticalOverflow && atInlineEnd
          ? (direction === 'rtl' ? -1 : 1) *
            (root.scrollWidth - root.clientWidth)
          : undefined
      await fixture.scrollTopLevelViewport(
        popup,
        verticalOverflow,
        atInlineEnd,
        horizontalOverflow,
        horizontalOffset,
      )
      const single = gutter === 'stable'
      expect(root.clientWidth).toBe(
        !verticalOverflow ? 240 : single ? 230 : 220,
      )
      expect(root.clientHeight).toBe(horizontalOverflow ? 112 : 120)
      if (!verticalOverflow) {
        expect(root.scrollWidth).toBe(horizontalOverflow ? 457 : 240)
        expect(root.scrollHeight).toBe(root.clientHeight)
        if (
          gutter !== 'auto' &&
          horizontalOverflow &&
          !bodyOverflow &&
          !atInlineEnd
        )
          expect(await fixture.checkViewportCloneOverride(api, root)).toEqual({
            callbackSize: ['173px', '91px'],
            callbackPriority: 'important',
            viewport: ['240', '112'],
          })
      }
      const mixedBothAxes =
        verticalOverflow && horizontalOverflow && oppositeBodyDirection
      const png = await commands.topLevelViewport(name)
      expect(
        await fixture.compareTopLevelViewport(
          api,
          popup,
          png,
          !verticalOverflow || (single && direction === 'ltr') ? 0 : 10,
        ),
      ).toEqual({
        size: mixedBothAxes
          ? [root.clientWidth, root.clientHeight]
          : [240, 120],
        differentChannels: mixedBothAxes ? null : 0,
        sourceUnchanged: true,
      })
    } finally {
      popup.close()
    }
  },
)
