import { supportedSafari272 } from '../../src/webkit-fractional-grid'
import { expect, test, vi } from 'vitest'
import { commands, server } from 'vitest/browser'
import { createRenderer, toSvg } from '../../src'
import {
  isOpaqueSnapshot,
  mayHaveDownscaledBackground,
  plainBitmapBackground,
  firstJPEGPass,
  firstBitmapPass,
  prepareRasterSnapshot,
} from '../../src/opaque-snapshot'

const modes = [
  'source-white',
  'option-white',
  'callback-transparent',
  'callback-opacity',
  'callback-important-rule',
  'callback-variable',
  'callback-clip',
  'callback-legacy-clip',
  'callback-zoom',
  'callback-image',
] as const
let sequence = 0

function serializedBox(declarations = '') {
  // Captures serialize resolved longhands. A background shorthand leaves
  // reset fields as "initial" in Chromium's inert XML CSSOM.
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><foreignObject width="100%" height="100%" x="0" y="0"><div xmlns="http://www.w3.org/1999/xhtml" style="display:block;position:absolute;left:0;top:0;width:40px;height:40px;background-color:white;${declarations}"><div style="display:block;position:absolute;left:.5px;top:.5px;width:1px;height:1px;background-color:blue"></div></div></foreignObject></svg>`,
    )
  )
}

async function raster(source: string, size: number) {
  const image = new Image()
  image.src = source
  await image.decode()
  expect([image.naturalWidth, image.naturalHeight]).toEqual([size, size])
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, size, size)
}

test.each([
  { name: 'the sole child at its default origin', opaque: true },
  {
    name: 'author-set right and bottom insets',
    declarations: 'right:12px;bottom:9px',
  },
  { name: 'preceding text', preceding: 'text' },
])(
  'checks coverage for a positioned root with $name',
  async ({ opaque = false, declarations = '', preceding = '' }) => {
    const input = serializedBox(declarations)
    const content = input.indexOf(',') + 1
    const markup = decodeURIComponent(input.slice(content))
      .replace('left:0;top:0;', '')
      .replace('><div xmlns=', `>${preceding}<div xmlns=`)
    const source = input.slice(0, content) + encodeURIComponent(markup)
    expect(isOpaqueSnapshot(source, 40, 40)).toBe(opaque)
    if (opaque) {
      const pixels = await raster(source, 40)
      expect(
        pixels.data.every((value, index) => index % 4 !== 3 || value === 255),
      ).toBe(true)
    }
  },
)

test.skipIf(server.browser === 'firefox')('fractional fixed children fold only in a qualified iOS DPR3 raster snapshot', () => {
  const root = document.createElement('div')
  root.style.cssText =
    'position:absolute;left:0px;top:0px;width:40px;height:40px;display:block;background-color:white;overflow:hidden'
  const fixed = document.createElement('div')
  fixed.style.cssText =
    'position:fixed;left:33.75px;top:22px;width:23px;height:17px;background-color:rgb(227, 58, 92);transform:matrix(1, 0, 0, 1, 7.25, 4);transform-origin:11.5px 8.5px'
  root.append(fixed)
  document.body.append(root)
  const source =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      new XMLSerializer().serializeToString(
        new DOMParser().parseFromString(
          '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><foreignObject width="100%" height="100%" x="0" y="0"></foreignObject></svg>',
          'image/svg+xml',
        ).documentElement,
      ),
    )
  const svg = new DOMParser().parseFromString(
    decodeURIComponent(source.slice(source.indexOf(',') + 1)),
    'image/svg+xml',
  ).documentElement
  svg.querySelector('foreignObject')!.append(root)
  const serialized =
    source.slice(0, source.indexOf(',') + 1) +
    encodeURIComponent(new XMLSerializer().serializeToString(svg))
  const fractional = new Map([
    ['0', { x: 7.25, y: 4, width: 23, height: 17 }],
  ])
  const platform = vi.spyOn(navigator, 'platform', 'get')
  const touch = vi.spyOn(CSS, 'supports')
  const userAgent = vi.spyOn(navigator, 'userAgent', 'get')
  const vendor = vi.spyOn(navigator, 'vendor', 'get')
  try {
    platform.mockReturnValue('iPhone')
    touch.mockReturnValue(true)
    userAgent.mockReturnValue(
      'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/27.2 Safari/604.1',
    )
    vendor.mockReturnValue('Apple Computer, Inc.')
    const prepared = prepareRasterSnapshot(
      serialized,
      40,
      40,
      3,
      40,
      40,
      3,
      false,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      true,
      fractional,
    )
    const rewritten = new DOMParser().parseFromString(
      decodeURIComponent(prepared.source.slice(prepared.source.indexOf(',') + 1)),
      'image/svg+xml',
    ).querySelectorAll('div')[1]!
    expect(rewritten.style.left).toBe('41px')
    expect(rewritten.style.top).toBe('26px')
    expect(rewritten.style.transform).toBe('matrix(1, 0, 0, 1, 0, 0)')
    expect(rewritten.style.transformOrigin).toBe('0px 0px')
    expect(fixed.style.left).toBe('33.75px')
    expect(prepared.readFrequently).not.toBe(true)

    platform.mockReturnValue('MacIntel')
    const mac = prepareRasterSnapshot(
        serialized,
        40,
        40,
        3,
        40,
        40,
        3,
        false,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        true,
        fractional,
      )
    expect(mac.source).toBe(serialized)
  } finally {
    platform.mockRestore()
    touch.mockRestore()
    userAgent.mockRestore()
    vendor.mockRestore()
    root.remove()
  }
})

test.each([
  'viewBox="1 1 38 38"',
  'viewBox="0 0 40 40" preserveAspectRatio="xMinYMin slice"',
])('a private scaled raster preserves the authored %s', (viewport) => {
  const input = serializedBox()
  const comma = input.indexOf(',') + 1
  const source =
    input.slice(0, comma) +
    encodeURIComponent(
      decodeURIComponent(input.slice(comma)).replace(
        'viewBox="0 0 40 40"',
        viewport,
      ),
    )
  expect(prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 0, true).source).toBe(
    source,
  )
})

test('grouped generated pseudo rules preserve opacity and the ordinary raster path', async () => {
  const sheet = document.createElement('style')
  sheet.textContent =
    '.density-pseudo::before{content:"";display:block;width:8px;height:8px;background:blue}'
  const root = document.createElement('div')
  root.style.cssText =
    'position:absolute;left:0;top:0;width:40px;height:40px;background-color:white'
  root.innerHTML =
    '<div class="density-pseudo" style="width:10px;height:10px"></div>'.repeat(
      2,
    )
  document.head.append(sheet)
  document.body.append(root)
  try {
    const source = await toSvg(root, { skipFonts: true, pixelRatio: 1 })
    const header = source.slice(0, source.indexOf(',') + 1)
    const svg = new DOMParser().parseFromString(
      decodeURIComponent(source.slice(header.length)),
      'image/svg+xml',
    )
    const merged = svg.querySelector('foreignObject style')!
    const rule = merged.textContent!
    const brace = rule.indexOf('{')
    const selectors = rule.slice(0, brace).split(',')
    expect(selectors).toHaveLength(2)
    const serialize = () =>
      header + encodeURIComponent(new XMLSerializer().serializeToString(svg))
    merged.textContent = selectors
      .map((selector) => selector + rule.slice(brace))
      .join('')
    const separate = serialize()

    const variants = [source, separate]
    variants.forEach((variant) => {
      expect(prepareRasterSnapshot(variant, 40, 40, 1, 40, 40, 2)).toEqual({
        source: variant,
        opaque: true,
      })
    })
    const actual = await raster(source, 40)
    const expected = await raster(separate, 40)
    expect(actual.data.every((value, i) => value === expected.data[i])).toBe(
      true,
    )

    merged.textContent = rule
    const captureRoot = svg.querySelector('foreignObject')!.firstElementChild!
    captureRoot.classList.add(selectors[1].slice(1).split('::')[0])
    expect(isOpaqueSnapshot(serialize(), 40, 40)).toBe(false)
  } finally {
    root.remove()
    sheet.remove()
  }
})

test('identical native scroll targets stay separate for the dense raster proof', async () => {
  const root = document.createElement('div')
  root.style.cssText =
    'position:absolute;left:0;top:0;width:40px;height:40px;background-color:white'
  root.innerHTML =
    '<div style="width:40px;height:20px;overflow:hidden;scrollbar-width:none"><div style="width:40px;height:10px;background-color:red"></div><div style="width:40px;height:40px;background-color:lime"></div></div>'.repeat(
      2,
    ) +
    '<div style="position:absolute;left:.5px;top:.5px;width:2px;height:2px;background-color:blue"></div>'
  document.body.append(root)

  try {
    Array.from(root.children)
      .slice(0, 2)
      .forEach((panel) => {
        panel.scrollTop = 10
        expect(panel.scrollTop).toBe(10)
      })
    const source = await toSvg(root, { skipFonts: true, pixelRatio: 1 })
    const xml = decodeURIComponent(source.slice(source.indexOf(',') + 1))
    const svg = new DOMParser().parseFromString(xml, 'image/svg+xml')
    const layer = svg.documentElement.firstElementChild!
    expect(layer.localName).toBe('style')
    const privateStyle = layer.textContent!
    const rules = Array.from(
      privateStyle.matchAll(/(\.u[a-z0-9]+::before)\{([^{}]+)\}/g),
    )
    expect(rules).toHaveLength(2)
    expect(rules[0][2]).toBe(rules[1][2])
    expect(rules[0][2]).toContain('float:left!important')

    const prepared = prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 2)
    expect(prepared.denseSource).toBeTypeOf('string')
    const image = await raster(prepared.denseSource!, 80)
    ;[20, 60].forEach((y) => {
      const offset = 4 * (y * 80 + 20)
      expect(Array.from(image.data.slice(offset, offset + 4))).toEqual([
        0, 255, 0, 255,
      ])
    })

    layer.textContent = privateStyle
      .replace(rules[1][0], '')
      .replace(rules[0][0], `${rules[0][1]},${rules[1][1]}{${rules[0][2]}}`)
    const merged =
      source.slice(0, source.indexOf(',') + 1) +
      encodeURIComponent(new XMLSerializer().serializeToString(svg))
    const hypothetical = prepareRasterSnapshot(merged, 40, 40, 1, 40, 40, 2)
    expect(hypothetical.opaque).toBe(true)
    expect(hypothetical.denseSource).toBeUndefined()
  } finally {
    root.remove()
  }
})

test('a qualified dense snapshot preserves physical geometry and the original serialization', async () => {
  const source = serializedBox()
  const prepared = prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 2)
  expect(prepared.source).toBe(source)
  expect(prepared.opaque).toBe(true)
  expect(prepared.denseSource).toBeTypeOf('string')
  const parsed = new DOMParser().parseFromString(
    decodeURIComponent(prepared.denseSource!.split(',')[1]),
    'image/svg+xml',
  )
  const svg = parsed.documentElement
  expect(svg.getAttribute('width')).toBe('80')
  expect(svg.getAttribute('height')).toBe('80')
  expect(svg.getAttribute('viewBox')).toBe('0 0 80 80')
  const foreign = svg.querySelector('foreignObject')!
  expect(foreign.getAttribute('width')).toBe('80')
  expect(foreign.getAttribute('height')).toBe('80')
  expect((foreign.firstElementChild as HTMLElement).style.zoom).toBe('2')
  const actual = await raster(prepared.denseSource!, 80)
  const expected = new Uint8ClampedArray(80 * 80 * 4)
  for (let y = 0; y < 80; y++) {
    for (let x = 0; x < 80; x++) {
      expected.set(
        x >= 1 && x < 3 && y >= 1 && y < 3
          ? [0, 0, 255, 255]
          : [255, 255, 255, 255],
        4 * (y * 80 + x),
      )
    }
  }
  expect(Array.from(actual.data)).toEqual(Array.from(expected))
  expect(prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 2)).toEqual(prepared)
})

test.each([
  ['logical start', 'inset-inline-start:4px', 0, 20],
  ['logical margin', 'margin-inline-start:4px', 0, 20],
  ['rounded corner', 'border-radius:12px', 0, 0],
  ['constrained width', 'max-width:20px', 39, 20],
] as const)(
  '%s keeps its transparent edge on the original raster path',
  async (_, declarations, x, y) => {
    const source = serializedBox(declarations)
    expect(isOpaqueSnapshot(source, 40, 40)).toBe(false)
    expect(prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 2)).toEqual({
      source,
      opaque: false,
    })
    const actual = await raster(source, 40)
    expect(actual.data[4 * (y * 40 + x) + 3]).toBe(0)
  },
)

test.each([
  { name: 'matching geometry', position: '100% 100%', reframe: true },
  { name: 'a different authored position', position: '0% 0%', reframe: false },
])('a private integer video crop with $name', async ({ position, reframe }) => {
  const png = (width: number, color: string) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = 20
    const context = canvas.getContext('2d')!
    context.fillStyle = color
    context.fillRect(0, 0, width, 20)
    return canvas.toDataURL()
  }
  const frame = png(48, 'red')
  const crop = png(24, 'blue')
  const input = serializedBox()
  const content = input.indexOf(',') + 1
  const markup = decodeURIComponent(input.slice(content))
  const source =
    input.slice(0, content) +
    encodeURIComponent(
      markup.replace(
        '<div style="display:block;position:absolute;left:.5px;top:.5px;width:1px;height:1px;background-color:blue"></div>',
        `<img src="${frame}" style="display:block;position:absolute;left:5px;top:6px;width:24px;height:20px;object-fit:none;object-position:${position}"/>`,
      ),
    )
  const prepared = prepareRasterSnapshot(
    source,
    40,
    40,
    1,
    40,
    40,
    1,
    false,
    undefined,
    {
      source: frame,
      bitmap: crop,
      nativeCrop: true,
      geometry: ['24px', '20px', '5px', '6px', 'none', '100% 100%'],
    },
  )
  expect(prepared.source === source).toBe(!reframe)
  const pixels = await raster(prepared.source, 40)
  const offset = (8 * 40 + 8) * 4
  expect(Array.from(pixels.data.slice(offset, offset + 4))).toEqual(
    reframe ? [0, 0, 255, 255] : [255, 0, 0, 255],
  )
})

test('unused gradient text does not change the raster context', () => {
  const gradient = 'repeating-linear-gradient(red 0px, blue 5px, red 10px)'
  const styles = [
    '--unused-gradient:' + gradient,
    "background-image:url('data:,repeating-linear-gradient(')",
  ]
  styles.forEach((declarations) => {
    const source = serializedBox(declarations)
    const prepared = prepareRasterSnapshot(source, 40, 40, 1, 40, 40)
    expect(prepared.readFrequently).toBeUndefined()
  })
})

test.runIf(supportedSafari272())(
  'an ordinary gradient uses readback on desktop while preserving the touch platform path',
  () => {
    const source = serializedBox(
      'background-image:linear-gradient(red 0px, blue 5px, red 10px)',
    )
    const supports = vi.spyOn(CSS, 'supports')
    try {
      supports.mockReturnValue(false)
      expect(
        prepareRasterSnapshot(source, 40, 40, 1, 40, 40).readFrequently,
      ).toBe(true)
      supports.mockReturnValue(true)
      expect(
        prepareRasterSnapshot(source, 40, 40, 1, 40, 40).readFrequently,
      ).toBeUndefined()
    } finally {
      supports.mockRestore()
    }
  },
)

test('a repeating background is recognized after another CSS image layer', () => {
  const source = serializedBox(
    "background-image:url('data:,first'), repeating-linear-gradient(red 0px, blue 5px, red 10px)",
  )
  const prepared = prepareRasterSnapshot(source, 40, 40, 1, 40, 40)
  expect(prepared.readFrequently).toBe(supportedSafari272() || undefined)
})

test.skipIf(!supportedSafari272())(
  'native 3x iOS gradient output keeps the default canvas context',
  () => {
    const source = serializedBox(
      'background-image:repeating-linear-gradient(red 0px, blue 5px, red 10px)',
    )
    const supports = vi.spyOn(CSS, 'supports')
    try {
      supports.mockReturnValue(false)
      const desktop = prepareRasterSnapshot(source, 40, 40, 3, 40, 40, 3)
      expect(desktop.readFrequently).toBe(true)

      supports.mockReturnValue(true)
      expect(prepareRasterSnapshot(source, 40, 40, 3, 40, 40, 3)).toEqual({
        source,
        opaque: false,
      })
      const reduced = prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 3)
      expect(reduced.readFrequently).toBe(true)
      const enlarged = prepareRasterSnapshot(source, 40, 40, 3, 40, 40, 2)
      expect(enlarged.readFrequently).toBe(true)
    } finally {
      supports.mockRestore()
    }
  },
)

function scene() {
  const viewport = document.createElement('div')
  viewport.id = 'opaque-snapshot-' + ++sequence
  viewport.style.cssText =
    'position:fixed;left:32px;top:32px;width:40px;height:40px;overflow:hidden;background:white'
  const root = document.createElement('div')
  root.id = viewport.id + '-root'
  root.style.cssText =
    'position:absolute;left:0;top:0;width:40px;height:40px;margin:0;padding:0;border:0;background:white'
  root.innerHTML =
    '<div style="position:absolute;left:8px;top:8px;width:16px;height:16px;background:blue"></div>'
  viewport.append(root)
  document.body.append(viewport)
  return { root, viewport }
}

test.runIf(
  supportedSafari272() &&
    navigator.platform.startsWith('Mac') &&
    !CSS.supports('-webkit-touch-callout', 'none'),
)(
  'preserves native solid polygon edges without making the capture opaque',
  async () => {
    const root = document.createElement('div')
    root.id = 'polygon-clip-' + ++sequence
    root.style.cssText = 'width:80px;height:80px;background:white'
    const child = document.createElement('div')
    child.style.cssText =
      'width:80px;height:80px;background:rgb(38,162,105);clip-path:polygon(0% 0%,100% 0%,0% 100%)'
    root.append(child)
    document.body.append(root)
    const renderer = createRenderer({ pixelRatio: 1 })
    try {
      const native = await raster(
        'data:image/png;base64,' +
          (await commands.screenshotScrollSource('#' + root.id)),
        80,
      )
      const capture = await renderer.capture(root)
      const actual = await capture.toImageData()
      const differences = actual.data.reduce(
        (count, channel, i) => count + Number(channel !== native.data[i]),
        0,
      )
      expect(differences).toBe(0)

      root.style.background = 'transparent'
      const transparent = await renderer.capture(root)
      const transparentPixels = (await transparent.toImageData()).data
      const sample = (x: number, y: number) => {
        const offset = (80 * y + x) * 4
        return [...transparentPixels.slice(offset, offset + 4)]
      }
      expect(sample(12, 12)).toEqual([38, 162, 105, 255])
      expect(sample(68, 68)).toEqual([0, 0, 0, 0])
      const snapshot = await transparent.toSvg()
      const prepared = prepareRasterSnapshot(snapshot, 80, 80, 1, 80, 80, 1)
      expect(prepared.readFrequently).toBe(true)
      expect(prepared.opaque).toBe(false)

      child.textContent = 'Mixed content'
      const mixed = await renderer.capture(root)
      expect(
        prepareRasterSnapshot(await mixed.toSvg(), 80, 80, 1, 80, 80, 1)
          .readFrequently,
      ).toBeUndefined()
      expect(
        prepareRasterSnapshot(snapshot, 80, 80, 1, 40, 40, 1).readFrequently,
      ).toBeUndefined()
    } finally {
      renderer.dispose()
      root.remove()
    }
  },
)

test.each(modes)(
  'final opaque coverage preserves %s output and transparency',
  async (mode) => {
    const source = scene()
    const sourceBefore = source.viewport.outerHTML
    const expected = scene()
    const customize = async (root: HTMLElement) => {
      if (mode === 'callback-transparent')
        root.style.backgroundColor = 'transparent'
      if (mode === 'callback-opacity') root.style.opacity = '.5'
      if (mode === 'callback-important-rule') {
        const style = root.ownerDocument.createElement('style')
        style.textContent = `#${root.id}{background:transparent!important}`
        root.append(style)
      }
      if (mode === 'callback-variable') {
        root.style.setProperty('--author-background', 'transparent')
        root.style.backgroundColor = 'var(--author-background)'
      }
      if (mode === 'callback-clip') root.style.clipPath = 'inset(8px)'
      if (mode === 'callback-legacy-clip')
        root.style.clip = 'rect(8px, 24px, 24px, 8px)'
      if (mode === 'callback-zoom') root.style.zoom = '2'
      if (mode === 'callback-image') {
        const image = root.ownerDocument.createElement('img')
        image.style.cssText =
          'position:absolute;left:0;top:0;width:4px;height:4px'
        image.src =
          'data:image/svg+xml,' +
          encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="2" height="4" fill="red"/></svg>',
          )
        root.append(image)
        // The native oracle is active. The clone document is deliberately
        // inert; the library's resource phase owns its image decoding.
        if (root.ownerDocument.defaultView) await image.decode()
      }
    }
    await customize(expected.root)
    const png = await commands.screenshotScrollSource(
      '#' + expected.viewport.id,
    )
    const reference = new Image()
    reference.src = 'data:image/png;base64,' + png
    await reference.decode()
    const nativeCanvas = document.createElement('canvas')
    nativeCanvas.width = nativeCanvas.height = 40
    const nativeContext = nativeCanvas.getContext('2d')!
    nativeContext.drawImage(reference, 0, 0)
    const native = nativeContext.getImageData(0, 0, 40, 40)
    const getContext = HTMLCanvasElement.prototype.getContext
    const drawImage = CanvasRenderingContext2D.prototype.drawImage
    const opaque = new WeakMap<HTMLCanvasElement, boolean>()
    const imageDraws: boolean[] = []
    HTMLCanvasElement.prototype.getContext = function (...args: unknown[]) {
      if (args[0] === '2d')
        opaque.set(
          this,
          (args[1] as CanvasRenderingContext2DSettings | undefined)?.alpha ===
            false,
        )
      return Reflect.apply(getContext, this, args)
    } as typeof getContext
    CanvasRenderingContext2D.prototype.drawImage = function (
      ...args: unknown[]
    ) {
      const image = args[0]
      if (
        image instanceof HTMLImageElement &&
        image.src.startsWith('data:image/svg+xml')
      )
        imageDraws.push(opaque.get(this.canvas) === true)
      return Reflect.apply(drawImage, this, args)
    } as typeof drawImage
    const renderer = createRenderer({
      pixelRatio: 1,
      skipFonts: true,
      ...(mode === 'option-white' ? { backgroundColor: 'white' } : {}),
      onClone: ({ root }) => customize(root as HTMLElement),
    })
    let capture
    try {
      capture = await renderer.capture(source.root)
      // Pure serialization must not initialize any raster surface.
      const svg = await capture.toSvg()
      expect(imageDraws).toEqual([])
      const actual = await capture.toImageData()
      let differentChannels = 0
      for (let i = 0; i < actual.data.length; i += 4) {
        const alpha = actual.data[i + 3]
        for (let channel = 0; channel < 3; channel += 1) {
          const composite = Math.round(
            (actual.data[i + channel] * alpha + 255 * (255 - alpha)) / 255,
          )
          differentChannels += Number(composite !== native.data[i + channel])
        }
      }
      await commands.recordScrollbarBoxEvidence(
        JSON.stringify({
          engine: server.browser,
          kind: 'opaque-' + mode,
          imageDraws,
          differentChannels,
          corner: Array.from(actual.data.slice(0, 4)),
          blue: Array.from(
            actual.data.slice(4 * (12 * 40 + 12), 4 * (12 * 40 + 12) + 4),
          ),
          frozenSvg: decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
        }),
      )
      expect(imageDraws).toEqual([
        mode === 'source-white' || mode === 'option-white',
      ])
      if (mode === 'callback-opacity') {
        // Encoded RGBA cannot represent alpha .5 exactly. Native white-backed
        // screenshots may round its composite differently by one channel.
        // Assert the full, independent transparent RGBA result instead.
        const expectedRGBA = new Uint8ClampedArray(40 * 40 * 4)
        for (let y = 0; y < 40; y += 1) {
          for (let x = 0; x < 40; x += 1) {
            const i = 4 * (y * 40 + x)
            const blue = x >= 8 && x < 24 && y >= 8 && y < 24
            expectedRGBA.set(blue ? [0, 0, 255, 128] : [255, 255, 255, 128], i)
          }
        }
        expect(Array.from(actual.data)).toEqual(Array.from(expectedRGBA))
      } else expect(differentChannels).toBe(0)
      if (mode === 'callback-legacy-clip') {
        const expectedAlpha = Uint8ClampedArray.from(
          { length: 40 * 40 },
          (_, index) => {
            const x = index % 40,
              y = Math.floor(index / 40)
            return x >= 8 && x < 24 && y >= 8 && y < 24 ? 255 : 0
          },
        )
        expect(actual.data.filter((_, index) => index % 4 === 3)).toEqual(
          expectedAlpha,
        )
      }
      const alpha = (x: number, y: number) => actual.data[4 * (y * 40 + x) + 3]
      if (
        [
          'callback-transparent',
          'callback-variable',
          'callback-important-rule',
          'callback-clip',
        ].includes(mode)
      )
        expect(alpha(0, 0)).toBe(0)
      if (mode === 'callback-opacity') expect(alpha(0, 0)).toBe(128)
      else expect(alpha(12, 12)).toBe(255)
      expect(source.viewport.outerHTML).toBe(sourceBefore)
    } finally {
      capture?.dispose()
      renderer.dispose()
      HTMLCanvasElement.prototype.getContext = getContext
      CanvasRenderingContext2D.prototype.drawImage = drawImage
      expected.viewport.remove()
      source.viewport.remove()
    }
  },
)

test.each([
  ['static', false],
  ['relative', false],
  ['overflow-clip', false],
  ['contain-size', false],
  ['absolute', true],
  ['flow-root', true],
  ['overflow-hidden', true],
  ['contain-layout', true],
  ['contain-paint', true],
  ['contain-content', true],
  ['contain-strict', true],
] as const)(
  'child margin collapse preserves %s coverage and exact RGBA',
  async (mode, opaque) => {
    const source = scene()
    const renderer = createRenderer({
      pixelRatio: 1,
      skipFonts: true,
      onClone: ({ root }) => {
        const copy = root as HTMLElement
        copy.style.position =
          mode === 'absolute'
            ? 'absolute'
            : mode === 'relative'
              ? 'relative'
              : 'static'
        copy.style.display = mode === 'flow-root' ? 'flow-root' : 'block'
        copy.style.overflow =
          mode === 'overflow-hidden'
            ? 'hidden'
            : mode === 'overflow-clip'
              ? 'clip'
              : 'visible'
        copy.style.contain = mode.startsWith('contain-')
          ? mode.slice(8)
          : 'none'
        ;(copy.firstElementChild as HTMLElement).style.cssText =
          'width:16px;height:16px;margin:16px 0 0 8px;background:blue'
      },
    })
    const capture = await renderer.capture(source.root)
    try {
      const actual = await capture.toImageData()
      const expected = new Uint8ClampedArray(40 * 40 * 4)
      for (let y = 0; y < 40; y += 1) {
        for (let x = 0; x < 40; x += 1) {
          const blue = x >= 8 && x < 24 && y >= 16 && y < 32
          expected.set(
            !opaque && y < 16
              ? [0, 0, 0, 0]
              : blue
                ? [0, 0, 255, 255]
                : [255, 255, 255, 255],
            4 * (y * 40 + x),
          )
        }
      }
      expect(Array.from(actual.data)).toEqual(Array.from(expected))
      expect(isOpaqueSnapshot(await capture.toSvg(), 40, 40)).toBe(opaque)
    } finally {
      capture.dispose()
      renderer.dispose()
      source.viewport.remove()
    }
  },
)

test('public canvases keep alpha and cannot mutate the shared opaque raster', async () => {
  const source = scene()
  const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
  const capture = await renderer.capture(source.root)
  try {
    const first = await capture.toCanvas()
    const firstContext = first.getContext('2d')!
    const expected = firstContext.getImageData(0, 0, 40, 40)
    expect(Array.from(expected.data.slice(0, 4))).toEqual([255, 255, 255, 255])
    firstContext.clearRect(0, 0, 40, 40)
    expect(firstContext.getImageData(0, 0, 1, 1).data[3]).toBe(0)
    const encoded = new Image()
    encoded.src = await capture.toPng()
    await encoded.decode()
    const decoded = document.createElement('canvas')
    decoded.width = decoded.height = 40
    const context = decoded.getContext('2d')!
    context.drawImage(encoded, 0, 0)
    expect(Array.from(context.getImageData(0, 0, 40, 40).data)).toEqual(
      Array.from(expected.data),
    )
    expect(Array.from((await capture.toImageData()).data)).toEqual(
      Array.from(expected.data),
    )
    const next = await capture.toCanvas()
    expect(
      Array.from(next.getContext('2d')!.getImageData(0, 0, 40, 40).data),
    ).toEqual(Array.from(expected.data))
  } finally {
    capture.dispose()
    renderer.dispose()
    source.viewport.remove()
  }
})

const maskValue =
  'linear-gradient(to right,black 50%,transparent 50%) 0 fill / 0 / 0 stretch'
const maskProperty = ['-webkit-mask-box-image', 'mask-border'].find(
  (property) => CSS.supports(property, maskValue),
)

test.skipIf(!maskProperty)(
  'final mask-box coverage retains transparent pixels',
  async () => {
    const source = scene()
    const expected = scene()
    expected.root.style.setProperty(maskProperty!, maskValue)
    const png = await commands.screenshotScrollSource(
      '#' + expected.viewport.id,
    )
    const image = new Image()
    image.src = 'data:image/png;base64,' + png
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 40
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    const native = context.getImageData(0, 0, 40, 40)
    const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
    let capture
    try {
      capture = await renderer.capture(source.root)
      const original = await capture.toSvg()
      const parsedSnapshot = new DOMParser().parseFromString(
        decodeURIComponent(original.slice(original.indexOf(',') + 1)),
        'image/svg+xml',
      )
      const svgRoot = parsedSnapshot.documentElement
      const root = svgRoot.querySelector('foreignObject')!
        .firstElementChild as HTMLElement
      // Build a genuine final-SVG mask; legacy mask shorthand embedding can
      // otherwise reset mask-border before serialization.
      Array.from(root.style)
        .filter((name) => name.includes('mask'))
        .forEach((name) => root.style.removeProperty(name))
      root.style.setProperty(maskProperty!, maskValue)
      const svg =
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(new XMLSerializer().serializeToString(svgRoot))
      const replayImage = new Image()
      replayImage.src = svg
      await replayImage.decode()
      const replayCanvas = window.document.createElement('canvas')
      replayCanvas.width = replayCanvas.height = 40
      const replayContext = replayCanvas.getContext('2d')!
      replayContext.drawImage(replayImage, 0, 0)
      const replay = replayContext.getImageData(0, 0, 40, 40)
      await commands.recordScrollbarBoxEvidence(
        JSON.stringify({
          engine: server.browser,
          kind: 'opaque-final-mask-box',
          maskProperty,
          originalNativeStyle: expected.root.getAttribute('style'),
          frozenSvg: decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
          opaque: isOpaqueSnapshot(svg, 40, 40),
          replayLeft: Array.from(
            replay.data.slice(4 * (12 * 40 + 12), 4 * (12 * 40 + 12) + 4),
          ),
          replayRight: Array.from(
            replay.data.slice(4 * (12 * 40 + 32), 4 * (12 * 40 + 32) + 4),
          ),
        }),
      )
      expect(isOpaqueSnapshot(svg, 40, 40)).toBe(false)
      const actual = replay
      expect(actual.data[4 * (12 * 40 + 12) + 3]).toBe(255)
      expect(actual.data[4 * (12 * 40 + 32) + 3]).toBe(0)
      const composite = new Uint8ClampedArray(actual.data.length)
      for (let index = 0; index < actual.data.length; index += 4) {
        const alpha = actual.data[index + 3]
        for (let channel = 0; channel < 3; channel += 1)
          composite[index + channel] = Math.round(
            (actual.data[index + channel] * alpha + 255 * (255 - alpha)) / 255,
          )
        composite[index + 3] = 255
      }
      await commands.recordScrollbarBoxEvidence(
        JSON.stringify({
          engine: server.browser,
          kind: 'opaque-mask-box',
          maskProperty,
          leftAlpha: actual.data[4 * (12 * 40 + 12) + 3],
          rightAlpha: actual.data[4 * (12 * 40 + 32) + 3],
          differentChannels: composite.reduce(
            (count, value, index) =>
              count + Number(value !== native.data[index]),
            0,
          ),
          frozenSvg: decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
        }),
      )
      expect(Array.from(composite)).toEqual(Array.from(native.data))
    } finally {
      capture?.dispose()
      renderer.dispose()
      expected.viewport.remove()
      source.viewport.remove()
    }
  },
)

test('additional SVG presentation cannot turn a transparent snapshot opaque', async () => {
  const source = scene()
  const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
  const capture = await renderer.capture(source.root)
  try {
    const original = await capture.toSvg()
    expect(isOpaqueSnapshot(original, 40, 40)).toBe(true)
    const variants = ['foreign-display', 'svg-opacity']
    await Promise.all(
      variants.map(async (variant) => {
        const doc = new DOMParser().parseFromString(
          decodeURIComponent(original.slice(original.indexOf(',') + 1)),
          'image/svg+xml',
        )
        const svg = doc.documentElement
        const foreign = svg.querySelector('foreignObject')!
        if (variant === 'foreign-display')
          foreign.setAttribute('display', 'none')
        if (variant === 'foreign-transform')
          foreign.setAttribute('transform', 'translate(8 0)')
        if (variant === 'svg-opacity') svg.setAttribute('opacity', '.5')
        const url =
          'data:image/svg+xml;charset=utf-8,' +
          encodeURIComponent(new XMLSerializer().serializeToString(svg))
        expect(isOpaqueSnapshot(url, 40, 40)).toBe(false)
        const image = new Image()
        image.src = url
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 40
        const context = canvas.getContext('2d')!
        context.drawImage(image, 0, 0)
        const actual = context.getImageData(0, 0, 40, 40)
        await commands.recordScrollbarBoxEvidence(
          JSON.stringify({
            engine: server.browser,
            kind: 'opaque-outer-' + variant,
            opaque: isOpaqueSnapshot(url, 40, 40),
            corner: Array.from(actual.data.slice(0, 4)),
            frozenSvg: decodeURIComponent(url.slice(url.indexOf(',') + 1)),
          }),
        )
        expect(actual.data[3]).toBe(variant === 'svg-opacity' ? 128 : 0)
      }),
    )
  } finally {
    capture.dispose()
    renderer.dispose()
    source.viewport.remove()
  }
})

test('opaque classification is lazy and runs once across retries and cached exports', async () => {
  const source = scene()
  const OriginalDOMParser = window.DOMParser
  const drawImage = CanvasRenderingContext2D.prototype.drawImage
  let constructors = 0
  const parsed: { input: string; type: string }[] = []
  let draws = 0
  class CountedDOMParser extends OriginalDOMParser {
    constructor() {
      super()
      constructors += 1
    }
    parseFromString(...args: Parameters<DOMParser['parseFromString']>) {
      parsed.push({ input: String(args[0]), type: args[1] })
      return super.parseFromString(...args)
    }
  }
  window.DOMParser = CountedDOMParser
  CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
    if (
      args[0] instanceof HTMLImageElement &&
      args[0].src.startsWith('data:image/svg+xml')
    )
      draws += 1
    return Reflect.apply(drawImage, this, args)
  } as typeof drawImage
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    stabilizationAttempts: 2,
  })
  let capture
  try {
    capture = await renderer.capture(source.root)
    const atCapture = constructors
    const svg = await capture.toSvg()
    expect(await capture.toSvg()).toBe(svg)
    const xml = decodeURIComponent(svg.slice(svg.indexOf(',') + 1))
    expect(constructors).toBe(atCapture)
    expect(
      parsed.filter(
        (value) => value.input === xml && value.type === 'image/svg+xml',
      ),
    ).toHaveLength(0)
    expect(draws).toBe(0)
    const image = await capture.toImageData()
    expect(image.data[3]).toBe(255)
    expect(
      parsed.filter(
        (value) => value.input === xml && value.type === 'image/svg+xml',
      ),
    ).toHaveLength(1)
    expect(draws).toBe(2)
    const afterRaster = constructors
    await capture.toPng()
    await capture.toImageData()
    expect(constructors).toBe(afterRaster)
    expect(draws).toBe(2)
    expect(await capture.toSvg()).toBe(svg)
  } finally {
    capture?.dispose()
    renderer.dispose()
    window.DOMParser = OriginalDOMParser
    CanvasRenderingContext2D.prototype.drawImage = drawImage
    source.viewport.remove()
  }
})

test('a transparent snapshot can rasterize without reparsing its SVG', async () => {
  const root = document.createElement('div')
  root.style.cssText =
    'position:relative;width:40px;height:40px;background:transparent;overflow:hidden'
  const marker = document.createElement('div')
  marker.style.cssText = 'width:12px;height:12px;background:#136c9d'
  root.append(marker)
  document.body.append(root)
  const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
  const parse = vi.spyOn(DOMParser.prototype, 'parseFromString')
  let capture
  try {
    capture = await renderer.capture(root)
    const svg = await capture.toSvg()
    const xml = decodeURIComponent(svg.slice(svg.indexOf(',') + 1))
    const image = await capture.toImageData()
    expect(Array.from(image.data.slice(0, 4))).toEqual([19, 108, 157, 255])
    expect(Array.from(image.data.slice(-4))).toEqual([0, 0, 0, 0])
    expect(
      parse.mock.calls.filter(
        ([source, type]) => source === xml && type === 'image/svg+xml',
      ),
    ).toHaveLength(0)
    expect(await capture.toSvg()).toBe(svg)
  } finally {
    parse.mockRestore()
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
})

test('aligned SVG pattern edges use the bounded readback context', () => {
  const svg = (effects = '', contents = '', text = '') =>
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
        '<foreignObject width="100%" height="100%" x="0" y="0"><div xmlns="http://www.w3.org/1999/xhtml">' +
        text +
        '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">' +
        '<defs><pattern id="paint" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="green"/></pattern></defs>' +
        '<circle cx="10" cy="10" r="10" fill="url(#paint)" ' +
        effects +
        '/>' +
        '<ellipse cx="30" cy="10" rx="10" ry="6" fill="green"/>' +
        contents +
        '</svg></div></foreignObject></svg>',
    )
  const prepare = (
    source: string,
    qualified = true,
    outputWidth = 40,
    phase = { x: 0, y: 0 },
    nativeRatio = 2,
  ) =>
    prepareRasterSnapshot(
      source,
      40,
      40,
      nativeRatio,
      outputWidth,
      40,
      nativeRatio,
      false,
      undefined,
      undefined,
      undefined,
      undefined,
      qualified ? phase : undefined,
    )
  const source = svg()
  expect(prepare(source)).toMatchObject({ source, readFrequently: true })
  const phase = { x: 0.5, y: 0.75 }
  const fractional = prepare(source, true, 40, phase)
  expect(fractional).toMatchObject({
    source,
    readFrequently: true,
    denseCrop: { x: 0, y: 0 },
  })
  const dense = decodeURIComponent(fractional.denseSource!)
  expect(dense).toContain('viewBox="0 0 82 82"')
  expect(dense).toContain('margin-left: 0.25px')
  expect(dense).toContain('margin-top: 0.375px')
  expect(prepare(source, true, 40, phase, 3).readFrequently).toBeUndefined()
  expect(prepare(source, true, 41, phase).denseSource).toBeUndefined()
  expect(prepare(source, false).readFrequently).toBeUndefined()
  expect(prepare(source, true, 41).readFrequently).toBeUndefined()
  expect(prepare(svg('filter="url(#filter)"')).readFrequently).toBeUndefined()
  expect(
    prepare(svg('', '<text>Mixed content</text>')).readFrequently,
  ).toBeUndefined()
  expect(prepare(svg('', '', 'Visible text')).readFrequently).toBeUndefined()
  expect(
    prepare(svg('', '<circle xmlns="urn:other"/>')).readFrequently,
  ).toBeUndefined()
})

test('the downscale hint rejects other elements and unavailable styles', () => {
  expect(mayHaveDownscaledBackground(document.createElement('img'))).toBe(false)
  const node = document.createElement('div')
  Object.defineProperty(node, 'style', {
    get() {
      throw new Error('Private CSSOM unavailable')
    },
  })
  expect(mayHaveDownscaledBackground(node)).toBe(false)
})

test('direct bitmap proof requires an isolated, bounded, unscaled CSS layer', () => {
  const bitmap = document.createElement('canvas')
  bitmap.width = 40
  bitmap.height = 40
  const url = bitmap.toDataURL()
  const source = (extra = '', content = '') =>
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
        '<foreignObject width="100%" height="100%" x="0" y="0">' +
        '<div xmlns="http://www.w3.org/1999/xhtml" style="display:block;position:static;width:40px;height:40px;overflow:visible;' +
        'background-size:auto;background-position:0% 0%;background-repeat:no-repeat;background-origin:padding-box;background-attachment:scroll;' +
        `background-image:url('${url}');${extra}">${content}</div></foreignObject></svg>`,
    )
  const inspect = (svg: string) => plainBitmapBackground(svg, 40, 40)
  expect(inspect(source())).toMatchObject({ url, width: 40, height: 40 })
  const rejected = [
    'padding-inline-end:1px',
    'border-block-end:1px solid red',
    'background-position:1px 0',
    'background-size:contain',
    'background-attachment:fixed',
    'background-blend-mode:multiply',
    'background-origin:content-box',
    'opacity:0.9',
    'box-shadow:inset 0 0 1px black',
    'transform:translateX(1px)',
    'border-radius:2px',
    'content-visibility:hidden',
    `background-image:url('${url}'),url('${url}')`,
  ]
  rejected.forEach((style) =>
    expect(inspect(source(style)), style).toBeUndefined(),
  )
  expect(inspect(source('', 'text'))).toBeUndefined()
  expect(inspect(source('', '<span/>'))).toBeUndefined()
  expect(inspect(source().padEnd(1_000_001))).toBeUndefined()
  expect(firstJPEGPass(source(), 40, 40)).toBeUndefined()
  expect(firstBitmapPass(source(), 40, 40, false, 'png')).toContain(
    'decoding%3D%22sync%22',
  )
  // A static 40x40 RGBA PNG carrying gAMA=1 must retain ordinary SVG draws.
  const gamma = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAAABGdBTUEAAYagMeiWXwAAABxJREFUeJztwQEBAAAAgiD/r25IQAEAAAAAAHwaGSgAAWCdGXYAAAAASUVORK5CYII='
  const managed = source().replace(encodeURIComponent(url), encodeURIComponent(gamma))
  expect(inspect(managed)?.url).toBe(gamma)
  expect(firstBitmapPass(managed, 40, 40, false, 'png')).toBeUndefined()
  // Only the discarded draw gets a copy. Removing it restores the frozen input.
  const jpeg = (width: number, height: number) => {
    bitmap.width = width
    bitmap.height = height
    return bitmap.toDataURL('image/jpeg')
  }
  const scaledImage = jpeg(640, 400)
  const resized = (extra: string, jpegURL = scaledImage) =>
    source(extra).replace(encodeURIComponent(url), encodeURIComponent(jpegURL))
  const downscale = (style: string) =>
    plainBitmapBackground(resized(style), 40, 40, 'unaligned')
  const sample = 'background-size:128px auto'
  expect(downscale(sample)?.crop).toEqual({ width: 200, height: 200 })
  expect(downscale('background-size:320px auto')?.crop).toEqual({
    width: 80,
    height: 80,
  })
  // Without an aligned source, both orientations must still pass the
  // original bounds. A decoded 400×640 JPEG needs a different crop.
  expect(downscale('background-size:160px auto')?.transposedCrop).toEqual({
    width: 100,
    height: 100,
  })
  expect(
    downscale('background-size:320px auto')?.transposedCrop,
  ).toBeUndefined()
  expect(downscale(sample)?.transposedCrop).toBeUndefined()
  // Only an already eligible JPEG can use the decoded orientation. At
  // DPR 2 its 422.4px tile snaps to 422.5px before source cropping.
  const aligned = (tile: number, url = scaledImage) =>
    plainBitmapBackground(
      resized(`background-size:${tile}px auto`, url),
      40,
      40,
      'aligned',
    )
  expect(aligned(264)?.transposedCrop).toEqual({
    width: Math.fround(40 / Math.fround(264 / 400)),
    height: Math.fround(40 / Math.fround(422.5 / 640)),
  })
  expect(aligned(320)?.transposedCrop).toEqual({ width: 50, height: 50 })
  expect(aligned(320, jpeg(640, 320))?.transposedCrop).toBeUndefined()
  expect(aligned(320, jpeg(640, 300))?.transposedCrop).toBeUndefined()
  // Positive half-device-pixel ties round up. Never round up to
  // establish coverage when the original scaled image is too short.
  expect(aligned(180, jpeg(430, 1376))?.transposedCrop?.height).toBe(
    Math.fround(40 / Math.fround(56.5 / 430)),
  )
  expect(aligned(80, jpeg(240, 483))?.transposedCrop).toBeUndefined()
  expect(aligned(80, jpeg(240, 720))?.transposedCrop).toBeUndefined()
  expect(aligned(320, jpeg(640, 201))).toBeUndefined()
  expect(aligned(400)).toBeUndefined()
  expect(aligned(72)).toBeUndefined()
  // A 4/15 scale rounds up in a FloatSize. The visible source edge
  // falls one float step below 150 pixels for a 40px viewport.
  const edge = 150 - 2 ** -16
  expect(
    plainBitmapBackground(
      resized('background-size:160px auto', jpeg(600, 450)),
      40,
      40,
      'unaligned',
    )?.crop,
  ).toEqual({ width: edge, height: edge })
  const eighth = 'background-size:80px auto'
  expect(downscale(eighth)?.crop).toEqual({ width: 320, height: 320 })
  // At the same scale a shorter JPEG leaves the bottom 10px uncovered.
  expect(
    plainBitmapBackground(resized(eighth, jpeg(640, 240)), 40, 40, 'unaligned'),
  ).toBeUndefined()
  expect(inspect(resized(sample))).toBeUndefined()
  expect(firstJPEGPass(resized(sample), 40, 40)).toBeUndefined()
  const unsupported = [
    'background-size:auto',
    'background-size:400px auto',
    'background-size:64px auto',
    'background-size:319px auto',
    'background-size:320px 200px',
    'background-size:50% auto',
    'background-size:contain',
    'background-size:cover',
    sample + ';background-position:1px 0',
    sample + ';background-repeat:repeat',
    sample + ';clip-path:inset(1px)',
    sample + ';background-blend-mode:multiply',
    sample + ';opacity:0.99',
    sample + ';column-count:2',
    sample + ';column-width:10px',
  ]
  unsupported.forEach((style) => {
    expect(downscale(style), style).toBeUndefined()
  })
  expect(
    plainBitmapBackground(
      resized(sample, bitmap.toDataURL()),
      40,
      40,
      'unaligned',
    ),
  ).toBeUndefined()
  const scaledChild = decodeURIComponent(resized(sample).split(',')[1]).match(
    /<div .*<\/div>/,
  )![0]
  const columns = source('column-count:2;background-image:none', scaledChild)
  expect(plainBitmapBackground(columns, 40, 40, 'unaligned')).toBeUndefined()
  const image = jpeg(640, 201)
  const original = source().replace(
    encodeURIComponent(url),
    encodeURIComponent(image),
  )
  const sibling = encodeURIComponent('<div/>')
  const extraRoot = original.replace(
    '%3C%2FforeignObject',
    sibling + '%3C%2FforeignObject',
  )
  expect(inspect(extraRoot)).toBeUndefined()
  expect(inspect(source('', '<div/><div/>'))).toBeUndefined()
  // A CSSOM exception must leave the ordinary SVG path available.
  const property = vi
    .spyOn(CSSStyleDeclaration.prototype, 'getPropertyValue')
    .mockImplementationOnce(() => {
      throw new Error('Private CSSOM unavailable')
    })
  try {
    expect(inspect(original)).toBeUndefined()
    expect(property).toHaveBeenCalled()
  } finally {
    property.mockRestore()
  }
  // XML decoding accepts both spellings. Only the canonical insertion point is safe.
  const alternative = original.replace('%3CforeignObject', '%3cforeignObject')
  expect(inspect(alternative)?.url).toBe(image)
  expect(firstJPEGPass(alternative, 40, 40)).toBeUndefined()
  const first = firstJPEGPass(original, 40, 40)!
  const layerSize = first.length - original.length
  const emptyId = original.replace(
    '%3Cdiv%20',
    encodeURIComponent('<div id="" '),
  )
  const pad = (extra: number) =>
    emptyId.replace(
      'id%3D%22%22',
      'id%3D%22' +
        'x'.repeat(1_000_000 - layerSize - emptyId.length + extra) +
        '%22',
    )
  expect(firstJPEGPass(pad(0), 40, 40)?.length).toBe(1_000_000)
  expect(inspect(pad(1))?.url).toBe(image)
  expect(firstJPEGPass(pad(1), 40, 40)).toBeUndefined()
  const start = first.indexOf('%3CforeignObject%20')
  const end = first.indexOf('%3CforeignObject%20', start + 1)
  expect(end).toBeGreaterThan(start)
  expect(first.slice(0, start) + first.slice(end)).toBe(original)
  expect(decodeURIComponent(first.slice(start, end))).toContain(
    `decoding="sync" style="display:block;width:640px;height:201px" src="${image}"`,
  )
  expect(
    firstJPEGPass(original.replace('block', 'none'), 40, 40),
  ).toBeUndefined()
  expect(
    inspect(
      source().replace(
        encodeURIComponent(url),
        encodeURIComponent(jpeg(39, 40)),
      ),
    ),
  ).toBeUndefined()
  expect(
    inspect(
      source().replace(
        encodeURIComponent(url),
        encodeURIComponent(jpeg(2049, 2048)),
      ),
    ),
  ).toBeUndefined()
  const wrapped = source(
    'display:flow-root;min-width:auto;min-height:auto;min-inline-size:auto;min-block-size:auto;background-image:none',
    decodeURIComponent(original.split(',')[1]).match(/<div .*<\/div>/)![0],
  )
  expect(inspect(wrapped)).toBeUndefined()
  expect(firstJPEGPass(wrapped, 40, 40)).toContain('decoding%3D%22sync%22')
  // Only the discarded pass may prepare a JPEG under these effects.
  // Painting the bitmap directly would bypass the child's crop or overlay.
  const child = decodeURIComponent(original.split(',')[1]).match(
    /<div .*<\/div>/,
  )![0]
  const nested = (style: string) =>
    source('background-image:none', child.replace('">', style + '">'))
  const gradient = `background-image:linear-gradient(red,blue),url('${image}');`
  const layered = nested(
    gradient + 'background-size:4px 16px,auto;background-blend-mode:normal,normal',
  )
  expect(inspect(layered)).toBeUndefined()
  expect(firstJPEGPass(layered, 40, 40)).toBeUndefined()
  expect(firstJPEGPass(layered, 40, 40, true)).toContain('decoding%3D%22sync%22')
  const prepared = [
    'width:32px',
    'background-position:3px 4px',
    'clip-path:inset(1px 2px)',
    'box-sizing:border-box;padding:2px;background-clip:content-box',
  ]
  prepared.forEach((style) => {
    const frozen = nested(style)
    expect(inspect(frozen), style).toBeUndefined()
    expect(firstJPEGPass(frozen, 40, 40), style).toContain(
      'decoding%3D%22sync%22',
    )
  })
  const unchanged = [
    gradient + 'background-size:4px 16px,auto',
    'background-size:320px auto',
    'background-size:cover',
    'background-size:contain',
    gradient + 'background-size:auto,320px auto',
    gradient + 'background-size:320px auto',
    'background-position:1.5px 2px',
    'clip-path:circle(40%)',
    'width:40.5px',
    'height:41px',
    'padding-inline-end:1px',
  ]
  unchanged.forEach((style) => {
    expect(firstJPEGPass(nested(style), 40, 40), style).toBeUndefined()
  })
  const constrained = wrapped.replace('min-width%3Aauto', 'min-width%3A50px')
  expect(firstJPEGPass(constrained, 40, 40)).toBeUndefined()
  expect(inspect(constrained)).toBeUndefined()
  expect(inspect('data:image/svg+xml,%FF')).toBeUndefined()
})
