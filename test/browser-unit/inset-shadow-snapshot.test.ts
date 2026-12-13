import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import * as api from '../../src'
import {
  normalizeInsetShadows,
  prepareInsetShadowSnapshot,
} from '../../src/inset-shadow-snapshot'

const moduleURL = '/test/browser/fixtures/inset-shadow-snapshot.mjs'
declare const __INSET_SHADOW_TEST_DPR__: number
const pixelRatio =
  typeof __INSET_SHADOW_TEST_DPR__ === 'number' ? __INSET_SHADOW_TEST_DPR__ : 1

declare module 'vitest/browser' {
  interface BrowserCommands {
    screenshotInsetShadowNative(selector: string): Promise<string>
  }
}

async function nativeImage(id: string) {
  const png =
    pixelRatio === 1
      ? await commands.screenshotScrollSource('#' + id)
      : await commands.screenshotInsetShadowNative('#' + id)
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

test.each([
  'native-padding-shadow',
  'overlap-auto',
  'overlap-positive',
  'signed-order',
  'retry',
])(
  'private inset strips preserve native pixels and positioned content: %s',
  async (kind) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const result = await fixture.checkInsetShadowSnapshot(
      api,
      kind,
      nativeImage,
      pixelRatio,
    )
    await commands.recordScrollbarBoxEvidence(
      JSON.stringify({
        ...result,
        engine: server.browser,
        kind: `inset-bands-dpr${pixelRatio}-${kind}`,
        nativeDifferentChannels: result.differentChannels,
      }),
    )
    console.warn(
      'INSET_SHADOW_NATIVE',
      JSON.stringify({ engine: server.browser, ...result }),
    )
    expect(result.differentChannels).toBe(0)
    expect(result.pixelRatio).toBe(pixelRatio)
    expect(result.devicePixelRatio).toBe(pixelRatio)
    expect(result.dimensions).toEqual(result.nativeDimensions)
    expect(
      result.sourceUnchanged &&
        result.publicSVGUnchanged &&
        result.publicRetainsShadow,
    ).toBe(true)
    expect(
      (result.privateRemovesShadow || result.privateSourceUnchanged) &&
        result.originalChildrenUnchanged &&
        result.secondReadUsesCache,
    ).toBe(true)
    expect(result.addedBands).toEqual(
      Array(result.attempts).fill(
        result.privateRemovesShadow ? (kind === 'signed-order' ? 3 : 2) : 0,
      ),
    )
    expect(result.imageDraws).toBe(result.attempts)
    expect(result.imageLoads).toBe(result.attempts)
  },
)

function snapshot(
  owner = '',
  content = '<div style="display:block;position:absolute;left:2px;top:2px;width:4px;height:4px;background-color:blue"></div>',
  extra = '',
) {
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">${extra}<foreignObject width="100%" height="100%" x="0" y="0"><div xmlns="http://www.w3.org/1999/xhtml" style="display:block;position:absolute;left:0;top:0;width:40px;height:40px;background-color:white"><div id="owner" style="display:block;position:relative;width:40px;height:40px;background-color:green;box-shadow:inset 10px 0 red;${owner}">${content}</div></div></foreignObject></svg>`,
    )
  )
}

test('the isolated inset adapter preserves every pixel of a positioned child above its shadow', async () => {
  const source = snapshot()
  const prepared = prepareInsetShadowSnapshot(source, 40, 40)
  expect(prepared).not.toBe(source)
  const image = new Image()
  image.src = prepared
  await image.decode()
  expect([image.naturalWidth, image.naturalHeight]).toEqual([40, 40])
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 40
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  const expected = new Uint8ClampedArray(40 * 40 * 4)
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      expected.set(
        x >= 2 && x < 6 && y >= 2 && y < 6
          ? [0, 0, 255, 255]
          : x < 10
            ? [255, 0, 0, 255]
            : [0, 128, 0, 255],
        4 * (y * 40 + x),
      )
    }
  }
  expect(Array.from(context.getImageData(0, 0, 40, 40).data)).toEqual(
    Array.from(expected),
  )
})

test('a refused second shadow insertion restores every owner and original child', () => {
  const source = snapshot(
    '',
    '<div id="inner" style="display:block;position:absolute;left:2px;top:2px;width:4px;height:4px;background-color:blue;box-shadow:inset 1px 0 yellow"></div>',
  )
  const parsed = new DOMParser().parseFromString(
    decodeURIComponent(source.slice(source.indexOf(',') + 1)),
    'image/svg+xml',
  )
  const svg = parsed.documentElement as unknown as SVGElement
  const root = svg.querySelector('foreignObject')!
    .firstElementChild as HTMLElement
  const owner = parsed.getElementById('owner')!
  const inner = parsed.getElementById('inner')!
  const before = new XMLSerializer().serializeToString(parsed)
  const insertBefore = inner.insertBefore
  let refusals = 0
  Object.defineProperty(inner, 'insertBefore', {
    configurable: true,
    value: () => {
      refusals++
      throw new DOMException(
        'Deliberate insertion refusal',
        'HierarchyRequestError',
      )
    },
  })
  try {
    expect(normalizeInsetShadows(svg, root, true)).toBe(false)
    expect(refusals).toBe(1)
    expect(new XMLSerializer().serializeToString(parsed)).toBe(before)
    expect(owner.firstElementChild).toBe(inner)
    expect(inner.parentNode).toBe(owner)
  } finally {
    Object.defineProperty(inner, 'insertBefore', {
      configurable: true,
      value: insertBefore,
    })
  }
})

const unsupported = [
  ['blur', 'box-shadow:inset 10px 0 1px red'],
  ['spread', 'box-shadow:inset 10px 0 0 1px red'],
  ['transparent', 'box-shadow:inset 10px 0 rgba(255,0,0,.5)'],
  ['fractional-offset', 'box-shadow:inset 10.5px 0 red'],
  ['outer-shadow', 'box-shadow:10px 0 red'],
  ['radius', 'border-radius:2px'],
  ['padding', 'padding:1px'],
  ['logical-padding', 'padding-inline-start:1px'],
  ['border', 'border:1px solid red'],
  ['logical-border', 'border-inline-start:1px solid red'],
  ['max-width', 'max-width:20px'],
  ['min-height', 'min-height:50px'],
  ['static', 'position:static'],
  ['scroller', 'overflow:auto'],
  ['clipped-owner', 'overflow:hidden'],
  ['transform', 'transform:translateX(1px)'],
  ['fractional-size', 'width:40.5px'],
  ['fractional-inline-alignment', 'display:inline-block;vertical-align:.5px'],
  ['responsive-size', 'width:80%'],
  ['mask', 'mask-image:linear-gradient(black,black)'],
  ['background-image', 'background-image:linear-gradient(red,red)'],
  ['filter', 'filter:opacity(1)'],
  ['blend', 'mix-blend-mode:multiply'],
  ['custom-property', '--unknown:1px'],
  ['inline-all-initial', 'all:initial!important'],
  ['inline-all-unset', 'all:unset!important'],
  ['negative-stack', 'z-index:-1'],
]

test('unsupported final snapshot geometry and paint retain the exact legacy raster source', () => {
  unsupported.forEach(([kind, declaration]) => {
    const source = snapshot(declaration)
    expect(prepareInsetShadowSnapshot(source, 40, 40), kind).toBe(source)
  })
})

test('in-flow content and structure-sensitive stylesheet rules retain the legacy source', () => {
  const sources = [
    snapshot('', 'visible text'),
    snapshot(
      'white-space:pre;text-decoration:underline;color:blue',
      '\u00a0\u00a0',
    ),
    snapshot('white-space:pre;text-decoration:underline;color:blue', '  '),
    snapshot('', '<![CDATA[visible text]]>'),
    snapshot(
      '',
      '<div style="display:block;position:static;width:4px;height:4px;background:blue"></div>',
    ),
    snapshot(
      '',
      '<div style="display:block;position:absolute;z-index:-1;width:4px;height:4px;background:blue"></div>',
    ),
    snapshot('', undefined, '<style>#owner:empty{opacity:.5}</style>'),
    snapshot(
      '',
      undefined,
      '<style>#owner[style]{background:blue!important}</style>',
    ),
    snapshot(
      '',
      undefined,
      '<style>#owner>div:nth-child(1){background:blue!important}</style>',
    ),
    snapshot('', undefined, '<style>*{background:blue!important}</style>'),
  ]
  sources.forEach((source) =>
    expect(prepareInsetShadowSnapshot(source, 40, 40)).toBe(source),
  )
})

test('fractional, larger, and nonuniform raster requests retain their exact legacy source', async () => {
  const fixture = await import(/* @vite-ignore */ moduleURL)
  for (let index = 0; index < 3; index += 1) {
    const kind = ['fractional-ratio', 'larger-integer-ratio', 'nonuniform'][
      index
    ]
    // eslint-disable-next-line no-await-in-loop
    const result = await fixture.checkUnsupportedInsetRasterSource(api, kind)
    expect(
      result.sourceUnchanged &&
        result.publicSVGUnchanged &&
        result.privateSourceUnchanged,
      kind,
    ).toBe(true)
  }
})
