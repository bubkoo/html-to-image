import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'
import { prepareRootLayout } from '../../src/root-layout'

const moduleURL = '/test/browser/fixtures/root-layout.mjs'

async function readNative(id: string) {
  const png = await commands.screenshotScrollSource('#' + id)
  const image = new Image()
  image.src = 'data:image/png;base64,' + png
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

test.each(['left:181px;top:127px', 'right:37px;bottom:42px'])(
  'a fixed capture root is rebased from its viewport insets (%s)',
  async (insets) => {
    const root = document.createElement('div')
    root.style.cssText =
      'position:fixed;width:70px;height:40px;background:#15a53d;' + insets
    document.body.append(root)
    const original = root.getAttribute('style')
    try {
      const options = { pixelRatio: 1, skipFonts: true }
      const image = await api.toImageData(root, options)
      expect([image.width, image.height]).toEqual([70, 40])
      expect(Array.from(image.data.slice(0, 4))).toEqual([21, 165, 61, 255])

      const shifted = await api.toImageData(root, {
        ...options,
        onClone({ root: copy }) {
          copy.style.left = '4px'
          copy.style.top = '3px'
        },
      })
      expect(Array.from(shifted.data.slice(0, 4))).toEqual([0, 0, 0, 0])
      const center = (20 * shifted.width + 35) * 4
      expect(Array.from(shifted.data.slice(center, center + 4))).toEqual([
        21, 165, 61, 255,
      ])
      expect(root.getAttribute('style')).toBe(original)
    } finally {
      root.remove()
    }
  },
)

const nativeCases = [
  'zero-margin',
  'margin-top16',
  'margin-left16',
  'margin-top-left16',
  'margin-auto-horizontal',
  'margin-auto-flex',
  'margin-left-percentage',
  'margin-top-percentage',
  'collapse-through-parent',
  'collapsed-child-zero-root-margin',
  'collapsed-child-root-margin16',
  'contained-child-margin-control',
  'negative-margin-control',
  'columns',
  'content-visibility-hidden',
  'content-visibility-auto',
  'flex-through-contents',
  'grid-item',
  'contained-relative-child',
  'empty-prefix',
  'nested-empty-prefix',
  'nested-text-barrier',
  'nested-whitespace-barrier',
  'fieldset-content',
  'important-root',
  'important-child',
  'nested-fieldset',
  'zero-height-image',
  'nonzero-bottom',
  'selected-logical-bottom',
  'selected-priority-bottom',
  'policy-logical-bottom',
]

nativeCases.forEach((kind) => {
  test(`root layout ${kind} matches its source border box`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkRootLayout(api, kind, readNative)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.differentChannels).toBe(0)
    if (kind.endsWith('-bottom')) expect(result.preservedBottom).toBe('12px')
    if (kind === 'selected-priority-bottom')
      expect(result.preservedPriority).toBe('important')
    if (kind === 'policy-logical-bottom')
      expect(result.policyCalls).toEqual([1, 1, 1])
  })
})

test.each([
  'absolute-inline',
  'absolute-auto-size',
  'relative-end',
  'external-logical',
  'options-end',
  'clone-logical-end',
  'zero-options-end',
  'zero-clone-logical-end',
  'node-same-value',
  'retained-winner-switch',
  'retained-cascade-old-important',
  'retained-cascade-author-important',
  'retained-cascade-opposite-edges',
  'retained-cascade-same-value-inline',
  'retained-cascade-inline-options',
  'retained-cascade-css-text-fallback',
  'retained-cascade-inline-removal-fallback',
  'retained-cascade-logical-fallback',
  'retained-cascade-external-fallback',
  'retained-cascade-external-nested-fallback',
  'retained-cascade-cssom-edit-fallback',
  'retained-cascade-author-media-fallback',
  'retained-layer-important-order',
  'retained-layer-normal-order',
  'retained-layer-explicit-options',
  'retained-layer-external-order',
  'retained-layer-filtered-order',
  'retained-layer-anonymous-fallback',
  'retained-layer-hook-fallback',
  'retained-logical-horizontal',
  'retained-logical-hook-color',
  'retained-logical-hook-same-physical',
  'retained-logical-hook-new-logical',
  'retained-logical-hook-authored-flow',
  'retained-logical-upright',
  'retained-mixed-logical-order',
  'retained-mixed-auto-fallback',
  'retained-mixed-same-value-option',
  'retained-mixed-hook-color',
  'retained-mixed-hook-same-physical',
  'retained-mixed-hook-same-logical',
  'retained-mixed-hook-new-logical',
  'retained-mixed-ambiguous-alias',
  'retained-mixed-ambiguous-priority',
  'retained-mixed-changing-flow',
  'retained-mixed-serialized-flow',
  'retained-mixed-serialized-flow-webkit',
  'retained-mixed-authored-flow',
  'retained-mixed-upright-bottom',
  'fixed-viewport-start',
  'fixed-viewport-end',
  'fixed-viewport-auto-size',
  'fixed-external-contained',
  'fixed-external-translated',
  'fixed-multiple',
  'fixed-viewport-child-translated',
  'fixed-external-child-translated',
  'fixed-hook-node-color',
  'fixed-hook-node-same',
  'fixed-hook-clone-color',
  'fixed-hook-clone-same',
  'fixed-hook-node-110',
  'fixed-hook-node-translated-same',
  'fixed-hook-clone-translated-110',
  'fixed-hook-clone-translated-transform',
  'fixed-hook-clone-axis',
  'fixed-hook-clone-margin',
  'fixed-hook-clone-anchor',
  'fixed-hook-clone-stylesheet',
  'zero-fixed-hook',
])(
  'root insets preserve native layout and author intent for %s',
  async (kind) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkRootInsets(api, kind, readNative)
    const origin =
      kind.startsWith('retained-cascade-external-') ||
      kind === 'retained-cascade-cssom-edit-fallback'
        ? [7, 5]
        : kind.startsWith('zero-')
          ? [0, 0]
          : [24, 16]
    if (
      kind === 'retained-logical-upright' ||
      kind === 'retained-mixed-upright-bottom'
    ) {
      const left = kind === 'retained-logical-upright' ? 124 : 12
      expect(result.sourceBox).toEqual([left, expect.any(Number), 160, 80])
      expect([24, 136]).toContain(result.sourceBox[1])
    } else if (kind === 'retained-mixed-auto-fallback') {
      expect(result.sourceBox).toEqual([0, 16, 160, 80])
    } else expect(result.sourceBox).toEqual([...origin, 160, 80])
    expect(result.sourceUnchanged).toBe(true)
    expect(result.nativeDifferentChannels).toBe(0)
    if (kind.startsWith('retained-mixed-serialized-flow')) {
      const prefixUnsupported = kind.endsWith('-webkit') && !result.prefixedWritingModeSupported
      expect(result.serializedFlowInsets).toEqual(prefixUnsupported ? ['auto', 'auto'] : ['24px', '16px'])
    } else expect(result.differentChannels).toBe(0)
    if (kind === 'retained-cascade-author-media-fallback')
      expect(result.sourceMatchesAuthorMedia).toBe(false)
    if (kind === 'retained-layer-hook-fallback')
      expect(result.hookLeft).toBe('24px')
    if (kind.includes('fixed')) {
      expect(result.fixedAnchor).toBe(
        kind.startsWith('fixed-external-') ? 'outer' : 'viewport',
      )
      if (kind === 'fixed-viewport-auto-size')
        expect(result.fixedBox).toEqual([24, 24, 25, 20])
      if (kind === 'fixed-external-contained')
        expect(result.fixedBox).toEqual([-6, -3, 23, 17])
      if (kind === 'zero-fixed-hook')
        expect(result.authorFixedAnchor).toBe(true)
      if (kind.startsWith('fixed-hook-')) {
        expect(result.seen).toEqual({
          root: ['24px', '16px'],
          fixed: ['90px', '70px'],
        })
        expect(result.placementMatches, JSON.stringify(result.placement)).toBe(
          true,
        )
      }
    }
  },
)

test.each([
  {
    kind: 'fractional-root',
    pixelAligned: [false, true],
    anchors: ['viewport'],
  },
  {
    kind: 'fractional-child',
    pixelAligned: [true, false],
    anchors: ['viewport'],
  },
  {
    kind: 'fractional-ancestor',
    pixelAligned: [true, true],
    anchors: ['outer'],
  },
  { kind: 'root-anchor', pixelAligned: [true, true], anchors: ['root'] },
  {
    kind: 'nested-anchor',
    pixelAligned: [true, true, true],
    anchors: ['viewport', 'nested'],
    rebased: true,
  },
  {
    kind: 'nested-anchor-only',
    pixelAligned: [true, true],
    anchors: ['nested'],
    rebased: true,
  },
  {
    kind: 'nested-anchor-scaled',
    pixelAligned: [true, true, true],
    anchors: ['viewport', 'nested'],
  },
  {
    kind: 'child-fractional-transform',
    pixelAligned: [true, true],
    anchors: ['viewport'],
  },
  {
    kind: 'child-scale-transform',
    pixelAligned: [true, true],
    anchors: ['viewport'],
  },
])(
  'fixed inset placement matches its anchor for $kind',
  async ({ kind, pixelAligned, anchors, rebased }) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkFixedRootPlacement(api, kind, readNative)
    expect(result.pixelAligned).toEqual(pixelAligned)
    expect(result.sourceAnchors).toEqual(anchors)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.nativeDifferentChannels).toBe(0)
    expect(result.differentChannels).toBe(0)
    expect(result.frozenPlacement).toEqual(result.expectedPlacement)
    if (rebased) expect(result.legacyDifferentChannels).toBeGreaterThan(0)
  },
)

test.each([
  { allowFractionalFixed: true, onCloneNode: true, records: true },
  { allowFractionalFixed: false, onCloneNode: true, records: false },
  { allowFractionalFixed: true, onCloneNode: false, records: false },
])(
  'fractional fixed records follow the raster gate and fixed-hook plan',
  ({ allowFractionalFixed, onCloneNode, records }) => {
    const root = document.createElement('div')
    root.style.cssText =
      'position:absolute;left:24px;top:16px;width:160px;height:80px;display:block;background:#173b73'
    const fixed = document.createElement('div')
    fixed.style.cssText =
      'position:fixed;left:89.75px;top:70px;width:23px;height:17px;background:#e33a5c;transform:translate(7.25px,4px)'
    root.append(fixed)
    document.body.append(root)
    try {
      const plan = prepareRootLayout(
        root,
        onCloneNode ? { onCloneNode() {} } : {},
        undefined,
        allowFractionalFixed,
      )
      if (records) {
        expect(plan.fractionalFixed).toBeInstanceOf(Map)
        expect(plan.fixedHooks?.fractional).toBe(plan.fractionalFixed)
      } else {
        expect(plan.fractionalFixed).toBeUndefined()
        expect(plan.fixedHooks?.fractional).toBeUndefined()
      }
    } finally {
      root.remove()
    }
  },
)

const intents = [
  'style-margin',
  'clone-margin',
  'node-margin',
  'style-zero',
  'transform-scale(0.5)',
  'transform-scale(2)',
  'transform-translateX(8px)',
  'border-dimensions',
  'clone-zero',
  'node-zero',
  'style-logical',
  'clone-logical',
  'node-logical',
  'child-physical',
  'child-logical',
  'child-logical-zero-root',
  'clone-physical-important',
  'clone-new-style',
]

intents.forEach((kind) => {
  test(`root layout preserves explicit ${kind}`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkRootLayoutIntent(
      api,
      kind,
      readNative,
      async (record: unknown) => {
        await commands.recordScrollbarBoxEvidence(JSON.stringify(record))
      },
    )
    expect(result.sourceUnchanged).toBe(true)
    expect(result.differentChannels).toBe(0)
    expect(result.alphaDifferentPixels).toBe(0)
    if (kind.endsWith('margin')) expect(result.topLeftAlpha).toBe(0)
  })
})

const cascadeCases = [
  'color-only',
  'loser-winner',
  'equal-loser-winner',
  'new-rule16',
  'inline0',
  'inline16',
  'inline24',
  'style-text16',
  'mixed-normal-important',
  'normal-loser-winner',
  'non-target-insert',
  'selected-margin',
  'selected-no-margin',
  'named-form',
  'initially-unmatched',
  'child-shorthand',
  'layer',
  'layer-order-important',
  'layer-order-normal',
  'layer-unlayered-important',
  'layer-anonymous-important',
  'layer-nested-important',
  'layer-new-rule16',
  'layer-unwrap',
  'layer-document-order',
  'layer-embedded-mask',
  'unknown-style-attribute',
  'removed-style-new16',
  'late-layer',
  'unknown-late-duplicate',
  'comments-uri',
]

cascadeCases.forEach((kind) => {
  test(`root cascade ${kind} ${kind.startsWith('unknown-') ? 'keeps prior unsupported output' : 'preserves native intent and exact alpha'}`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkRootMarginCascade(
      api,
      kind,
      readNative,
      async (record: unknown) => {
        await commands.recordScrollbarBoxEvidence(JSON.stringify(record))
      },
    )
    expect(result.sourceUnchanged).toBe(true)
    expect(result.rawStyleAtHook).toBe(true)
    if (kind === 'layer-embedded-mask') expect(result.embeddedMask).toBe(true)
    if (kind === 'comments-uri') {
      expect(result.hasPrivateMath).toBe(true)
      expect(result.unrelatedBytesPreserved).toBe(true)
    }
    if (kind === 'removed-style-new16' || kind === 'unknown-late-duplicate') {
      expect(result.authorStylePreserved).toBe(true)
      expect(result.hasPrivateMath).toBe(false)
    }
    if (kind.startsWith('unknown-')) {
      // A safety negative: desired native rendering STILL fails. Not a fix.
      expect(result.differentChannels).toBeGreaterThan(0)
      expect(result.priorDifferentChannels).toBe(0)
      expect(result.priorAlphaDifferentPixels).toBe(0)
      expect(result.hasPrivateMath).toBe(false)
    } else {
      expect(result.differentChannels).toBe(0)
      expect(result.alphaDifferentPixels).toBe(0)
    }
  })
})

test.each(['flat', 'layered'])(
  'physical root margin shorthands in %s CSS match every longhand and callback',
  async (styles) => {
    const shorthandURL = '/test/browser/fixtures/root-margin-shorthand.mjs'
    const fixture = await import(/* @vite-ignore */ shorthandURL)
    const result = await fixture.checkRootMarginShorthand(
      api,
      styles === 'layered',
    )
    expect(result, JSON.stringify(result.rows)).toMatchObject({
      sourceUnchanged: true,
      rawStyleAtHook: true,
      nativeMarginsMatch: true,
      dimensionsMatch: true,
      differentChannels: 0,
      alphaDifferentPixels: 0,
    })
  },
)

;['baseline', 'physical-clear', 'logical-clear'].forEach((mode) => {
  test(`selected inline end priorities preserve the native source border-box snapshot: ${mode}`, async () => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkAmbiguousMarginEnd(
      api,
      readNative,
      async (record: unknown) => {
        await commands.recordScrollbarBoxEvidence(JSON.stringify(record))
      },
      mode,
    )
    expect(result.sourceComputedEnd).toBe(
      mode === 'logical-clear' ? '24px' : '12px',
    )
    if (mode === 'baseline') {
      expect(result.cloneEnd).toBe('12px')
      expect(result.cloneEndPriority).toBe('important')
    } else {
      expect(result.callbackValue).toBe('16px')
      expect(result.callbackPriority).toBe('')
    }
    expect(result.sourceUnchanged).toBe(true)
    expect(result.nativeDifferentChannels).toBe(0)
  })
})
