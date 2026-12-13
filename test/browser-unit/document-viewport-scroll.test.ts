import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'

const moduleURL = '/test/browser/fixtures/document-viewport-scroll.mjs'

test.each(['styled', 'horizontal', 'body-hidden'])(
  'document viewport %s preserves scroll position and paint',
  async (kind) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkDocumentViewportScroll(
      api,
      async (id: string) =>
        fixture.readViewportScreenshot(
          await commands.screenshotScrollSource('#' + id),
        ),
      kind,
    )
    expect(result.sourceUnchanged).toBe(true)
    expect(result.offsets).toEqual(kind === 'horizontal' ? [45, 0] : [0, 55])
    expect(result.differentChannels).toBe(0)
    expect(result.implicitSizes).toEqual(
      Array.from({ length: 3 }, () => ({
        size: [240, 120],
        differentChannels: 0,
        paintedTrack: result.paintedTrack,
        paintedThumb: result.paintedThumb,
      })),
    )
    if (result.expectedScrollbar) {
      expect(result.paintedTrack).toEqual([241, 241, 241, 255])
      expect(result.paintedThumb).toEqual([136, 136, 136, 255])
    }
    if (kind === 'styled') {
      expect(result.body).toMatchObject({
        rootTag: 'body',
        overflowY: 'visible',
      })
      expect(result.bodyDefault).toMatchObject({
        size: result.bodySize,
        rootTag: 'body',
        overflowY: 'visible',
      })
      expect(result.partialCrop).toMatchObject({
        size: result.partialCropSize,
        overflowY: 'visible',
      })
      expect(result.crop).toMatchObject({
        size: [180, 90],
        overflowY: 'visible',
      })
      expect(result.options).toMatchObject({
        overflowY: 'hidden',
        overflowPriority: '',
        rootBackground: 'magenta',
        bodyBackground: 'rgb(221, 238, 136)',
      })
      expect(result.callback).toMatchObject({
        overflowY: 'scroll',
        overflowPriority: '',
        rootBackground: 'cyan',
        bodyBackground: 'rgb(221, 238, 136)',
      })
    } else if (kind === 'body-hidden') {
      expect(result.bodyCallback.bodyOverflowY).toBe('scroll')
    }
  },
)
