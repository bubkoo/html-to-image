import { expect, test, vi } from 'vitest'
import { commands, server } from 'vitest/browser'
import * as api from '../../src'
import { prepareRasterSnapshot } from '../../src/opaque-snapshot'
import {
  frozenPictureLayer,
  observePictureLayer,
  replaceOpaquePictureLayer,
} from '../../src/picture-layer-readback'
import {
  alignedPictureBitmapSize,
  sourceWebKitRatio,
  supportedSafari272,
  type EmbeddedImagePhase,
} from '../../src/webkit-fractional-grid'

const safari =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15'
const vendor = 'Apple Computer, Inc.'
const fixtureURL = '/test/browser/fixtures/webkit-fractional-grid.mjs'
const responsiveFixtureURL = '/test/browser/fixtures/responsive-fit-grid.mjs'
let sequence = 0
const freshProbe = () =>
  import(
    /* @vite-ignore */ `/src/webkit-fractional-grid.ts?probe-case=${++sequence}`
  ) as Promise<typeof import('../../src/webkit-fractional-grid')>
const probeKind = (value: unknown) =>
  value instanceof HTMLImageElement &&
  value.src.startsWith('data:image/svg+xml')
    ? decodeURIComponent(value.src).match(/data-hti-grid-probe="([^"]+)"/)?.[1]
    : undefined

test('explicit Safari routing rejects unmeasured versions and alternative brands', () => {
  expect(supportedSafari272(safari, vendor)).toBe(true)
  expect(
    supportedSafari272(
      safari
        .replace('Safari/605.1.15', 'Mobile/15E148 Safari/604.1')
        .replace(
          'Macintosh; Intel Mac OS X 10_15_7',
          'iPhone; CPU iPhone OS 18_7 like Mac OS X',
        ),
      vendor,
    ),
  ).toBe(true)
  ;[
    safari.replace('27.2', '27.3'),
    safari.replace('27.2', '27.1'),
    safari.replace('27.2', '27.2.1'),
    safari.replace('605.1.15', '606.1.1'),
    safari + ' CriOS/156.0',
    safari + ' FxiOS/157',
    safari.replace('Version/27.2', 'Chrome/156.0'),
    '',
  ].forEach((ua) => expect(supportedSafari272(ua, vendor)).toBe(false))
  expect(supportedSafari272(safari, 'Google Inc.')).toBe(false)
  expect(supportedSafari272(safari, '')).toBe(false)
})

function pictureBitmap() {
  const canvas = document.createElement('canvas')
  canvas.width = 40
  canvas.height = 36
  const context = canvas.getContext('2d')!
  context.fillStyle = 'rgba(40, 100, 210, .5)'
  context.fillRect(0, 0, 40, 36)
  return canvas.toDataURL()
}

test('picture readback needs the loaded bitmap to fill an unfiltered capture box', async () => {
  const picture = document.createElement('picture')
  picture.style.cssText = 'display:block;width:60px;height:60px'
  const source = document.createElement('source')
  source.srcset = pictureBitmap() + ' 2x'
  const image = document.createElement('img')
  image.style.cssText = 'display:block;width:60px;height:60px'
  picture.append(source, image)
  document.body.append(picture)
  const overflow = document.documentElement.style.overflow
  try {
    await image.decode()
    const size = () =>
      alignedPictureBitmapSize(picture, picture.getBoundingClientRect(), 2)
    expect(size()).toEqual({ width: 40, height: 36 })
    document.documentElement.style.overflow = 'scroll'
    expect(size()).toEqual({ width: 40, height: 36 })
    picture.style.filter = 'blur(1px)'
    expect(size()).toBeUndefined()
    picture.style.filter = ''
    image.style.marginLeft = '1px'
    expect(size()).toBeUndefined()
    image.remove()
    expect(size()).toBeUndefined()
  } finally {
    document.documentElement.style.overflow = overflow
    picture.remove()
  }
})

test('only an aligned, isolated picture qualifies for the original SVG readback', () => {
  const source = pictureBitmap()
  const markup =
    '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" viewBox="0 0 60 60">' +
    '<foreignObject width="100%" height="100%" x="0" y="0">' +
    '<picture xmlns="http://www.w3.org/1999/xhtml" style="display:block;position:static;width:60px;height:60px;background-color:white">' +
    `<source srcset="${source} 2x"/><img style="display:block;position:static;width:60px;height:60px;object-fit:none;object-position:10px 8px"/>` +
    '</picture></foreignObject></svg>'
  const phase = { x: 0, y: 0, alignedPicture: { width: 40, height: 36 } }
  const userAgent = vi
    .spyOn(navigator, 'userAgent', 'get')
    .mockReturnValue(safari)
  const supplier = vi.spyOn(navigator, 'vendor', 'get').mockReturnValue(vendor)
  const platform = vi
    .spyOn(navigator, 'platform', 'get')
    .mockReturnValue('MacIntel')
  const touch = vi.spyOn(CSS, 'supports').mockReturnValue(false)
  const frozenUrl = (text: string) =>
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text)
  const prepare = (text: string, alignment: typeof phase | null = phase) =>
    prepareRasterSnapshot(
      frozenUrl(text),
      60,
      60,
      2,
      60,
      60,
      2,
      false,
      undefined,
      undefined,
      undefined,
      alignment ?? undefined,
    )
  try {
    expect(prepare(markup)).toEqual({
      source: frozenUrl(markup),
      opaque: false,
      readFrequently: true,
    })
    const centered = markup
      .replace('<source ', '\n <!-- image candidates -->\n <source ')
      .replace('10px 8px', '50% 50%')
    expect(prepare(centered).readFrequently).toBe(true)
    const noAlpha =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAkCAIAAAB0Xu9BAAAAS0lEQVR4nO3NMQHAMBDEsI/RFFgRF1HXHAFnyImA1vN+cwJH1mkswsx2jTV4VWqswatSYw1elRpr8KrUWINXpcYavCo11uBVc3n8A7cdAaY0zkpDAAAAAElFTkSuQmCC'
    const rejects = [
      markup.replace('10px 8px', '10.25px 8px'),
      markup.replace('object-fit:none', 'filter:blur(1px);object-fit:none'),
      markup.replace('</picture>', '<span>Ordinary text</span></picture>'),
      markup.replace(
        'background-color:white',
        'padding-left:.5px;background-color:white',
      ),
      markup.replace(' 2x"', ' 3x"'),
      markup.replace('<source ', '<source media="all" '),
      markup.replace(
        '<foreignObject',
        '<style>picture {filter: blur(1px)}</style><foreignObject',
      ),
      markup.replace(source, noAlpha),
    ]
    rejects.forEach((text) => {
      expect(prepare(text)).toEqual({ source: frozenUrl(text), opaque: false })
    })
    expect(
      prepare(markup, { ...phase, alignedPicture: { width: 42, height: 36 } })
        .readFrequently,
    ).toBeUndefined()
    expect(prepare(markup, null).readFrequently).toBeUndefined()
    touch.mockReturnValue(true)
    expect(prepare(markup).readFrequently).toBeUndefined()
  } finally {
    touch.mockRestore()
    platform.mockRestore()
    supplier.mockRestore()
    userAgent.mockRestore()
  }
})

test('dense auto image readback needs aligned geometry and frozen opaque PNG bytes', async () => {
  const imagesURL = '/test/browser/fixtures/auto-none-http-images.mjs'
  const { httpAutoNonePngs } = await import(/* @vite-ignore */ imagesURL)
  const source = httpAutoNonePngs.texture
  const markup =
    '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="64" viewBox="0 0 48 64">' +
    '<foreignObject width="100%" height="100%" x="0" y="0">' +
    '<div xmlns="http://www.w3.org/1999/xhtml" style="display:block;position:static;width:48px;height:64px;background-color:rgba(10,55,20,.5)">' +
    '<img style="display:block;position:static;width:21.125px;height:17.5px;contain:size;object-fit:none;object-position:3px 25%" srcset="' +
    source +
    ' 1.94x"/></div></foreignObject></svg>'
  const mocks = [
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(safari),
    vi.spyOn(navigator, 'vendor', 'get').mockReturnValue(vendor),
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel'),
    vi.spyOn(CSS, 'supports').mockReturnValue(false),
  ]
  const aligned = { x: 0, y: 0, alignedAutoImage: true as const }
  const prepare = (text: string, phase: EmbeddedImagePhase | null = aligned) =>
    prepareRasterSnapshot(
      'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text),
      48,
      64,
      2,
      48,
      64,
      2,
      false,
      undefined,
      undefined,
      undefined,
      phase ?? undefined,
    )

  try {
    const result = prepare(markup)
    expect(
      result.denseSource && decodeURIComponent(result.denseSource),
    ).toContain(';hti-device-grid=1;base64,')
    expect(result.source).toBe(
      'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup),
    )
    expect(result.opaque).toBe(false)
    expect(prepare(markup, null).denseSource).toBeUndefined()
    expect(result.denseImageSmoothingQuality).toBeUndefined()
    const smaller = markup.replace('1.94x', '2.01x')
    const unclipped = smaller.replace('height:17.5px', 'height:24px')
    const atOrigin = unclipped.replace('3px 25%', '0px 0px')
    expect(prepare(atOrigin).denseImageSmoothingQuality).toBe('high')
    expect(prepare(unclipped).denseSource).toBeUndefined()
    const percentOffset = markup
      .replace('width:21.125px;height:17.5px', 'width:15.5px;height:7.5px')
      .replace('3px 25%', '-1.5px 31.25%')
      .replace('1.94x', `${41 / 15.5}x`)
    expect(prepare(percentOffset).denseImageSmoothingQuality).toBe('high')
    expect(
      prepare(percentOffset.replace('31.25%', '30%')).denseSource,
    ).toBeUndefined()
    const clippedAtOrigin = smaller.replace('3px 25%', '0px 0px')
    expect(prepare(clippedAtOrigin).denseImageSmoothingQuality).toBe('high')
    const fractionalClip = clippedAtOrigin
      .replace('width:21.125px;height:17.5px', 'width:20.125px;height:3.125px')
      .replace('0px 0px', '0px -4px')
      .replace('2.01x', `${41 / 20.125}x`)
    expect(prepare(fractionalClip).denseImageSmoothingQuality).toBe('high')
    expect(
      prepare(fractionalClip.replace('width:20.125px', 'width:19.1875px'))
        .denseImageSmoothingQuality,
    ).toBe('high')
    const fractionalPosition = fractionalClip
      .replace('height:3.125px', 'height:3.09375px')
      .replace('0px -4px', '25% 25%')
    const positioned = prepare(fractionalPosition)
    expect(positioned.denseImageSmoothingQuality).toBe('high')
    expect(decodeURIComponent(positioned.denseSource!)).toContain('-4.25px')
    expect(decodeURIComponent(positioned.source)).toContain('25% 25%')
    const positionedBoth = prepare(
      fractionalPosition.replace('width:20.125px', 'width:18.0625px'),
    )
    expect(decodeURIComponent(positionedBoth.denseSource!)).toContain(
      '-0.515625px -4.25px',
    )
    const precisePixels = fractionalClip.replace('0px -4px', '0.25px 0px')
    const offset = {
      ...aligned,
      autoObjectPosition: {
        serialized: '0.25px 0px',
        values: [Math.fround(0.2499996), 0] as [number, number],
      },
    }
    const rasterPosition = (text: string, phase?: EmbeddedImagePhase) => {
      const dense = prepare(text, phase).denseSource
      if (!dense) return
      return new DOMParser()
        .parseFromString(
          decodeURIComponent(dense.slice(dense.indexOf(',') + 1)),
          'image/svg+xml',
        )
        .querySelector('img')?.style.objectPosition
    }
    expect(rasterPosition(precisePixels, offset)).toBe('0.234375px 0px')
    expect(
      rasterPosition(precisePixels.replace('0.25px 0px', '2px 0px'), offset),
    ).toBe('2px 0px')
    const precisePercentage = fractionalClip
      .replace('height:3.125px', 'height:36.125px')
      .replace('0px -4px', '0px 4.6875%')
    const percentageWitness = {
      ...aligned,
      autoObjectPosition: {
        serialized: '0px 4.6875%',
        values: [0, Math.fround(4.68749952)] as [number, number],
      },
    }
    expect(rasterPosition(precisePercentage, percentageWitness)).toBe(
      '0px 0.734375px',
    )
    expect(
      rasterPosition(
        precisePercentage.replace('0px 4.6875%', '0px 30%'),
        percentageWitness,
      ),
    ).toBeUndefined()
    expect(
      prepare(fractionalClip.replace('0px -4px', '0px 0.515625px'))
        .denseImageSmoothingQuality,
    ).toBe('high')
    expect(
      prepare(fractionalClip.replace('0px -4px', '0.51171875px -4px'))
        .denseSource,
    ).toBeUndefined()
    expect(
      prepare(clippedAtOrigin.replace('0px 0px', '0px 0.515625px')).denseSource,
    ).toBeUndefined()
    expect(
      prepare(clippedAtOrigin.replace('height:17.5px', 'height:17.125px'))
        .denseSource,
    ).toBeUndefined()
    expect(
      prepare(markup.replace(source, pictureBitmap())).denseSource,
    ).toBeUndefined()
    expect(
      prepare(markup.replace('contain:size', 'contain:layout')).denseSource,
    ).toBeUndefined()
  } finally {
    mocks.forEach((mock) => mock.mockRestore())
  }
})

type GridFixtureWindow = Window &
  typeof globalThis & {
    loadGridModule?: <T>(url: string) => Promise<T>
    runSVGShapeCapture?: (ratio: 2 | 3) => Promise<void>
  }

async function withTopLevelGrid(
  name: string,
  run: (
    page: GridFixtureWindow,
    load: NonNullable<GridFixtureWindow['loadGridModule']>,
  ) => Promise<void>,
) {
  const url = new URL('/test/browser/umd.html', location.href)
  const page = window.open(
    url.href,
    name + '-' + crypto.randomUUID(),
  ) as GridFixtureWindow | null
  if (!page) throw new Error('Failed to open the top-level grid fixture')

  try {
    await expect
      .poll(
        () =>
          page.location.href === url.href &&
          page.document.readyState === 'complete',
        {
          timeout: 5000,
          message: 'The top-level grid fixture did not finish loading',
        },
      )
      .toBe(true)
    page.document.querySelector('#capture')?.remove()

    // Instrumented source imported in the popup records its real executions
    // in the coverage map collected by the test runner.
    const coverage = Reflect.get(window, '__VITEST_COVERAGE__')
    if (coverage) Reflect.set(page, '__VITEST_COVERAGE__', coverage)

    // Install the importer synchronously in the loaded top-level realm.
    const script = page.document.createElement('script')
    script.textContent = 'window.loadGridModule = (url) => import(url)'
    page.document.head.append(script)
    script.remove()
    const load = page.loadGridModule
    if (!load) throw new Error('Failed to install the top-level grid importer')
    await run(page, load)
  } finally {
    page.close()
  }
}

test('the source phase measures picture layers in an aligned top-level page', async () => {
  type Fixture = {
    createStackedPictureScene(mode: string): Promise<{
      root: HTMLElement
      top: HTMLElement
      ordinary: HTMLElement
    }>
  }
  await withTopLevelGrid('picture-phase', async (page, load) => {
    const [{ createStackedPictureScene }, { sourceWebKitImagePhase }] =
      await Promise.all([
        load<Fixture>(responsiveFixtureURL),
        load<typeof import('../../src/webkit-fractional-grid')>(
          '/src/webkit-fractional-grid.ts',
        ),
      ])
    vi.spyOn(page.navigator, 'platform', 'get').mockReturnValue('MacIntel')
    vi.spyOn(page.CSS, 'supports').mockReturnValue(false)
    const { root, top, ordinary } =
      await createStackedPictureScene('opaque-top')
    const phase = (ratio = 2) => sourceWebKitImagePhase(root, 178, 88, ratio)
    expect(phase()).toEqual({
      x: 0,
      y: 0,
      pictureLayer: {
        index: 1,
        backdrops: [],
        opacity: '1',
        box: { x: 24, y: 20, width: 140, height: 120 },
        readbackBox: { x: 24, y: 20, width: 140, height: 120 },
        images: [
          {
            box: { x: 16, y: 14, width: 96, height: 80 },
            bitmap: { width: 40, height: 36 },
          },
          {
            box: { x: 38, y: 28, width: 96, height: 80 },
            bitmap: { width: 36, height: 40 },
          },
        ],
      },
    })
    expect(phase(3)).toBeUndefined()

    const autoRoot = page.document.createElement('div')
    autoRoot.style.cssText =
      'position:absolute;left:0.5px;top:1.5px;width:48px;height:64px'
    const autoImage = page.document.createElement('img')
    autoImage.style.cssText = 'display:block;width:21px;height:60px'
    autoImage.loading = 'lazy'
    autoImage.sizes = 'auto, 1px'
    const autoSource = pictureBitmap()
    autoImage.src = autoSource
    autoRoot.append(autoImage)
    page.document.body.append(autoRoot)
    await expect
      .poll(
        () =>
          autoImage.currentSrc === autoSource &&
          autoImage.complete &&
          autoImage.naturalWidth > 0,
        { timeout: 5000, message: 'The automatic image source did not load' },
      )
      .toBe(true)
    const alignedAuto = { x: 0, y: 0, alignedAutoImage: true }
    expect(sourceWebKitImagePhase(autoRoot, 48, 64, 2)).toEqual(alignedAuto)

    // A legacy CSS value supplies numbers that its CSSOM string rounded.
    const ua = vi
      .spyOn(page.navigator, 'userAgent', 'get')
      .mockReturnValue(safari)
    const supplier = vi
      .spyOn(page.navigator, 'vendor', 'get')
      .mockReturnValue(vendor)
    const item = vi.fn((axis: number) => ({
      primitiveType: axis === 0 ? 5 : 2,
      getFloatValue: () => Math.fround(axis === 0 ? 0.2499996 : 4.68749952),
    }))
    const browserStyle = page.getComputedStyle.bind(page)
    const style = vi
      .spyOn(page, 'getComputedStyle')
      .mockImplementation((node, pseudo) =>
        node === autoImage
          ? ({
              objectFit: 'none',
              objectPosition: '0.25px 4.6875%',
              getPropertyCSSValue: () => ({ length: 2, item }),
            } as unknown as CSSStyleDeclaration)
          : browserStyle(node, pseudo),
      )
    try {
      expect(sourceWebKitImagePhase(autoRoot, 48, 64, 2)).toEqual({
        ...alignedAuto,
        autoObjectPosition: {
          serialized: '0.25px 4.6875%',
          values: [Math.fround(0.2499996), Math.fround(4.68749952)],
        },
      })
      expect(sourceWebKitImagePhase(autoRoot, 48, 64, 2, false)).toEqual(
        alignedAuto,
      )
      item.mockReturnValueOnce({ primitiveType: 5, getFloatValue: () => NaN })
      expect(sourceWebKitImagePhase(autoRoot, 48, 64, 2)).toEqual(alignedAuto)
    } finally {
      style.mockRestore()
      supplier.mockRestore()
      ua.mockRestore()
    }
    autoImage.style.marginLeft = '1px'
    expect(sourceWebKitImagePhase(autoRoot, 48, 64, 2)).toBeUndefined()
    autoImage.style.marginLeft = ''
    autoRoot.style.left = '0.25px'
    expect(sourceWebKitImagePhase(autoRoot, 48, 64, 2)).toBeUndefined()
    autoRoot.remove()

    root.style.left = '0.25px'
    expect(root.getBoundingClientRect().left).toBe(0.25)
    expect(phase()).toBeUndefined()
    const image = root.querySelector<HTMLImageElement>('picture img')!
    image.style.overflow = 'visible'
    expect(sourceWebKitImagePhase(image, 48, 40, 2)).toEqual({ x: 0.5, y: 0 })
    image.style.overflow = ''

    root.style.left = '1px'
    expect(root.getBoundingClientRect().left).toBe(1)
    expect(phase()).toBeUndefined()
    root.style.left = ''

    const host = root.parentElement!
    host.style.transform = 'translateX(1px)'
    expect(root.getBoundingClientRect().left).toBe(1)
    expect(phase()).toBeUndefined()
    host.style.transform = ''

    ordinary.style.zIndex = '2'
    expect(phase()).toBeUndefined()
    ordinary.style.zIndex = 'auto'
    expect(phase()).toBeUndefined()
    ordinary.style.zIndex = '0'

    const caption = page.document.createElement('span')
    caption.textContent = 'Picture caption'
    top.append(caption)
    expect(phase()).toBeUndefined()
    caption.remove()

    image.style.width = '47px'
    expect(image.getBoundingClientRect().width).toBe(47)
    expect(phase()).toBeUndefined()
  })
})

type PatternGridFixture = {
  createSVGPatternShapes(): {
    root: HTMLElement
    origin: HTMLElement
    paint: string
    dispose(): void
  }
}

const patternGridFixture = '/test/browser/fixtures/svg-pattern-shapes.mjs'
const gridSource = '/src/webkit-fractional-grid.ts'
type GridSource = typeof import('../../src/webkit-fractional-grid')

test('static SVG shapes need a supported source viewport phase', async () => {
  await withTopLevelGrid('shape-grid', async (page, load) => {
    const [{ createSVGPatternShapes }, { sourceWebKitSVGShapeGrid }] =
      await Promise.all([
        load<PatternGridFixture>(patternGridFixture),
        load<GridSource>(gridSource),
      ])
    const { root, origin, dispose } = createSVGPatternShapes()
    const platform = vi.spyOn(page.navigator, 'platform', 'get')
    const touch = vi.spyOn(page.CSS, 'supports')
    const candidate = (ratio = 2, width = 80, source = root) =>
      sourceWebKitSVGShapeGrid(source, width, 20, ratio)
    try {
      platform.mockReturnValue('MacIntel')
      touch.mockReturnValue(false)
      expect(candidate()).toEqual({ x: 0, y: 0 })
      expect(candidate(1)).toBeUndefined()
      expect(candidate(2, 79)).toBeUndefined()
      expect(
        candidate(2, 80, root.querySelector('svg') as unknown as HTMLElement),
      ).toBeUndefined()

      origin.style.left = '0.25px'
      origin.style.top = '0.25px'
      expect(candidate()).toEqual({ x: 0.5, y: 0.5 })
      const svg = root.querySelector('svg')!
      svg.style.transform = 'scale(.5)'
      expect(candidate()).toBeUndefined()
      svg.style.transform = ''
      svg.style.position = 'relative'
      svg.style.left = '0.25px'
      expect(candidate()).toBeUndefined()
      svg.setAttribute('width', '79')
      expect(candidate()).toMatchObject({ x: 0.5, y: 0.5 })
      svg.setAttribute('width', '79.25')
      expect(candidate()).toEqual({ x: 0.5, y: 0.5, svgShapeViewport: true })
      svg.setAttribute('height', '20.25')
      expect(candidate()).toBeUndefined()
      svg.setAttribute('height', '20')
      svg.setAttribute('width', '79')
      svg.setAttribute('viewBox', '0.25 0 79 20')
      expect(candidate()).toEqual({ x: 0.5, y: 0.5, svgShapeViewport: true })
      svg.setAttribute('viewBox', '0.1 0 79 20')
      expect(candidate()).toBeUndefined()
      svg.setAttribute('preserveAspectRatio', 'xMinYMin meet')
      svg.setAttribute('viewBox', '0.25 0 78 20')
      expect(candidate()).toEqual({ x: 0.5, y: 0.5, svgShapeViewport: true })
      svg.setAttribute('viewBox', '0.25 0 158 20')
      expect(candidate()).toEqual({ x: 0.5, y: 0.5, svgShapeViewport: true })
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
      expect(candidate()).toEqual({ x: 0.5, y: 0.5, svgShapeViewport: true })
      svg.setAttribute('viewBox', '0.25 0 79 40')
      expect(candidate()).toEqual({ x: 0.5, y: 0.5, svgShapeViewport: true })
      svg.removeAttribute('preserveAspectRatio')
      expect(candidate()).toEqual({ x: 0.5, y: 0.5, svgShapeViewport: true })
      svg.setAttribute('preserveAspectRatio', 'xMinYMid meet')
      expect(candidate()).toEqual({ x: 0.5, y: 0.5, svgShapeViewport: true })
      svg.setAttribute('preserveAspectRatio', 'xMidYMid slice')
      expect(candidate()).toEqual({ x: 0.5, y: 0.5, svgShapeViewport: true })
      svg.setAttribute('viewBox', '0.25 0 158 20')
      svg.setAttribute('preserveAspectRatio', 'none')
      expect(candidate()).toEqual({ x: 0.5, y: 0.5, svgShapeViewport: true })
      svg.setAttribute('width', '32')
      svg.setAttribute('height', '10')
      svg.setAttribute('viewBox', '0.25 0 32 10')
      svg.style.setProperty('scale', '1.5')
      svg.style.transformOrigin = '0 0'
      expect(candidate()).toBeUndefined()
      svg.style.removeProperty('scale')
      svg.style.removeProperty('transform-origin')
      svg.setAttribute('width', '79')
      svg.setAttribute('height', '20')
      svg.removeAttribute('preserveAspectRatio')
      svg.removeAttribute('viewBox')
      origin.style.left = '0'
      origin.style.top = '0'
      expect(candidate()).toEqual({ x: 0, y: 0, svgShapeViewport: true })
      root.style.width = '80.5px'
      expect(candidate(2, 80.5)).toBeUndefined()
      root.style.width = '80px'
      origin.style.left = '0.25px'
      origin.style.top = '0.25px'
      svg.setAttribute('width', '80')
      svg.style.position = ''
      svg.style.left = ''
      origin.style.left = '-1px'
      expect(candidate()).toBeUndefined()
      origin.style.left = '0.25px'

      const content = page.document.createTextNode('A visible caption')
      root.append(content)
      expect(candidate()).toBeUndefined()
      content.remove()
      const mixed = page.document.createElement('span')
      root.append(mixed)
      expect(candidate()).toBeUndefined()
      mixed.remove()
      const text = page.document.createElementNS(
        'http://www.w3.org/2000/svg',
        'text',
      )
      text.textContent = 'Another caption'
      svg.append(text)
      expect(candidate()).toBeUndefined()
      text.remove()
      origin.style.clipPath = 'inset(1px)'
      expect(candidate()).toBeUndefined()
      origin.style.clipPath = ''
      expect(candidate()).toEqual({ x: 0.5, y: 0.5 })

      platform.mockReturnValue('iPhone')
      touch.mockReturnValue(true)
      expect(candidate(3)).toBeUndefined()
      origin.style.left = '0'
      origin.style.top = '0'
      expect(candidate(3)).toEqual({ x: 0, y: 0 })
      svg.setAttribute('width', '79.25')
      expect(candidate(3)).toBeUndefined()
      svg.setAttribute('width', '80')
      svg.setAttribute('viewBox', '0.25 0 80 20')
      expect(candidate(3)).toBeUndefined()
      svg.setAttribute('viewBox', '0 0 160 20')
      svg.setAttribute('preserveAspectRatio', 'none')
      expect(candidate(3)).toBeUndefined()
      svg.removeAttribute('preserveAspectRatio')
      svg.removeAttribute('viewBox')
      expect(candidate(2)).toBeUndefined()
      touch.mockReturnValue(false)
      expect(candidate(3)).toBeUndefined()
    } finally {
      touch.mockRestore()
      platform.mockRestore()
      dispose()
    }
  })
})

test('only a measured static SVG viewport qualifies for CSS scale readback', async () => {
  await withTopLevelGrid('scaled-shape-grid', async (page, load) => {
    const [{ createSVGPatternShapes }, { sourceWebKitSVGShapeGrid }] =
      await Promise.all([
        load<PatternGridFixture>(patternGridFixture),
        load<GridSource>(gridSource),
      ])
    const { root, origin, dispose } = createSVGPatternShapes()
    const platform = vi.spyOn(page.navigator, 'platform', 'get')
    const touch = vi.spyOn(page.CSS, 'supports')
    const svg = root.querySelector('svg')!
    const candidate = () => sourceWebKitSVGShapeGrid(root, 80, 20, 2)
    try {
      platform.mockReturnValue('MacIntel')
      touch.mockReturnValue(false)
      svg.setAttribute('width', '40')
      svg.setAttribute('height', '14')
      svg.setAttribute('viewBox', '.125 0 40 14')
      svg.style.cssText =
        'display:block;position:absolute;left:4px;top:2px;scale:1.125;transform-origin:0 0'

      expect(candidate()).toEqual({ x: 0, y: 0, svgShapeViewport: true })
      svg.style.setProperty('scale', '1.123')
      expect(candidate()).toBeUndefined()
      svg.style.setProperty('scale', '1.125')
      svg.style.rotate = '2deg'
      expect(candidate()).toBeUndefined()
      svg.style.removeProperty('rotate')
      svg.style.transformOrigin = '50% 50%'
      expect(candidate()).toBeUndefined()
      svg.style.transformOrigin = '0 0'
      origin.style.left = '0.25px'
      expect(candidate()).toBeUndefined()

      origin.style.left = '0'
      svg.style.removeProperty('scale')
      svg.style.transform = 'scale(1.125)'
      expect(candidate()).toEqual({
        x: 0,
        y: 0,
        svgShapeViewport: true,
        svgShapeTransform: page.getComputedStyle(svg).transform,
      })
      svg.style.transform = 'translateX(0.25px) scale(1.125)'
      expect(candidate()).toBeUndefined()
      svg.style.transform = 'scale(1.125, 1)'
      expect(candidate()).toBeUndefined()
    } finally {
      touch.mockRestore()
      platform.mockRestore()
      dispose()
    }
  })
})

test.runIf(server.browser === 'chromium')(
  'the qualified source freezes SVG pattern fills and prepares the matching private raster',
  async () => {
    await withTopLevelGrid('shape-capture', async (page, load) => {
      const [{ createSVGPatternShapes }, popupAPI, grid] = await Promise.all([
        load<PatternGridFixture>(patternGridFixture),
        load<typeof api>('/src/index.ts'),
        load<GridSource>(gridSource),
      ])
      const { root, origin, paint, dispose } = createSVGPatternShapes()
      const platform = vi.spyOn(page.navigator, 'platform', 'get')
      const agent = vi
        .spyOn(page.navigator, 'userAgent', 'get')
        .mockReturnValue(safari)
      const supplier = vi
        .spyOn(page.navigator, 'vendor', 'get')
        .mockReturnValue(vendor)
      const supports = page.CSS.supports
      let phone = false
      const touch = vi
        .spyOn(page.CSS, 'supports')
        .mockImplementation((...args: string[]) =>
          args[0] === '-webkit-touch-callout'
            ? phone
            : Reflect.apply(supports, page.CSS, args),
        )
      const draw = page.CanvasRenderingContext2D.prototype.drawImage
      const getContext = page.HTMLCanvasElement.prototype.getContext
      const rendering: { size: number[]; destination: unknown[] }[] = []
      const software: boolean[] = []
      page.CanvasRenderingContext2D.prototype.drawImage = function (
        ...args: unknown[]
      ) {
        const image = args[0]
        if (
          image instanceof page.HTMLImageElement &&
          image.src.startsWith('data:image/svg+xml')
        ) {
          const data = decodeURIComponent(image.src)
          const probe = data.match(/data-hti-grid-probe="([^"]+)"/)?.[1]
          if (probe) {
            // Replace the tiny calibration surface, never the captured shape.
            this.fillStyle = 'white'
            this.fillRect(0, 0, this.canvas.width, this.canvas.height)
            if (probe === 'candidate') {
              this.fillStyle = 'blue'
              this.fillRect(1, 1, 2, 2)
            }
            return
          }
          rendering.push({
            size: [image.naturalWidth, image.naturalHeight],
            destination: args
              .slice(1)
              .map((value) => (value === 0 ? 0 : value)),
          })
        }
        Reflect.apply(draw, this, args)
      } as typeof draw
      page.HTMLCanvasElement.prototype.getContext = function (
        type: string,
        options?: CanvasRenderingContext2DSettings,
      ) {
        if (type === '2d' && this.width >= 160 && this.height >= 40)
          software.push(options?.willReadFrequently === true)
        return Reflect.apply(getContext, this, [type, options])
      } as typeof getContext
      try {
        await expect
          .poll(() =>
            Array.from(root.querySelectorAll('use')).every(
              (use) => use.getBBox().width === 20,
            ),
          )
          .toBe(true)
        const verify = async (
          ratio: 2 | 3,
          placement:
            | 'aligned'
            | 'fractional'
            | 'independent'
            | 'fractional-size'
            | 'view-box',
        ) => {
          const shifted = placement === 'fractional'
          const independent = placement === 'independent'
          const fractionalSize = placement === 'fractional-size'
          const internalTranslation = placement === 'view-box'
          origin.style.left = shifted ? '0.25px' : '0'
          origin.style.top = shifted ? '0.375px' : '0'
          const svg = root.querySelector('svg')!
          svg.setAttribute(
            'width',
            fractionalSize ? '79.25' : independent ? '79' : '80',
          )
          svg.style.position = independent ? 'relative' : ''
          svg.style.left = independent ? '0.25px' : ''
          if (internalTranslation) svg.setAttribute('viewBox', '0.125 0 80 20')
          else svg.removeAttribute('viewBox')
          const original = root.outerHTML
          const requests: string[] = []
          const renderer = popupAPI.createRenderer({
            pixelRatio: ratio,
            skipFonts: true,
            backgroundColor: 'white',
            resources: {
              resolve({ url }) {
                requests.push(url)
                return undefined
              },
            },
          })
          const before = rendering.length
          const contexts = software.length
          let capture
          try {
            capture = await renderer.capture(root)
            const saved = await capture.toSvg()
            const xml = decodeURIComponent(saved.slice(saved.indexOf(',') + 1))
            const frozen = new page.DOMParser().parseFromString(
              xml,
              'image/svg+xml',
            )
            expect(frozen.documentElement.getAttribute('viewBox')).toBe(
              '0 0 80 20',
            )
            expect(frozen.querySelector('pattern')).not.toBeNull()
            expect(xml).not.toContain(paint)
            expect(requests.filter((url) => url === paint)).toHaveLength(1)
            const image = await capture.toImageData()
            expect([image.width, image.height]).toEqual([
              80 * ratio,
              20 * ratio,
            ])
            const offset = (image.width * 10 * ratio + 50 * ratio) * 4
            expect(Array.from(image.data.slice(offset, offset + 4))).toEqual([
              0, 128, 0, 255,
            ])
            expect(software.slice(contexts)).toContain(true)
            expect(rendering.slice(before)).toEqual([
              shifted || independent || fractionalSize || internalTranslation
                ? { size: shifted ? [162, 42] : [160, 40], destination: [0, 0] }
                : {
                    size: [80, 20],
                    destination: [0, 0, 80 * ratio, 20 * ratio],
                  },
            ])
            expect(await capture.toSvg()).toBe(saved)
            expect(root.outerHTML).toBe(original)
          } finally {
            capture?.dispose()
            renderer.dispose()
          }
        }
        page.runSVGShapeCapture = async (ratio) => {
          phone = ratio === 3
          platform.mockReturnValue(phone ? 'iPhone' : 'MacIntel')
          expect(grid.sourceWebKitRatio(root)).toBe(ratio)
          await verify(ratio, 'aligned')
          if (!phone) {
            await verify(2, 'fractional')
            await verify(2, 'independent')
            await verify(2, 'fractional-size')
            await verify(2, 'view-box')
          }
        }
        await commands.topLevelViewport(page.name, false, 2)
        await commands.topLevelViewport(page.name, false, 3)
      } finally {
        page.CanvasRenderingContext2D.prototype.drawImage = draw
        page.HTMLCanvasElement.prototype.getContext = getContext
        touch.mockRestore()
        supplier.mockRestore()
        agent.mockRestore()
        platform.mockRestore()
        dispose()
      }
    })
  },
)

// Package tests cover the actual serialized Safari snapshot. Build its
// portable selected-picture shape for the structural source assertions.
function freezeStack(root: HTMLElement) {
  const frozen = root.cloneNode(true) as HTMLElement
  const top = frozen.lastElementChild as HTMLElement
  frozen.style.display = top.style.display = 'block'
  top.querySelectorAll('picture').forEach((picture) => {
    const [selected, other] = Array.from(picture.querySelectorAll('source'))
    selected.removeAttribute('media')
    other.removeAttribute('srcset')
    const image = picture.querySelector('img')!
    image.style.position = 'static'
    image.removeAttribute('src')
  })
  return { frozen, top }
}

test('a frozen stack must preserve the observed opaque top picture layer', async () => {
  const { createStackedPictureScene } = await import(
    /* @vite-ignore */ responsiveFixtureURL
  )
  const { root, top, ordinary, dispose } =
    await createStackedPictureScene('opaque-top')
  try {
    const observe = () =>
      observePictureLayer(root, root.getBoundingClientRect(), 2)
    const witness = observe()!
    const box = { x: 24, y: 20, width: 140, height: 120 }
    expect(witness?.box).toEqual(box)
    ordinary.style.zIndex = '2'
    expect(observe()).toBeUndefined()
    ordinary.style.zIndex = '1'
    expect(observe()).toBeUndefined()
    ordinary.style.zIndex = '0'
    top.style.left = '12.25px'
    expect(observe()).toBeUndefined()
    top.style.left = '12px'

    const { frozen, top: frozenTop } = freezeStack(root)
    const selected = (node: HTMLElement) =>
      frozenPictureLayer(node, 178, 88, 2, witness)
    expect(selected(frozen)).toEqual(box)
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel')
    const agent = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue(safari)
    const supplier = vi
      .spyOn(navigator, 'vendor', 'get')
      .mockReturnValue(vendor)
    const touch = vi.spyOn(CSS, 'supports').mockReturnValue(false)
    const mark = new XMLSerializer().serializeToString(frozen)
    const snapshot = (rules = '') =>
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="178" height="88" viewBox="0 0 178 88">' +
          rules +
          '<foreignObject width="100%" height="100%" x="0" y="0">' +
          mark +
          '</foreignObject></svg>',
      )
    const prepare = (source: string, pixelRatio = 2) =>
      prepareRasterSnapshot(
        source,
        178,
        88,
        pixelRatio,
        178,
        88,
        2,
        false,
        undefined,
        undefined,
        undefined,
        { x: 0, y: 0, pictureLayer: witness },
      )
    try {
      expect(prepare(snapshot())).toEqual({
        source: snapshot(),
        opaque: false,
        pictureLayer: box,
      })
      expect(prepare(snapshot(), 1).pictureLayer).toBeUndefined()
      expect(prepare(snapshot('<style/>')).pictureLayer).toBeUndefined()
      touch.mockReturnValue(true)
      expect(prepare(snapshot()).pictureLayer).toBeUndefined()
    } finally {
      touch.mockRestore()
      supplier.mockRestore()
      agent.mockRestore()
      platform.mockRestore()
    }
    frozenTop.style.backgroundColor = 'rgba(230,220,202,.65)'
    expect(selected(frozen)).toBeUndefined()
    frozenTop.style.backgroundColor = '#e6dcca'
    frozenTop.style.contain = 'none'
    expect(selected(frozen)).toBeUndefined()
    frozenTop.style.contain = 'paint'
    frozenTop.querySelector('source')!.media = 'all'
    expect(selected(frozen)).toBeUndefined()
  } finally {
    dispose()
  }
})

test('translucent and transparent picture layers use the solid backdrop coverage', async () => {
  const { createStackedPictureScene } = await import(
    /* @vite-ignore */ responsiveFixtureURL
  )
  const { root, top, ordinary, backdrop, dispose } =
    await createStackedPictureScene('solid-backdrop')
  try {
    const observe = () =>
      observePictureLayer(root, root.getBoundingClientRect(), 2)
    const witness = observe()!
    expect(witness?.backdrops.map(({ index }) => index)).toEqual([1])
    const { frozen, top: frozenTop } = freezeStack(root)
    const selected = () => frozenPictureLayer(frozen, 178, 88, 2, witness)
    expect(selected()).toEqual(witness.box)

    top.style.backgroundColor = 'transparent'
    frozenTop.style.backgroundColor = 'transparent'
    expect(observe()).toEqual(witness)
    expect(selected()).toEqual(witness.box)

    ordinary.style.zIndex = '1'
    expect(observe()).toBeUndefined()
    ordinary.style.zIndex = '0'
    backdrop.style.width = '69px'
    expect(observe()?.readbackBox).toEqual({
      x: 24,
      y: 20,
      width: 138,
      height: 120,
    })
    backdrop.style.width = '70px'
    backdrop.textContent = 'Backdrop text'
    expect(observe()).toBeUndefined()
    backdrop.textContent = ''
    expect(observe()).toEqual(witness)

    const frozenBackdrop = frozen.children[1] as HTMLElement
    frozenBackdrop.style.backgroundColor = 'rgba(40,97,161,.74)'
    expect(selected()).toBeUndefined()
    frozenBackdrop.style.backgroundColor = '#2861a1'
    frozenBackdrop.style.width = '69px'
    expect(selected()).toBeUndefined()
    frozenBackdrop.style.width = '70px'
    frozenTop.style.backgroundColor = 'color(display-p3 0.72 0.63 0.48 / 0.65)'
    expect(frozenTop.style.backgroundColor).toContain('display-p3')
    expect(selected()).toBeUndefined()
  } finally {
    dispose()
  }
})

test('local radial gradients preserve an otherwise opaque picture backdrop', async () => {
  const { createStackedPictureScene, radialPictureBackdrop } = await import(
    /* @vite-ignore */ responsiveFixtureURL
  )
  const { root, backdrop, dispose } =
    await createStackedPictureScene('transparent-top')
  try {
    backdrop.style.backgroundImage = radialPictureBackdrop
    const observe = () =>
      observePictureLayer(root, root.getBoundingClientRect(), 2)
    const witness = observe()
    const box = { x: 24, y: 20, width: 140, height: 120 }
    expect(witness?.readbackBox).toEqual(box)

    const { frozen } = freezeStack(root)
    const frozenBackdrop = frozen.children[1] as HTMLElement
    const selected = () => frozenPictureLayer(frozen, 178, 88, 2, witness!)
    expect(selected()).toEqual(box)

    backdrop.style.backgroundOrigin = 'content-box'
    frozenBackdrop.style.backgroundOrigin = 'content-box'
    backdrop.style.backgroundClip = 'padding-box'
    frozenBackdrop.style.backgroundClip = 'content-box'
    expect(observe()).toEqual(witness)
    expect(selected()).toEqual(box)

    ;[
      ['padding', '2px'],
      ['border', '2px solid transparent'],
    ].forEach(([property, value]) => {
      backdrop.style.setProperty(property, value)
      expect(observe(), property).toBeUndefined()
      backdrop.style.removeProperty(property)
      frozenBackdrop.style.setProperty(property, value)
      expect(selected(), property).toBeUndefined()
      frozenBackdrop.style.removeProperty(property)
    })

    const single = backdrop.style.backgroundImage
    const layers =
      single + ', radial-gradient(rgb(255, 255, 255), rgb(0, 0, 255))'
    backdrop.style.backgroundImage = layers
    frozenBackdrop.style.backgroundImage = layers
    expect(observe()).toEqual(witness)
    expect(selected()).toEqual(box)

    backdrop.style.backgroundPosition = '0px 0px, 2px 0px'
    frozenBackdrop.style.backgroundPosition = '0px 0px, 2px 0px'
    expect(observe()).toEqual(witness)
    expect(selected()).toEqual(box)
    backdrop.style.backgroundPosition = '0px 0px, 0px 0px'
    frozenBackdrop.style.backgroundPosition = '0px 0px, 0px 0px'
    backdrop.style.backgroundRepeat = 'no-repeat'
    frozenBackdrop.style.backgroundRepeat = 'no-repeat'
    expect(observe()).toEqual(witness)
    expect(selected()).toEqual(box)
    backdrop.style.backgroundPosition = '32% -24%, 100% 143%'
    frozenBackdrop.style.backgroundPosition = '32% -24%, 100% 143%'
    expect(observe()).toEqual(witness)
    expect(selected()).toEqual(box)
    frozenBackdrop.style.backgroundRepeat = 'no-repeat, repeat'
    expect(selected()).toEqual(box)
    backdrop.style.backgroundPosition = '0px 0px, 2px 0px'
    frozenBackdrop.style.backgroundPosition = '0px 0px, 2px 0px'
    expect(observe()).toBeUndefined()
    expect(selected()).toBeUndefined()
    backdrop.style.backgroundRepeat = ''
    frozenBackdrop.style.backgroundRepeat = ''
    backdrop.style.backgroundPosition = '0px 0px, 2px 0px'
    frozenBackdrop.style.backgroundPosition = '0px 0px, 2px 0px'
    expect(observe()).toEqual(witness)
    expect(selected()).toEqual(box)

    ;[
      ['background-image', single + ', conic-gradient(red, blue)'],
      ['background-position', '0px 0px, calc(3% + 1px) 0px'],
      ['background-blend-mode', 'normal, multiply'],
      ['background-attachment', 'scroll, fixed'],
      [
        'background-image',
        'radial-gradient(circle at calc(40% + 4px) center, red, blue)',
      ],
      ['background-blend-mode', 'multiply'],
      ['background-clip', 'text'],
      ['background-color', 'rgba(40,97,161,.74)'],
    ].forEach(([property, value]) => {
      const sourceValue = backdrop.style.getPropertyValue(property)
      backdrop.style.setProperty(property, value)
      expect(observe(), property).toBeUndefined()
      backdrop.style.setProperty(property, sourceValue)
      const frozenValue = frozenBackdrop.style.getPropertyValue(property)
      frozenBackdrop.style.setProperty(property, value)
      expect(selected(), property).toBeUndefined()
      frozenBackdrop.style.setProperty(property, frozenValue)
    })
    expect(observe()).toEqual(witness)
    expect(selected()).toEqual(box)
  } finally {
    dispose()
  }
})

test('shifted non-repeating radial backdrops need matching device pixel offsets', async () => {
  const { createStackedPictureScene, radialPictureBackdrop } = await import(
    /* @vite-ignore */ responsiveFixtureURL
  )
  const { root, backdrop, dispose } =
    await createStackedPictureScene('transparent-top')
  try {
    backdrop.style.backgroundImage = radialPictureBackdrop
    backdrop.style.backgroundRepeat = 'no-repeat'
    backdrop.style.backgroundPosition = '7px -4px'
    const observe = () =>
      observePictureLayer(root, root.getBoundingClientRect(), 2)
    const witness = observe()
    const box = { x: 24, y: 20, width: 140, height: 120 }
    expect(witness?.readbackBox).toEqual(box)

    const { frozen } = freezeStack(root)
    const frozenBackdrop = frozen.children[1] as HTMLElement
    const selected = () => frozenPictureLayer(frozen, 178, 88, 2, witness!)
    expect(selected()).toEqual(box)

    frozenBackdrop.style.backgroundRepeat = 'repeat'
    expect(selected()).toBeUndefined()
    frozenBackdrop.style.backgroundRepeat = 'no-repeat'
    frozenBackdrop.style.backgroundPosition = '8px -4px'
    expect(selected()).toBeUndefined()

    ;['7.5px -4px', '7.25px -4px'].forEach((position) => {
      backdrop.style.backgroundPosition = position
      frozenBackdrop.style.backgroundPosition = position
      expect(observe(), position).toBeUndefined()
      expect(selected(), position).toBeUndefined()
    })

    backdrop.style.backgroundPosition = '50% -4px'
    frozenBackdrop.style.backgroundPosition = '0px -4px'
    const sameOffset = observe()
    expect(sameOffset?.readbackBox).toEqual(box)
    expect(frozenPictureLayer(frozen, 178, 88, 2, sameOffset!)).toEqual(box)
  } finally {
    dispose()
  }
})

test('local picture backdrops can use the opaque root below the stack', async () => {
  const { createStackedPictureScene } = await import(
    /* @vite-ignore */ responsiveFixtureURL
  )
  const { root, backdrop, ordinary, dispose } = await createStackedPictureScene(
    'translucent-backdrop',
  )
  try {
    const observe = () =>
      observePictureLayer(root, root.getBoundingClientRect(), 2)
    expect(observe()).toBeUndefined()
    ordinary.remove()
    const lower = backdrop.cloneNode(false) as HTMLElement
    lower.style.zIndex = '0'
    lower.style.opacity = '0.65'
    lower.style.clipPath = 'inset(3px round 2px)'
    root.insertBefore(lower, backdrop)
    const witness = observe()
    const box = { x: 0, y: 0, width: 356, height: 176 }
    expect(witness?.backdrops.map(({ index }) => index)).toEqual([0, 1])
    expect(witness?.readbackBox).toEqual(box)
    const { frozen } = freezeStack(root)
    const selected = () => frozenPictureLayer(frozen, 178, 88, 2, witness!)
    expect(selected()).toEqual(box)
    const frozenLower = frozen.firstElementChild as HTMLElement
    frozenLower.style.left = '13px'
    expect(selected()).toBeUndefined()
    frozenLower.style.left = '12px'
    expect(selected()).toEqual(box)
    lower.textContent = 'Text under picture'
    expect(observe()).toBeUndefined()
    lower.remove()
    expect(observe()?.backdrops.map(({ index }) => index)).toEqual([0])
    backdrop.remove()
    expect(observe()?.backdrops).toEqual([])
    expect(observe()?.readbackBox).toEqual(box)

    frozen.style.backgroundColor = 'rgba(36, 54, 75, 0.5)'
    expect(selected()).toBeUndefined()
    root.style.backgroundColor = 'rgba(36, 54, 75, 0.5)'
    expect(observe()).toBeUndefined()
  } finally {
    dispose()
  }
})

test('translucent picture groups need a matching opacity and a solid backdrop', async () => {
  const { createStackedPictureScene } = await import(
    /* @vite-ignore */ responsiveFixtureURL
  )
  const { root, top, backdrop, dispose } =
    await createStackedPictureScene('solid-backdrop')
  try {
    const observe = () =>
      observePictureLayer(root, root.getBoundingClientRect(), 2)
    top.style.backgroundColor = '#e6dcca'
    top.style.opacity = '0.65'
    const witness = observe()!
    expect(witness).toMatchObject({
      opacity: '0.65',
      backdrops: [{ index: 1 }],
    })
    const { frozen, top: frozenTop } = freezeStack(root)
    const selected = () => frozenPictureLayer(frozen, 178, 88, 2, witness)
    expect(selected()).toEqual(witness.box)

    frozenTop.style.opacity = '0.5'
    expect(selected()).toBeUndefined()
    frozenTop.style.opacity = '1'
    expect(selected()).toBeUndefined()
    frozenTop.style.opacity = '0.65'
    expect(selected()).toEqual(witness.box)

    backdrop.style.opacity = '0.99'
    expect(observe()).toBeUndefined()
    backdrop.style.opacity = '1'
    backdrop.style.width = '69px'
    expect(observe()?.readbackBox).toEqual({
      x: 24,
      y: 20,
      width: 138,
      height: 120,
    })
    backdrop.style.width = '70px'
    top.style.opacity = '0'
    expect(observe()).toBeUndefined()
    top.style.opacity = '0.65'
    backdrop.remove()
    expect(observe()).toBeUndefined()
  } finally {
    dispose()
  }
})

test('fractional picture layers only replace whole pixels with aligned bitmap positions', async () => {
  const { createStackedPictureScene, radialPictureBackdrop } = await import(
    /* @vite-ignore */ responsiveFixtureURL
  )
  const { root, top, backdrop, dispose } = await createStackedPictureScene(
    'solid-backdrop-fractional-inner',
  )
  try {
    const observe = () =>
      observePictureLayer(root, root.getBoundingClientRect(), 2)
    const witness = observe()!
    const source = root.getBoundingClientRect()
    const layer = top.getBoundingClientRect()
    // Firefox can round these CSS offsets to a different layout grid.
    if (
      layer.left - source.left !== 12.125 ||
      layer.top - source.top !== 10.875
    ) {
      expect(witness).toBeUndefined()
      return
    }
    expect(witness?.box).toEqual({
      x: 24.25,
      y: 21.75,
      width: 140,
      height: 120,
    })
    const { frozen, top: frozenTop } = freezeStack(root)
    const selected = () => frozenPictureLayer(frozen, 178, 88, 2, witness)
    expect(selected()).toEqual({ x: 25, y: 22, width: 139, height: 119 })

    const frozenBackdrop = frozen.children[1] as HTMLElement
    backdrop.style.backgroundImage = radialPictureBackdrop
    frozenBackdrop.style.backgroundImage = radialPictureBackdrop
    expect(observe()).toEqual(witness)
    expect(selected()).toEqual(witness.readbackBox)
    backdrop.style.backgroundClip = 'content-box'
    frozenBackdrop.style.backgroundClip = 'content-box'
    expect(observe()).toBeUndefined()
    expect(selected()).toBeUndefined()
    backdrop.style.backgroundClip = 'border-box'
    frozenBackdrop.style.backgroundClip = 'border-box'

    const image = frozenTop.querySelector('img')!
    image.style.objectPosition = '8.5px 6px'
    expect(selected()).toBeUndefined()
    image.style.objectPosition = '8px 6px'
    expect(selected()).toBeDefined()

    const picture = top.querySelector('picture')!
    picture.style.left = '8.5px'
    expect(observe()).toBeUndefined()
    picture.style.left = '8px'
    top.style.left = backdrop.style.left = '12.25px'
    expect(observe()).toBeUndefined()
    top.style.left = backdrop.style.left = '12.125px'
    backdrop.style.clipPath = 'inset(1px)'
    expect(observe()).toBeUndefined()
    backdrop.style.clipPath = 'none'
    top.style.top = backdrop.style.top = '10.5px'
    expect(observe()).toBeUndefined()
  } finally {
    dispose()
  }
})

test('clipped picture backdrops qualify only where paint underneath is opaque', async () => {
  const { createStackedPictureScene } = await import(
    /* @vite-ignore */ responsiveFixtureURL
  )
  const { root, ordinary, backdrop, dispose } = await createStackedPictureScene(
    'solid-backdrop-group-opacity',
  )
  try {
    const observe = () =>
      observePictureLayer(root, root.getBoundingClientRect(), 2)
    backdrop.style.clipPath = 'inset(3px 10px 4px 5px)'
    const witness = observe()!
    const coverage = { x: 34, y: 26, width: 110, height: 106 }
    expect(witness?.readbackBox).toEqual(coverage)
    const { frozen } = freezeStack(root)
    const frozenBackdrop = frozen.children[1] as HTMLElement
    const selected = () => frozenPictureLayer(frozen, 178, 88, 2, witness)
    expect(selected()).toEqual(coverage)
    frozenBackdrop.style.clipPath = 'inset(3px 10px 4px 6px)'
    expect(selected()).toBeUndefined()

    backdrop.style.clipPath = 'inset(0% 10% 0% 20%)'
    expect(observe()?.readbackBox).toEqual({
      x: 52,
      y: 20,
      width: 98,
      height: 120,
    })
    backdrop.style.clipPath = 'inset(-5px 10px -4px 0px)'
    expect(observe()?.readbackBox).toEqual({
      x: 24,
      y: 20,
      width: 120,
      height: 120,
    })
    backdrop.style.clipPath = 'inset(0px 0px 0px 0.25px)'
    expect(observe()?.readbackBox).toEqual({
      x: 25,
      y: 20,
      width: 139,
      height: 120,
    })
    backdrop.style.clipPath = 'inset(0px 36px)'
    expect(observe()).toBeUndefined()
    backdrop.style.clipPath = 'none'
    backdrop.style.left = '100px'
    expect(observe()).toBeUndefined()
    backdrop.style.left = '12px'
    backdrop.style.clipPath = 'inset(3px 10px 4px 5px round 8px)'
    expect(observe()).toBeUndefined()

    ordinary.remove()
    const solid = observe()!
    const full = { x: 0, y: 0, width: 356, height: 176 }
    expect(solid?.readbackBox).toEqual(full)
    expect(
      frozenPictureLayer(freezeStack(root).frozen, 178, 88, 2, solid),
    ).toEqual(full)
    backdrop.style.clipPath = 'url(#unsupported-clip)'
    expect(observe()).toBeUndefined()
    backdrop.style.clipPath = 'circle(50% at 15% 50%)'
    expect(observe()?.readbackBox).toEqual(full)
    root.style.backgroundColor = 'transparent'
    expect(observe()).toBeUndefined()
  } finally {
    dispose()
  }
})

test('a local picture readback replaces only its fully opaque rectangle', async () => {
  const makeCanvas = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 4
    canvas.height = 3
    return canvas.getContext('2d')!
  }
  const original = makeCanvas()
  original.fillStyle = 'red'
  original.fillRect(0, 0, 4, 3)

  const painted = makeCanvas()
  painted.fillStyle = 'blue'
  const decode = async () => {
    const image = new Image()
    image.src = painted.canvas.toDataURL()
    await image.decode()
    return image
  }
  const row = () => Array.from(original.getImageData(0, 1, 4, 1).data)
  const rectangle = { x: 1, y: 1, width: 2, height: 1 }
  const before = row()
  painted.fillRect(1, 1, 1, 1)
  replaceOpaquePictureLayer(original, await decode(), rectangle)
  expect(row()).toEqual(before)

  painted.fillRect(2, 1, 1, 1)
  replaceOpaquePictureLayer(original, await decode(), rectangle)
  expect(row()).toEqual([
    255, 0, 0, 255, 0, 0, 255, 255, 0, 0, 255, 255, 255, 0, 0, 255,
  ])
})

test('source DPR lookup is synchronous, native-owner based and absent outside Safari', async () => {
  const frame = document.createElement('iframe')
  document.body.append(frame)
  const doc = frame.contentDocument!,
    view = frame.contentWindow!
  const form = doc.createElement('form'),
    input = doc.createElement('input')
  input.name = 'ownerDocument'
  form.append(input)
  doc.body.append(form)
  let reads = 0
  Object.defineProperty(view, 'devicePixelRatio', {
    configurable: true,
    get: () => {
      reads += 1
      return 3
    },
  })
  try {
    expect(Reflect.get(form, 'ownerDocument')).toBe(input)
    const actualRatio = window.devicePixelRatio
    expect(sourceWebKitRatio(form)).toBe(
      server.browser === 'webkit' && [1, 2, 3].includes(actualRatio)
        ? actualRatio
        : 0,
    )
    expect(reads).toBe(0)
    Object.defineProperty(view, 'devicePixelRatio', {
      configurable: true,
      get: () => {
        throw new Error('optional DPR refused')
      },
    })
    expect(sourceWebKitRatio(form)).toBe(
      server.browser === 'webkit' && [1, 2, 3].includes(actualRatio)
        ? actualRatio
        : 0,
    )
    const root = doc.createElement('div')
    root.style.cssText =
      'position:absolute;left:0;top:0;width:8px;height:8px;margin:0;padding:0;background:green'
    doc.body.append(root)
    const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
    const capture = await renderer.capture(root)
    try {
      const pixels = await capture.toImageData()
      expect(
        Array.from(pixels.data).every(
          (value, index) => value === [0, 128, 0, 255][index % 4],
        ),
      ).toBe(true)
    } finally {
      capture.dispose()
      renderer.dispose()
    }
  } finally {
    frame.remove()
  }
})

test('unsafe final snapshots and unsupported sizes retain the exact previous source', async () => {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  await fixture.densityFallbacks.reduce(
    async (previous: Promise<void>, mode: string) => {
      await previous
      const scene = await fixture.densityCapture(
        api,
        mode,
        mode === 'auto-scale' ? { canvasWidth: 20000 } : {},
      )
      try {
        const frozen = await scene.capture.toSvg()
        const canvasWidth = mode === 'auto-scale' ? 20000 : 40
        const previous = prepareRasterSnapshot(
          frozen,
          40,
          40,
          1,
          canvasWidth,
          40,
        )
        expect(
          prepareRasterSnapshot(frozen, 40, 40, 1, canvasWidth, 40, 3)
            .denseSource,
          mode,
        ).toBeUndefined()
        expect(
          prepareRasterSnapshot(frozen, 40, 40, 1, canvasWidth, 40, 3).source,
        ).toBe(previous.source)
        expect(await scene.capture.toSvg()).toBe(frozen)
        expect(scene.root.outerHTML).toBe(scene.before)
      } finally {
        scene.dispose()
      }
    },
    Promise.resolve(),
  )
  const scene = await fixture.densityCapture(api)
  try {
    const frozen = await scene.capture.toSvg()
    ;[
      [0, 1, 40, 40],
      [1, 3, 40, 40],
      [4, 1, 40, 40],
      [2.5, 1, 40, 40],
      [3, 2, 40, 40],
      [2, 1, 80, 40],
      [2, 1, 40, 80],
      [2, 1, 20000, 40],
    ].forEach(([nativeRatio, ratio, canvasWidth, canvasHeight]) => {
      expect(
        prepareRasterSnapshot(
          frozen,
          40,
          40,
          ratio,
          canvasWidth,
          canvasHeight,
          nativeRatio,
        ),
      ).toEqual(
        prepareRasterSnapshot(frozen, 40, 40, ratio, canvasWidth, canvasHeight),
      )
    })
    const mutate = (apply: (doc: Document, root: HTMLElement) => void) => {
      const parsed = new DOMParser().parseFromString(
        decodeURIComponent(frozen.slice(frozen.indexOf(',') + 1)),
        'image/svg+xml',
      )
      const root = parsed.querySelector('foreignObject')!
        .firstElementChild as HTMLElement
      apply(parsed, root)
      return (
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(new XMLSerializer().serializeToString(parsed))
      )
    }
    ;[' ', '\u00a0', 'AAAA AAAA'].forEach((text) => {
      const source = mutate((doc, root) => {
        root.style.fontFamily = 'serif'
        root.style.whiteSpace = 'normal'
        root.append(doc.createTextNode(text))
      })
      expect(prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 3)).toEqual(
        prepareRasterSnapshot(source, 40, 40, 1, 40, 40),
      )
    })
    ;[
      mutate((doc, root) => root.append(doc.createCDATASection('AAAA AAAA'))),
      mutate((_, root) =>
        root.style.setProperty('all', 'initial', 'important'),
      ),
      mutate((_, root) =>
        (root.lastElementChild as HTMLElement).style.setProperty(
          'all',
          'initial',
          'important',
        ),
      ),
      mutate((doc) => {
        const sheet = doc.createElementNS('http://www.w3.org/2000/svg', 'style')
        sheet.textContent = '@media(min-width:60px){#unmatched{color:red}}'
        doc.documentElement.prepend(sheet)
        const empty = doc.createElementNS('http://www.w3.org/2000/svg', 'style')
        doc.documentElement.append(empty)
      }),
    ].forEach((source) =>
      expect(prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 3)).toEqual(
        prepareRasterSnapshot(source, 40, 40, 1, 40, 40),
      ),
    )
    ;[
      ['font-weight', '700'],
      ['font-style', 'italic'],
      ['font-stretch', 'condensed'],
      ['text-transform', 'uppercase'],
      ['text-decoration-line', 'underline'],
      ['line-break', 'loose'],
    ].forEach(([name, value]) => {
      const source = mutate((doc, root) => {
        root.style.fontFamily = 'monospace'
        root.style.whiteSpace = 'pre'
        root.style.fontSize = '10px'
        root.style.lineHeight = '20px'
        root.style.setProperty(name, value)
        root.append(doc.createTextNode('AAA'))
      })
      expect(
        prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 3).denseSource,
        name,
      ).toBeUndefined()
    })
    const large = mutate((doc, root) => {
      doc.documentElement.setAttribute('width', '600')
      doc.documentElement.setAttribute('height', '600')
      doc.documentElement.setAttribute('viewBox', '0 0 600 600')
      root.style.width =
        root.style.height =
        root.style.inlineSize =
        root.style.blockSize =
          '600px'
    })
    expect(prepareRasterSnapshot(large, 600, 600, 1, 600, 600, 2)).toEqual(
      prepareRasterSnapshot(large, 600, 600, 1, 600, 600),
    )
  } finally {
    scene.dispose()
  }
})

test('transparent fractional snapshots qualify only for guarded desktop WebKit density', async () => {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  const nativeDesktop =
    supportedSafari272() &&
    navigator.platform.startsWith('Mac') &&
    !CSS.supports('-webkit-touch-callout', 'none')
  await ['gradient', 'translucent', 'solid', 'integer', 'blend'].reduce(
    async (previous: Promise<void>, paint) => {
      await previous
      const { root, dispose } = fixture.createAlphaFractionalScene(paint)
      const before = root.outerHTML
      try {
        const frozen = await api.toSvg(root, { pixelRatio: 2, skipFonts: true })
        const prepared = prepareRasterSnapshot(frozen, 262, 214, 2, 262, 214, 2)
        const eligible = ['gradient', 'translucent', 'solid'].includes(paint)
        expect(Boolean(prepared.denseSource), paint).toBe(
          nativeDesktop && eligible,
        )
        expect(prepared.opaque, paint).toBe(false)
        expect(prepared.source, paint).toBe(frozen)
        expect(
          prepareRasterSnapshot(frozen, 262, 214, 1, 262, 214, 2).denseSource,
          paint,
        ).toBeUndefined()
        expect(
          prepareRasterSnapshot(frozen, 262, 214, 2, 100, 50, 2).denseSource,
          paint,
        ).toBeUndefined()
        expect(
          prepareRasterSnapshot(frozen, 262, 214, 3, 262, 214, 3).denseSource,
          paint,
        ).toBeUndefined()
        const touch = vi.spyOn(CSS, 'supports').mockReturnValue(true)
        try {
          expect(
            prepareRasterSnapshot(frozen, 262, 214, 2, 262, 214, 2).denseSource,
            paint,
          ).toBeUndefined()
        } finally {
          touch.mockRestore()
        }
        expect(root.outerHTML).toBe(before)
      } finally {
        dispose()
      }
    },
    Promise.resolve(),
  )
})

test('only stable contained bitmaps use the desktop device grid at native output size', async () => {
  const url = '/test/browser/fixtures/responsive-fit-grid.mjs'
  const { createContainedCandidate } = await import(/* @vite-ignore */ url)
  const desktop =
    supportedSafari272() &&
    navigator.platform.startsWith('Mac') &&
    !CSS.supports('-webkit-touch-callout', 'none')
  const { host, image, selected, dispose } = await createContainedCandidate()
  const original = image.outerHTML
  const prepare = (svg: string, ratio: number, native = ratio) =>
    prepareRasterSnapshot(svg, 52, 47, ratio, 52, 47, native)
  try {
    const frozen = await api.toSvg(image, { skipFonts: true })
    ;[2, 3].forEach((ratio) => {
      const actual = prepare(frozen, ratio)
      expect(actual.source).toBe(frozen)
      expect(actual.opaque).toBe(false)
      expect(Boolean(actual.denseSource)).toBe(desktop)
      if (actual.denseSource) {
        const xml = decodeURIComponent(actual.denseSource.split(',')[1])
        const doc = new DOMParser().parseFromString(xml, 'image/svg+xml')
        expect(doc.documentElement.getAttribute('width')).toBe(
          String(52 * ratio),
        )
        expect(doc.documentElement.getAttribute('height')).toBe(
          String(47 * ratio),
        )
        const scaled = doc.querySelector('img')!
        expect(scaled.style.zoom).toBe(String(ratio))
        expect(scaled.getAttribute('src')).toBe(
          selected.replace(';base64,', ';hti-device-grid=1;base64,'),
        )
      }
    })
    const phase = { x: 0.25, y: 0.4375 }
    const phased = prepareRasterSnapshot(
      frozen,
      52,
      47,
      2,
      52,
      47,
      2,
      false,
      undefined,
      undefined,
      undefined,
      phase,
    )
    expect(phased.source).toBe(frozen)
    expect(phased.denseCrop).toEqual(desktop ? { x: 0, y: 0 } : undefined)
    if (phased.denseSource) {
      const shifted = new DOMParser().parseFromString(
        decodeURIComponent(phased.denseSource.split(',')[1]),
        'image/svg+xml',
      )
      expect(shifted.documentElement.getAttribute('viewBox')).toBe('0 0 106 96')
      const image = shifted.querySelector('img')!
      expect(image.style.marginLeft).toBe('0.125px')
      expect(image.style.marginTop).toBe('0.21875px')
    }
    expect(prepare(frozen, 1, 2).denseSource).toBeUndefined()
    const nested = await api.toSvg(host, { skipFonts: true })
    expect(prepare(nested, 2).denseSource).toBeUndefined()
    const rejects = [
      'object-fit:cover',
      'object-fit:none',
      'filter:brightness(0.5)',
      'background-color:transparent',
      'overflow:auto',
      'opacity:.5',
      'object-position:calc(50% + 1px) 61%',
    ]
    const xml = decodeURIComponent(frozen.split(',')[1])
    rejects.forEach((style) => {
      const doc = new DOMParser().parseFromString(xml, 'image/svg+xml')
      const copy = doc.querySelector('img')!
      copy.style.cssText += ';' + style
      const variant = encodeURIComponent(
        new XMLSerializer().serializeToString(doc.documentElement),
      )
      const url = frozen.slice(0, frozen.indexOf(',') + 1) + variant
      expect(prepare(url, 2).denseSource, style).toBeUndefined()
    })
    const animated = new DOMParser().parseFromString(xml, 'image/svg+xml')
    animated
      .querySelector('img')!
      .setAttribute(
        'src',
        'data:image/png;base64,' +
          'iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAACGFjVEwAAAACAAAAAPONk3' +
          'AAAAAaZmNUTAAAAAAAAAAEAAAAAgAAAAAAAAAABdwD6AAA7PNWaAAAABRJREFUeJxjZGD4' +
          '/58BCTAhc0BsAD0pAgLKChdQAAAAGmZjVEwAAAABAAAABAAAAAIAAAAAAAAAAAXcA+gAAHe' +
          'AvLwAAAAYZmRBVAAAAAJ4nGNkaGD4z4AEmJA5IDYALkgBgzw7tvoAAAAASUVORK5CYII=',
      )
    const animatedURL =
      frozen.slice(0, frozen.indexOf(',') + 1) +
      encodeURIComponent(new XMLSerializer().serializeToString(animated))
    expect(prepare(animatedURL, 2).denseSource).toBeUndefined()
    expect(prepare(animatedURL, 3).denseSource).toBeUndefined()
    const phasedAnimated = prepareRasterSnapshot(
      animatedURL,
      52,
      47,
      2,
      52,
      47,
      2,
      false,
      undefined,
      undefined,
      undefined,
      phase,
    )
    expect(phasedAnimated.denseSource).toBeUndefined()
    expect(phasedAnimated.denseCrop).toBeUndefined()
    const touch = vi.spyOn(CSS, 'supports').mockReturnValue(true)
    try {
      expect(prepare(frozen, 2).denseSource).toBeUndefined()
      expect(prepare(frozen, 3).denseSource).toBeUndefined()
    } finally {
      touch.mockRestore()
    }
    expect(image.outerHTML).toBe(original)
    expect(image.currentSrc).toBe(selected)
  } finally {
    dispose()
  }
})

test('rounded solid readback accepts native desktop geometry and keeps complex snapshots on their original path', async () => {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  const desktop =
    supportedSafari272() &&
    navigator.platform.startsWith('Mac') &&
    !CSS.supports('-webkit-touch-callout', 'none')
  await [
    'round-solid',
    'round-alpha',
    'round-multiple',
    'round-square',
    'round-filter',
    'round-blend',
    'round-p3',
    'round-resource',
  ].reduce(async (previous: Promise<void>, paint) => {
    await previous
    const { root, dispose } = fixture.createAlphaFractionalScene(paint)
    const original = root.outerHTML
    try {
      await root.querySelector('img')?.decode()
      const svg = await api.toSvg(root, { skipFonts: true })
      const solid = ['round-solid', 'round-alpha', 'round-multiple'].includes(
        paint,
      )
      ;[1, 2, 3].forEach((ratio) => {
        const actual = prepareRasterSnapshot(
          svg,
          262,
          214,
          ratio,
          262,
          214,
          ratio,
        )
        expect(!!actual.readFrequently, paint).toBe(
          desktop && solid && ratio < 3,
        )
        expect(actual.opaque, paint).toBe(false)
        expect(actual.source, paint).toBe(svg)
        expect(actual.denseSource, paint).toBeUndefined()
      })
      expect(
        prepareRasterSnapshot(svg, 262, 214, 1, 262, 214, 2).readFrequently,
        paint,
      ).toBeUndefined()
      const supports = vi.spyOn(CSS, 'supports').mockReturnValue(true)
      try {
        expect(
          prepareRasterSnapshot(svg, 262, 214, 1, 262, 214, 1).readFrequently,
          paint,
        ).toBeUndefined()
      } finally {
        supports.mockRestore()
      }
      expect(root.outerHTML, paint).toBe(original)
    } finally {
      dispose()
    }
  }, Promise.resolve())
})

test('one raster preparation stays lazy and reuses immutable source across retries', async () => {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  const scene = await fixture.densityCapture(api, 'fractional', {
    pixelRatio: 2,
    stabilizationAttempts: 2,
  })
  const parse = vi.spyOn(DOMParser.prototype, 'parseFromString'),
    draw = CanvasRenderingContext2D.prototype.drawImage
  const records: { probe?: string; source: string; width: number }[] = []
  CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
    const image = args[0]
    if (
      image instanceof HTMLImageElement &&
      image.src.startsWith('data:image/svg+xml')
    )
      records.push({
        probe: probeKind(image),
        source: image.src,
        width: image.naturalWidth,
      })
    return Reflect.apply(draw, this, args)
  } as typeof draw
  try {
    const frozen = await scene.capture.toSvg(),
      xml = decodeURIComponent(frozen.slice(frozen.indexOf(',') + 1))
    expect(records).toEqual([])
    expect(parse.mock.calls.filter(([value]) => value === xml)).toHaveLength(0)
    await scene.capture.toImageData()
    expect(parse.mock.calls.filter(([value]) => value === xml)).toHaveLength(1)
    const sourceDraws = records.filter((record) => !record.probe)
    expect(sourceDraws).toHaveLength(2)
    const privateXML = (source: string) =>
      decodeURIComponent(source.slice(source.indexOf(',') + 1)).replace(
        /<!-- html-to-image retry [^>]+-->/,
        '',
      )
    expect(privateXML(sourceDraws[0].source)).toBe(
      privateXML(sourceDraws[1].source),
    )
    const count = records.length
    await scene.capture.toPng()
    await scene.capture.toCanvas()
    expect(records).toHaveLength(count)
    expect(await scene.capture.toSvg()).toBe(frozen)
    expect(scene.root.outerHTML).toBe(scene.before)
  } finally {
    parse.mockRestore()
    CanvasRenderingContext2D.prototype.drawImage = draw
    scene.dispose()
  }
})

test('independent probes compare full RGBA, coalesce and cache only their result', async () => {
  const probe = await freshProbe(),
    draw = CanvasRenderingContext2D.prototype.drawImage
  const draws: { kind: string; edge: number; data: number[] }[] = []
  CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
    const result = Reflect.apply(draw, this, args),
      kind = probeKind(args[0])
    if (kind)
      draws.push({
        kind,
        edge: this.canvas.width,
        data: Array.from(
          this.getImageData(0, 0, this.canvas.width, this.canvas.height).data,
        ),
      })
    return result
  } as typeof draw
  try {
    await [2, 3].reduce(async (previous, ratio) => {
      await previous
      const results = await Promise.all([
        probe.useWebKitGrid(ratio),
        probe.useWebKitGrid(ratio),
      ])
      expect(results).toEqual(
        server.browser === 'webkit' ? [true, true] : [false, false],
      )
      if (server.browser === 'webkit') {
        const pair = draws.slice(-2)
        expect(pair.map((record) => record.kind)).toEqual([
          'baseline',
          'candidate',
        ])
        const edge = 4 * ratio,
          start = ratio === 2 ? 1 : 2,
          expected = []
        for (let y = 0; y < edge; y++)
          for (let x = 0; x < edge; x++)
            expected.push(
              ...(x >= start &&
              x < start + ratio &&
              y >= start &&
              y < start + ratio
                ? [0, 0, 255, 255]
                : [255, 255, 255, 255]),
            )
        expect(pair[0].data).not.toEqual(expected)
        expect(pair[1].data).toEqual(expected)
      }
      const count = draws.length
      await probe.useWebKitGrid(ratio)
      expect(draws).toHaveLength(count)
    }, Promise.resolve())
    if (server.browser !== 'webkit') expect(draws).toEqual([])
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = draw
  }
})

test('exact future baseline revokes rewriting and unknown observations are retriable', async () => {
  const future = await freshProbe(),
    unknown = await freshProbe(),
    draw = CanvasRenderingContext2D.prototype.drawImage
  let draws = 0
  CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
    const result = Reflect.apply(draw, this, args)
    if (probeKind(args[0])) {
      draws++
      this.fillStyle = 'white'
      this.fillRect(0, 0, 8, 8)
      this.fillStyle = 'blue'
      this.fillRect(1, 1, 2, 2)
    }
    return result
  } as typeof draw
  try {
    expect(await future.useWebKitGrid(2)).toBe(false)
    expect(draws).toBe(server.browser === 'webkit' ? 1 : 0)
    await future.useWebKitGrid(2)
    expect(draws).toBe(server.browser === 'webkit' ? 1 : 0)
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = draw
  }
  const decode = vi
    .spyOn(HTMLImageElement.prototype, 'decode')
    .mockImplementation(() => {
      throw new Error('deliberate probe decode refusal')
    })
  try {
    expect(await unknown.useWebKitGrid(2)).toBe(
      server.browser === 'webkit' ? undefined : false,
    )
  } finally {
    decode.mockRestore()
  }
  expect(await unknown.useWebKitGrid(2)).toBe(
    server.browser === 'webkit' ? true : false,
  )
})

test('probe construction refusal stays optional and does not prevent source rendering', async () => {
  const probe = await freshProbe(),
    OriginalImage = window.Image
  let deny = true,
    refusals = 0
  window.Image = new Proxy(OriginalImage, {
    construct(target, args, newTarget) {
      if (deny) {
        refusals++
        throw new Error('deliberate tiny probe construction refusal')
      }
      return Reflect.construct(target, args, newTarget)
    },
  })
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true }),
    root = document.createElement('div')
  root.style.cssText =
    'position:absolute;left:0;top:0;width:8px;height:8px;margin:0;padding:0;background:green'
  document.body.append(root)
  let capture
  try {
    expect(await probe.useWebKitGrid(2)).toBe(
      server.browser === 'webkit' ? undefined : false,
    )
    expect(refusals).toBe(server.browser === 'webkit' ? 1 : 0)
    deny = false
    capture = await renderer.capture(root)
    const image = await capture.toImageData()
    expect(
      Array.from(image.data).every(
        (value, index) => value === [0, 128, 0, 255][index % 4],
      ),
    ).toBe(true)
    expect(await probe.useWebKitGrid(2)).toBe(
      server.browser === 'webkit' ? true : false,
    )
  } finally {
    window.Image = OriginalImage
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
})
