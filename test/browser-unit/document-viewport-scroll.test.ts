import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import * as api from '../../src'

const moduleURL = '/test/browser/fixtures/document-viewport-scroll.mjs'

const documentViewportCases = [
  'styled',
  'horizontal',
  'body-hidden',
  'body-clip',
  'both-axes',
  'root-auto',
  'root-scroll',
  'root-hidden',
  'root-clip',
  'root-mixed',
  'root-rtl',
  'root-rtl-scrollbars',
  'independent-body',
  'independent-body-absolute',
  'independent-body-padded',
  'independent-body-scrollbars',
]

test.each(documentViewportCases)(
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
    const independentBody = kind.startsWith('independent-body')
    expect(result.offsets).toEqual([
      kind.startsWith('root-rtl')
        ? -45
        : kind === 'horizontal' ||
            kind === 'both-axes' ||
            kind.startsWith('root-') ||
            independentBody
          ? 45
          : 0,
      kind === 'horizontal' ? 0 : 55,
    ])
    if (independentBody) expect(result.bodyOffsets).toEqual([35, 24])
    expect(
      result.differentChannels,
      JSON.stringify(result.absoluteMarker || result.nativeCorner),
    ).toBe(0)
    if (kind === 'independent-body-scrollbars') {
      expect(result.viewportScrollWidth[1]).toBe(result.viewportScrollWidth[0])
      expect(result.bodyMarginCallback).toBe('19px')
    }
    if (kind === 'independent-body-absolute') {
      expect(result.absoluteMarker).toEqual({
        position: [138, 48],
        native: [235, 39, 204, 255],
        exported: [235, 39, 204, 255],
      })
    }
    expect(result.implicitSizes).toEqual(
      Array.from({ length: 3 }, () => ({
        size: [240, 120],
        differentChannels: 0,
        paintedTrack: result.paintedTrack,
        paintedThumb: result.paintedThumb,
        paintedHorizontalTrack: result.paintedHorizontalTrack,
        paintedHorizontalThumb: result.paintedHorizontalThumb,
        paintedCorner: result.paintedCorner,
      })),
    )
    if (result.expectedScrollbar) {
      expect(result.paintedTrack).toEqual([241, 241, 241, 255])
      expect(result.paintedThumb).toEqual([136, 136, 136, 255])
    }
    if (result.expectedHorizontalScrollbar) {
      expect(result.paintedHorizontalTrack).toEqual([241, 241, 241, 255])
      expect(result.paintedHorizontalThumb).toEqual([136, 136, 136, 255])
    }
    if (result.expectedCorner) {
      expect(result.paintedCorner).toEqual([148, 70, 159, 255])
      if (server.browser === 'chromium')
        expect(result.nativeGutterPixels).toBeGreaterThan(0)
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
      expect(result.plugin).toMatchObject({
        size: [240, 120],
        rootBackground: 'rgba(0, 0, 0, 0)',
        bodyBackground: 'magenta',
      })
    } else if (kind === 'body-clip') {
      expect(result.bodyClip).toMatchObject({
        size: [240, 120],
        overflowX: 'hidden',
        overflowY: 'hidden',
        bodyOverflowX: 'visible',
        bodyOverflowY: 'visible',
      })
      expect(result.bodyCallback.bodyOverflowY).toBe('scroll')
    } else if (kind === 'body-hidden') {
      expect(result.bodyCallback.bodyOverflowY).toBe('scroll')
    }
  },
)
