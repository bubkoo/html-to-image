import { expect, test, vi } from 'vitest'
import { commands, server } from 'vitest/browser'
import * as api from '../../src'
import { autoScaleDownHTTPCases } from '../browser/auto-scale-down-http-cases'

const fixtureURL = '/test/browser/fixtures/responsive-images.mjs'
const artDirectionURL = '/test/browser/fixtures/art-directed-images.mjs'

test.each([
  'density-root',
  'density-list',
  'fixed-width',
  'implicit-density',
  'implicit-default',
  'shared-fallback-url',
  'same-url-density',
  'author',
  'ambiguous',
])(
  'preserves the intrinsic size of the selected IMG candidate: %s',
  async (mode) => {
    const { checkIntrinsicSrcset } = await import(
      /* @vite-ignore */ artDirectionURL
    )
    const result = await checkIntrinsicSrcset(api, mode, (id: string) =>
      commands.screenshotScrollSource('#' + id),
    )
    const fallback = mode === 'author' || mode === 'ambiguous'
    expect(result).toMatchObject({
      width: 60,
      height: 60,
      center:
        fallback || mode === 'implicit-default'
          ? [255, 0, 0, 255]
          : mode === 'fixed-width'
            ? [0, 128, 0, 255]
            : [0, 0, 255, 255],
      matchedResource: true,
      matchedSizes: true,
      expectedRequests: true,
      sourceUnchanged: true,
    })
    if (!fallback) expect(result.nativeDifferences).toBe(0)
  },
)

test('exports auto scale-down when the selected PNG is demonstrably scaled down', async () => {
  const { checkAutoScaleDown } = await import(/* @vite-ignore */ fixtureURL)
  const agent = vi
    .spyOn(navigator, 'userAgent', 'get')
    .mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15',
    )
  const vendor = vi
    .spyOn(navigator, 'vendor', 'get')
    .mockReturnValue('Apple Computer, Inc.')
  const platform = vi
    .spyOn(navigator, 'platform', 'get')
    .mockReturnValue('MacIntel')
  const support = vi.spyOn(CSS, 'supports').mockReturnValue(false)
  try {
    const cases = [
      ['wide', 'chosen', true],
      ['small', 'fallback', false],
      ['author', 'author', false],
      ['transparent-tail', 'fallback', false],
      ['padded', 'fallback', false],
    ] as const
    for (let index = 0; index < cases.length; index += 1) {
      const [mode, selected, equalCanvas] = cases[index]
      // eslint-disable-next-line no-await-in-loop
      expect(await checkAutoScaleDown(api, mode)).toMatchObject({
        selected,
        equalCanvas,
        unchanged: true,
      })
    }
    for (let index = 0; index < autoScaleDownHTTPCases.length; index += 1) {
      const { mode, selected, captureRequests, diagnostics } =
        autoScaleDownHTTPCases[index]
      // eslint-disable-next-line no-await-in-loop
      expect(await checkAutoScaleDown(api, mode)).toMatchObject({
        selected,
        equalCanvas: selected === 'chosen',
        unchanged: true,
        diagnostics,
        nativeRequests: 1,
        captureRequests,
      })
    }
    const cause = new Error('HTTP image resolver failed')
    const resolverFailure = await checkAutoScaleDown(
      api,
      'http-stable',
      undefined,
      {
        resources: {
          resolve() {
            throw cause
          },
        },
      },
    ).then(
      () => undefined,
      (error: unknown) => error,
    )
    expect(resolverFailure).toMatchObject({ name: 'ResourceResolverError' })
    expect((resolverFailure as Error & { cause: unknown }).cause).toBe(cause)

    const controller = new AbortController()
    const reason = new Error('HTTP image capture cancelled during resolution')
    await expect(
      checkAutoScaleDown(api, 'http-stable', undefined, {
        signal: controller.signal,
        resources: {
          resolve() {
            controller.abort(reason)
            return undefined
          },
        },
      }),
    ).rejects.toBe(reason)

    const pngURL = '/test/browser/fixtures/auto-scale-down-png.mjs'
    const { autoScaleDownPng } = await import(/* @vite-ignore */ pngURL)
    const bitmap = await (await fetch(autoScaleDownPng)).arrayBuffer()
    const sizes = [750_000, 750_001]
    for (let index = 0; index < sizes.length; index += 1) {
      // A readable PNG can exceed the byte budget even with a small bitmap.
      const blob = new Blob(
        [bitmap, new Uint8Array(sizes[index] - bitmap.byteLength)],
        { type: 'image/png' },
      )
      const url = URL.createObjectURL(blob)
      try {
        const img = new Image()
        img.src = url
        // eslint-disable-next-line no-await-in-loop
        await img.decode()
        expect(img.naturalHeight).toBe(73)
        const result =
          // eslint-disable-next-line no-await-in-loop
          await checkAutoScaleDown(api, 'http-stable', undefined, {
            resources: { resolve: () => blob },
          })
        expect(result).toMatchObject({ selected: 'fallback', unchanged: true })
      } finally {
        URL.revokeObjectURL(url)
      }
    }

    const readPixels = CanvasRenderingContext2D.prototype.getImageData
    const readback = vi
      .spyOn(CanvasRenderingContext2D.prototype, 'getImageData')
      .mockImplementation(function (this: CanvasRenderingContext2D, ...args) {
        if (this.canvas.height === 1)
          throw new DOMException(
            'Image pixels are unavailable',
            'SecurityError',
          )
        return Reflect.apply(readPixels, this, args)
      })
    try {
      expect(await checkAutoScaleDown(api, 'wide')).toMatchObject({
        selected: 'fallback',
        equalCanvas: false,
        unchanged: true,
      })
    } finally {
      readback.mockRestore()
    }

    if (server.browser !== 'webkit') return
    agent.mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1',
    )
    support.mockImplementation(
      (property) => property === '-webkit-touch-callout',
    )
    platform.mockReturnValue('iPhone')
    expect(await checkAutoScaleDown(api, 'wide')).toMatchObject({
      selected: 'chosen',
      equalCanvas: true,
      unchanged: true,
    })

    platform.mockReturnValue('iPad')
    expect(await checkAutoScaleDown(api, 'wide')).toMatchObject({
      selected: 'fallback',
      equalCanvas: false,
      unchanged: true,
    })
  } finally {
    support.mockRestore()
    platform.mockRestore()
    vendor.mockRestore()
    agent.mockRestore()
  }
})

test.skipIf(server.browser !== 'webkit')(
  'retains the loaded automatic intrinsic width of an opaque PNG',
  async () => {
    const { autoNoneCases, checkAutoNone } = await import(
      /* @vite-ignore */ fixtureURL
    )
    const supports = CSS.supports.bind(CSS)
    const mocks = [
      vi
        .spyOn(navigator, 'userAgent', 'get')
        .mockReturnValue(
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15',
        ),
      vi
        .spyOn(navigator, 'vendor', 'get')
        .mockReturnValue('Apple Computer, Inc.'),
      vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel'),
      vi
        .spyOn(CSS, 'supports')
        .mockImplementation((property, value?: string) => {
          if (property === '-webkit-touch-callout' && value === 'none')
            return false
          return value === undefined
            ? supports(property)
            : supports(property, value)
        }),
    ]
    const pattern = vi.spyOn(
      CanvasRenderingContext2D.prototype,
      'createPattern',
    )
    try {
      for (let index = 0; index < autoNoneCases.length; index += 1) {
        const { mode, width, rasterWidth = 41 } = autoNoneCases[index]
        // eslint-disable-next-line no-await-in-loop
        const result = await checkAutoNone(api, mode)
        expect(result, mode).toMatchObject({
          selected: width
            ? 'chosen'
            : mode === 'author'
              ? 'author'
              : 'fallback',
          density: width ? rasterWidth / width : undefined,
          sourceUnchanged: true,
        })
      }
      expect(
        pattern.mock.calls.some(
          ([source]) =>
            source instanceof HTMLImageElement &&
            new URL(source.currentSrc).searchParams.get('variant') === 'tall',
        ),
      ).toBe(false)
      expect(
        pattern.mock.calls.some(
          ([source]) =>
            source instanceof HTMLImageElement &&
            new URL(source.currentSrc).searchParams.get('variant') === 'solid',
        ),
      ).toBe(true)
      const cause = new Error('Automatic raster image resolver failed')
      await expect(
        checkAutoNone(api, 'http-solid', undefined, {
          resources: {
            resolve() {
              throw cause
            },
          },
        }),
      ).rejects.toMatchObject({ name: 'ResourceResolverError', cause })

      const imagesURL = '/test/browser/fixtures/auto-none-http-images.mjs'
      const { httpAutoNonePngs } = await import(/* @vite-ignore */ imagesURL)
      const replacement = await (await fetch(httpAutoNonePngs.changed)).blob()
      expect(
        await checkAutoNone(api, 'http-reload', undefined, {
          resources: {
            resolve() {
              return replacement
            },
          },
        }),
      ).toMatchObject({
        selected: 'chosen',
        density: 41 / 20.125,
        sourceUnchanged: true,
        requests: { native: [['solid', true]], capture: [] },
      })
    } finally {
      pattern.mockRestore()
      mocks.forEach((mock) => mock.mockRestore())
    }
  },
)

test.each([
  'density',
  'srcset-only',
  'srcset-root-handler',
  'srcset-root-recovery',
  'srcset-root-fallback',
  'srcset-root-fallback-recovery',
  'srcset-nested-handler',
  'srcset-nested-recovery',
  'srcset-nested-fallback',
  'srcset-nested-fallback-recovery',
  'srcset-nested-form',
  'srcset-root-data',
  'srcset-root-cache-bust',
  'srcset-nested-broken-fallback',
  'srcset-root-child-img',
  'srcset-sibling-img',
  'srcset-sibling-image',
  'srcset-sibling-feImage',
  'recovery-before-embed',
  'recovery-after-embed',
  'recovery-before-child',
  'recovery-unchanged',
  'recovery-mixed',
  'recovery-density',
  'recovery-invalid',
  'recovery-fragment',
  'recovery-failed-fallback',
  'recovery-placeholder',
  'recovery-newer',
  'recovery-src-before',
  'recovery-src-child',
  'recovery-src-after',
  'recovery-src-responsive',
  'recovery-src-invalid',
  'recovery-src-newer',
  'recovery-src-failed',
  'recovery-src-placeholder',
  'recovery-src-both',
  'recovery-src-resolver',
  'recovery-src-external',
  'recovery-src-picture',
  'sizes',
  'sizes-auto',
  'sizes-auto-contain',
  'sizes-auto-cover',
  'picture',
  'picture-image-root',
  'picture-fallback',
  'onCloneNode',
  'onClone',
  'picture-filtered',
  'picture-source-change',
  'selected-resource',
  'selected-error',
  'cors',
  'cors-denied',
  'cors-recovery',
  'density-none',
  'density-scale-down',
  'clone-fit-none',
  'clone-rule-fit-none',
  'clone-error-fit-none',
])('exports the selected responsive image: %s', async (mode) => {
  const { checkResponsiveImage } = await import(/* @vite-ignore */ fixtureURL)
  expect(await checkResponsiveImage(api, mode)).toBe(true)
})

test.each([
  'none',
  'scale-down',
  'image-root',
  'srcset-only',
  'lazy',
  'clone-source',
  'clone-node-source',
  'selected-resource',
  'selected-error',
  'image-error-hook',
  'non-unit-density',
  '2x-scale-down',
  '2x-srcset-only',
  '2x-selected-resource',
  '2x-selected-error',
  '2x-ambiguous-url',
  '2x-candidate-list',
  '2x-repeated-url-in-list',
  '2x-shared-img-url',
  '1.5x-source-list',
  '1.5x-fallback-list',
  'width-source-list',
  'width-fallback-list',
  '2x-clone-node-source',
  '2x-image-error-hook',
  '1.5x-none',
  '3x-none',
  'width-none',
  'width-scale-down',
  'width-srcset-only',
  'width-clone-sizes',
  'width-clone-node-source',
  'width-selected-error',
  'width-image-error-hook',
  'width-non-unit-density',
  'width-ambiguous-url',
])('preserves intrinsic size and art direction: %s', async (mode) => {
  const { checkArtDirectedImage } = await import(
    /* @vite-ignore */ artDirectionURL
  )
  expect(
    await checkArtDirectedImage(api, mode, (id: string) =>
      commands.screenshotScrollSource('#' + id),
    ),
  ).toBe(true)
})

test('retains intrinsic size when the browser recovers a width candidate after a leading comma', async () => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 40
  const context = canvas.getContext('2d')!
  context.fillStyle = 'blue'
  context.fillRect(0, 0, 40, 40)
  const url = canvas.toDataURL()

  const picture = document.createElement('picture')
  picture.style.cssText =
    'display:block;width:60px;height:60px;background:white'
  const source = document.createElement('source')
  source.srcset = `,${url} 40w`
  source.sizes = '20px'
  const image = document.createElement('img')
  image.style.cssText = 'display:block;width:60px;height:60px;object-fit:none'
  image.src = url
  picture.append(source, image)
  const renderer = api.createRenderer({ skipFonts: true, pixelRatio: 1 })
  document.body.append(picture)
  try {
    await image.decode()
    expect(image.currentSrc).toBe(url)
    expect(image.naturalWidth).toBe(20)

    const capture = await renderer.capture(picture)
    try {
      const { width, height, data } = await capture.toImageData()
      expect([width, height]).toEqual([60, 60])
      const pixel = (x: number, y: number) => {
        const offset = 4 * (y * width + x)
        return Array.from(data.subarray(offset, offset + 4))
      }
      expect(pixel(20, 30)).toEqual([0, 0, 255, 255])
      expect(pixel(39, 30)).toEqual([0, 0, 255, 255])
      expect(pixel(19, 30)).toEqual([255, 255, 255, 255])
      expect(pixel(40, 30)).toEqual([255, 255, 255, 255])
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    picture.remove()
  }
})
