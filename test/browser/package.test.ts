import { expect, test, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { autoScaleDownHTTPCases } from './auto-scale-down-http-cases'

test.describe('report export sizes', () => {
  test.use({ deviceScaleFactor: 2 })
  ;(['ESM', 'UMD'] as const).forEach((format) => {
    test(`built ${format} separates image transfers from SVG and JPEG bytes`, async ({
      page,
    }, testInfo) => {
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      const rows = await page.evaluate(async (build) => {
        const endpoint = '/es/index.js'
        const fixture = '/test/browser/fixtures/export-size.mjs'
        const { measureReport } = await import(/* @vite-ignore */ fixture)
        const api =
          build === 'ESM'
            ? await import(/* @vite-ignore */ endpoint)
            : (
                window as typeof window & {
                  htmlToImage: typeof import('../../src')
                }
              ).htmlToImage
        return [
          await measureReport(api, {}),
          await measureReport(api, { pixelRatio: 1 }),
          await measureReport(api, {
            pixelRatio: 1,
            canvasWidth: 1,
            canvasHeight: 1,
            type: 'image/jpeg',
          }),
        ]
      }, format)
      const report = JSON.stringify({
        browser: testInfo.project.name,
        format,
        rows,
      })
      await testInfo.attach('export-size.json', {
        body: report,
        contentType: 'application/json',
      })
      process.stdout.write('Export sizes ' + report + '\n')
      const dimensions = [
        [164, 146],
        [82, 73],
        [1, 1],
      ]
      rows.forEach((row, index) => {
        expect(row.canvas).toEqual(dimensions[index])
        expect(row.decoded).toEqual(dimensions[index])
        expect([row.jpegWidth, row.jpegHeight]).toEqual(dimensions[index])
        expect(row.captureBytes).toBe(164)
        expect(row.rasterBytes).toBe(0)
        expect(row.directBytes).toBe(164)
        expect(row.imageBytes).toBe(328)
        expect(row.svgURLBytes).toBeGreaterThan(row.svgBytes)
        expect(row.svgBytes).toBeGreaterThan(row.imageBytes)
        expect(row.jpegBytes).toBeGreaterThan(0)
        expect(row.directJpegBytes).toBeGreaterThan(0)
        if (index < 2)
          expect(row.center).toEqual([
            [192, 49, 144, 255],
            [192, 49, 144, 255],
          ])
      })
    })
  })
})

test.describe('responsive report export route', () => {
  test.use({ deviceScaleFactor: 2 })
  ;[
    [320, 240, 800],
    [640, 360, 320],
  ].forEach(([width, height, hostWidth]) => {
    test(`export route lays out at ${width}x${height} independently of the host`, async ({
      page,
      context,
    }) => {
      const reference = await context.newPage()
      try {
        await reference.setViewportSize({ width, height })
        await reference.goto(
          '/test/browser/fixtures/responsive-export-route.html',
        )
        await reference.evaluate(async () => {
          const report = await (
            window as typeof window & {
              reportReady(): Promise<HTMLElement>
            }
          ).reportReady()
          report.getBoundingClientRect()
          await document.fonts.ready
        })
        const nativePng = (
          await reference.screenshot({ scale: 'css' })
        ).toString('base64')
        await page.setViewportSize({ width: hostWidth, height: 500 })
        await page.goto('/test/browser/umd.html')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
        const result = await page.evaluate(
          async ({ width, height, nativePng }) => {
            const browser = window as typeof window & {
              htmlToImage: typeof import('../../src')
            }
            const fixtureURL =
              '/test/browser/fixtures/responsive-export-viewport.mjs'
            const helperURL = '/examples/report-export/viewport.js'
            const fixture = await import(/* @vite-ignore */ fixtureURL)
            const { exportReportAtViewport } = await import(
              /* @vite-ignore */ helperURL
            )
            return fixture.checkResponsiveExport(
              browser.htmlToImage,
              exportReportAtViewport,
              {
                width,
                height,
                nativePng,
              },
            )
          },
          { width, height, nativePng },
        )
        expect(result.state.viewport).toEqual([width, height])
        expect(result.state.tile).toEqual([width / 2, height / 2])
        expect(result.state.dpr).toBe(2)
        expect(result.state.reportAbsentAtLoad).toBe(true)
        expect(result.state.fontStatusAtClone).toBe('loaded')
        expect(result.state.asset).toContain(
          '/test/browser/fixtures/responsive-export-route.png',
        )
        expect(result.result.size).toEqual([width, height])
        expect(result.native.size).toEqual([width, height])
        expect(result.result.pixels).toEqual([
          width >= 480 ? [20, 150, 60, 255] : [150, 40, 50, 255],
          [40, 90, 140, 255],
          width >= 500 ? [40, 60, 180, 255] : [160, 80, 20, 255],
          [30, 140, 150, 255],
          [192, 31, 111, 255],
        ])
        expect(result.result.pixels).toEqual(result.native.pixels)
        expect(result.aborted).toBe('stop route readiness')
        expect(result.timedOut).toBe('TimeoutError')
        expect(result.wrongDocument).toBe(
          'The report must belong to the active export document',
        )
        expect(result.disallowed).toBe(
          'The export route must be same-origin HTTP(S)',
        )
        expect(result.hostUnchanged).toBe(true)
      } finally {
        await reference.close()
      }
    })
  })
})

test('report example previews and downloads all three formats', async ({
  page,
}) => {
  await page.goto('/examples/report-export/index.html')
  await page.locator('#report').evaluate((report) => {
    report.style.backgroundImage = 'url(/test/browser/report-unavailable.png)'
  })
  await page.getByRole('button', { name: '生成预览' }).click()
  const preview = page.locator('#preview')
  const downloadLink = page.locator('#download')
  const status = page.getByRole('status')
  await expect(downloadLink).toBeVisible()
  await expect(page.locator('#resource-warnings')).toBeVisible()
  await page.getByText('资源诊断').click()
  await expect(page.locator('#warning-list')).toContainText('http 404 → omit')

  const readPreviewSize = () =>
    preview.evaluate(async (element: HTMLImageElement) => {
      await element.decode()
      return [element.naturalWidth, element.naturalHeight]
    })
  const download = async (format: string, extension: string) => {
    await page.getByRole('button', { name: format, exact: true }).click()
    const completion = page.waitForEvent('download')
    await downloadLink.click()
    const file = await completion
    expect(file.suggestedFilename()).toBe('report-2026-11.' + extension)
    return readFile(await file.path())
  }

  const png = await download('PNG', 'png')
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  const [width, height] = await readPreviewSize()
  await expect(status).toContainText(width + ' × ' + height + ' 位图 px')

  const jpeg = await download('JPEG', 'jpg')
  expect(jpeg.subarray(0, 3).toString('hex')).toBe('ffd8ff')
  expect(await readPreviewSize()).toEqual([width, height])

  const svg = (await download('SVG', 'svg')).toString('utf8')
  expect(await readPreviewSize()).toEqual([width / 2, height / 2])
  await expect(status).toContainText(width / 2 + ' × ' + height / 2 + ' CSS px')
  expect(svg).toContain('归档副本 · 示例数据')
  expect(svg).not.toContain('生成预览')
  await expect(page.locator('[data-export-caption]')).toHaveText('示例数据')
})

;(
  [
    { dpr: 2, ratio: 1 },
    { dpr: 3, ratio: 3 },
  ] as const
).forEach(({ dpr, ratio }) => {
  test.describe(`Safari fractional grid DPR${dpr}`, () => {
    test.use({ deviceScaleFactor: dpr })
    ;(['ESM', 'UMD'] as const).forEach((format) => {
      test(`built ${format} fractional grid preserves native pixels and source`, async ({
        page,
        browserName,
      }) => {
        await page.goto('/test/browser/umd.html')
        if (format === 'UMD')
          await page.addScriptTag({ url: '/dist/html-to-image.js' })
        await page.exposeFunction('readGridNative', async (id: string) =>
          (
            await page
              .locator('#' + id)
              .screenshot({ scale: ratio === 1 ? 'css' : 'device' })
          ).toString('base64'),
        )
        const result = await page.evaluate(
          async ({ format, ratio }) => {
            const browser = window as typeof window & {
              htmlToImage: typeof import('../../src')
              readGridNative: (id: string) => Promise<string>
            }
            const endpoint = '/es/index.js',
              fixtureURL = '/test/browser/fixtures/webkit-fractional-grid.mjs'
            const api =
              format === 'ESM'
                ? await import(/* @vite-ignore */ endpoint)
                : browser.htmlToImage
            const fixture = await import(/* @vite-ignore */ fixtureURL)
            return fixture.checkFractionalGridNative(
              api,
              ratio,
              async (id: string) => {
                const image = new Image()
                image.src =
                  'data:image/png;base64,' + (await browser.readGridNative(id))
                await image.decode()
                const canvas = document.createElement('canvas')
                canvas.width = image.naturalWidth
                canvas.height = image.naturalHeight
                const context = canvas.getContext('2d')!
                context.drawImage(image, 0, 0)
                return context.getImageData(0, 0, canvas.width, canvas.height)
              },
            )
          },
          { format, ratio },
        )
        expect(result.differentChannels).toBe(0)
        expect(result.sourceDraws).toBe(1)
        expect(result.sourceUnchanged).toBe(true)
        expect(result.offsetsUnchanged).toBe(true)
        expect(result.frozenUnchanged).toBe(true)
        if (browserName !== 'webkit') {
          expect(result.sourceIsPublic).toBe(true)
          expect(result.probeDraws).toBe(0)
        }
      })
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  test(`built ${format} exports Firefox video with an optional pixel-grid observation`, async ({
    page,
    browserName,
  }) => {
    await page.route(
      /\/test\/browser\/firefox-video\.(webm|mp4)$/,
      async (route) => {
        const extension = route.request().url().split('.').pop()
        await route.fulfill({
          body: await readFile(`test/resources/video/flower.${extension}`),
          contentType: `video/${extension}`,
        })
      },
    )
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.exposeFunction('screenshotFirefoxVideo', async (id: string) =>
      (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
        'base64',
      ),
    )
    const compatible =
      browserName === 'firefox' && process.platform === 'darwin'
    await page.evaluate(
      async ({ format, compatible }) => {
        const browser = window as typeof window & {
          htmlToImage: typeof import('../../src')
          screenshotFirefoxVideo: (id: string) => Promise<string>
        }
        const endpoint = '/es/index.js'
        const client =
          format === 'ESM'
            ? await import(/* @vite-ignore */ endpoint)
            : browser.htmlToImage
        const fixturePath = '/test/browser/fixtures/firefox-video-raster.mjs'
        const { checkFirefoxVideoRaster, checkFirefoxVideoRasterRows } =
          await import(/* @vite-ignore */ fixturePath)
        const rows = await checkFirefoxVideoRaster(
          client,
          '/test/browser/firefox-video',
          browser.screenshotFirefoxVideo,
        )
        checkFirefoxVideoRasterRows(rows, compatible)
      },
      { format, compatible },
    )
  })
})

function registerVideoRasterTests(pixelRatio: 1 | 2) {
  test.use({ deviceScaleFactor: pixelRatio })
  ;(['ESM', 'UMD'] as const).forEach((format) => {
    test(`built ${format} preserves native video sampling without rewriting SVG`, async ({
      page,
      browserName,
    }) => {
      await page.route(
        /\/test\/browser\/video-raster\.(webm|mp4)$/,
        async (route) => {
          const extension = route.request().url().split('.').pop()
          await route.fulfill({
            body: await readFile(`test/resources/video/flower.${extension}`),
            contentType: `video/${extension}`,
          })
        },
      )
      await page.goto('/test/browser/umd.html')
      await page.locator('#capture').evaluate((node) => node.remove())
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      const nativeDesktop =
        browserName === 'webkit' && process.platform === 'darwin'
      await page.exposeFunction('readNativeVideoGrid', async () =>
        (
          await page.screenshot({
            scale: 'device',
            omitBackground: nativeDesktop,
          })
        ).toString('base64'),
      )
      const rows = await page.evaluate(
        async ({ format, nativeDesktop, pixelRatio }) => {
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readNativeVideoGrid: () => Promise<string>
          }
          const endpoint = '/es/index.js'
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : browser.htmlToImage
          const fixtureURL = '/test/browser/fixtures/video-raster-grid.mjs'
          const { checkVideoRasterGrid } = await import(
            /* @vite-ignore */ fixtureURL
          )
          const media = await checkVideoRasterGrid(
            api,
            '/test/browser/video-raster',
            browser.readNativeVideoGrid,
            pixelRatio,
            nativeDesktop,
          )
          if (!nativeDesktop || pixelRatio === 1) return media
          const stream = await checkVideoRasterGrid(
            api,
            undefined,
            browser.readNativeVideoGrid,
          )
          return [...media, ...stream]
        },
        { format, nativeDesktop, pixelRatio },
      )
      const nativeModes =
        pixelRatio === 1
          ? [
              'right-crop',
              'left-crop',
              'center-crop',
              'integer-origin-crop',
              'fractional-origin-crop',
              'outside-origin-crop',
              'fill',
              'contain',
              'horizontal-cover',
              'scale-down',
              'contain-outside-alignment',
            ]
          : [
              'horizontal-cover',
              'vertical-cover',
              'contain',
              'none-large',
              'scale-down-large',
              'contain-outside-alignment',
              'fill',
              'transparent',
              'fractional-root-origin',
              'fractional-root-contain',
              'stream-active',
              'stream-paused',
              'stream-none',
              'stream-scale-down',
              'stream-fractional-root',
              'stream-advance',
            ]
      const customPositions = new Map([
        ['right-crop', '100% 100%'],
        ['left-crop', '0% 0%'],
        ['center-crop', '50% 50%'],
        ['integer-origin-crop', '12.5% 62.5%'],
        ['fractional-origin-crop', '12.25% 62.5%'],
        ['outside-origin-crop', '-12.5% 62.5%'],
        ['custom-position', '20% 25%'],
        ['contain-outside-alignment', '-22% 124%'],
      ])
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index]
        expect(row, row.name).toMatchObject({
          unchanged: true,
          unchangedMedia: true,
          fullFrame: true,
          insetsPreserved: true,
          advanced: row.name === 'stream-advance',
        })
        expect(row.publicGeometry, row.name).toEqual([
          '0 0 240 170',
          pixelRatio === 1
            ? '76px'
            : row.name === 'vertical-cover'
              ? '93.5px'
              : '131.5px',
          customPositions.get(row.name) ?? '83% 19%',
        ])
        if (nativeDesktop && nativeModes.includes(row.name)) {
          if (
            pixelRatio === 2 ||
            row.name === 'right-crop' ||
            row.name === 'fill'
          )
            expect(row.nativeReplayDifference, row.name).toBeGreaterThan(0)
          expect(row.nativeDifference, row.name).toBe(0)
        } else expect(row.replayDifference, row.name).toBe(0)
      }
    })
  })
}

test.describe('Video raster at native DPR1', () => registerVideoRasterTests(1))
test.describe('Video raster at native DPR2', () => registerVideoRasterTests(2))

;[1, 2].forEach((dpr) => {
  test.describe('Desktop transparent pixel grid at DPR' + dpr, () => {
    test.use({ deviceScaleFactor: dpr })
    ;(['ESM', 'UMD'] as const).forEach((format) => {
      test(`built ${format} transparent pixel grid preserves native pixels`, async ({
        page,
        browserName,
      }) => {
        const nativeDesktop =
          browserName === 'webkit' && process.platform === 'darwin'
        await page.goto('/test/browser/umd.html')
        await page.locator('#capture').evaluate((node) => node.remove())
        if (format === 'UMD')
          await page.addScriptTag({ url: '/dist/html-to-image.js' })
        await page.exposeFunction('readAlphaGridNative', async (id: string) =>
          (
            await page.locator('#' + id).screenshot({
              scale: 'device',
              omitBackground: nativeDesktop,
            })
          ).toString('base64'),
        )
        const rows = await page.evaluate(
          async ({ format, dpr }) => {
            const browser = window as typeof window & {
              htmlToImage: typeof import('../../src')
              readAlphaGridNative: (id: string) => Promise<string>
            }
            const endpoint = '/es/index.js'
            const fixtureURL =
              '/test/browser/fixtures/webkit-fractional-grid.mjs'
            const api =
              format === 'ESM'
                ? await import(/* @vite-ignore */ endpoint)
                : browser.htmlToImage
            const fixture = await import(/* @vite-ignore */ fixtureURL)
            return fixture.checkAlphaFractionalGridNative(
              api,
              async (id: string) => {
                const image = new Image()
                image.src =
                  'data:image/png;base64,' +
                  (await browser.readAlphaGridNative(id))
                await image.decode()
                const canvas = document.createElement('canvas')
                canvas.width = image.naturalWidth
                canvas.height = image.naturalHeight
                const context = canvas.getContext('2d', {
                  willReadFrequently: true,
                })!
                context.drawImage(image, 0, 0)
                return context.getImageData(0, 0, canvas.width, canvas.height)
              },
              dpr,
            )
          },
          { format, dpr },
        )
        for (let i = 0; i < rows.length; i += 1) {
          const row = rows[i]
          if (row.paint.startsWith('round-')) {
            const readback =
              nativeDesktop &&
              ['round-solid', 'round-alpha', 'round-multiple'].includes(
                row.paint,
              )
            if (readback || (nativeDesktop && row.paint === 'round-square'))
              expect(row.differentChannels, row.paint).toBe(0)
            expect(row.readbackDraws, row.paint).toEqual([readback])
            expect(row.sourceDraws, row.paint).toEqual([true])
          } else {
            const dense = ['gradient', 'translucent', 'solid'].includes(
              row.paint,
            )
            if (nativeDesktop && row.paint !== 'blend')
              expect(row.differentChannels, row.paint).toBe(0)
            expect(row.sourceDraws, row.paint).toEqual([
              !nativeDesktop || !dense,
            ])
          }
          expect(row.corner, row.paint).toEqual([0, 0, 0, 0])
          expect(row.sourceUnchanged, row.paint).toBe(true)
          expect(row.frozenUnchanged, row.paint).toBe(true)
        }
      })
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  test(`built ${format} native font scroll freezes its first image offset`, async ({
    page,
  }) => {
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.exposeFunction('readScrollAnchorNative', async (id: string) => {
      const png = await page.locator('#' + id).screenshot({ scale: 'css' })
      return png.toString('base64')
    })
    const result = await page.evaluate(async (format) => {
      const endpoint = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/native-scroll-anchoring.mjs'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
        readScrollAnchorNative: (id: string) => Promise<string>
      }
      const api =
        format === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : browser.htmlToImage
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      return fixture.checkNativeScrollAnchoring(api, async (id: string) => {
        const image = new Image()
        image.src =
          'data:image/png;base64,' + (await browser.readScrollAnchorNative(id))
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        const context = canvas.getContext('2d')!
        context.drawImage(image, 0, 0)
        return context.getImageData(0, 0, canvas.width, canvas.height)
      })
    }, format)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.sourceOffset).toEqual([40, 47])
    expect(result.capturedPositions).toEqual(result.nativePositions)
    const endpoint =
      format === 'ESM' ? '/es/index.js' : '/dist/html-to-image.js'
    expect(requests.some((url) => new URL(url).pathname === endpoint)).toBe(
      true,
    )
    expect(
      requests.some((url) => new URL(url).pathname.startsWith('/src/')),
    ).toBe(false)
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  ;[
    'single-scrolled',
    'both-zero',
    'both-scrolled',
    'both-inline',
    'both-flex-positioned',
    'both-inline-flex-positioned',
    'both-style-identity',
    'both-sibling-font',
  ].forEach((kind) => {
    test(`built ${format} existing scroll target: ${kind}`, async ({
      page,
    }, testInfo) => {
      const requests: string[] = []
      page.on('request', (request) => requests.push(request.url()))
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction(
        'readExistingTargetNative',
        async (id: string) => {
          const png = await page.locator('#' + id).screenshot({ scale: 'css' })
          await testInfo.attach('native-existing-target.png', {
            body: png,
            contentType: 'image/png',
          })
          return png.toString('base64')
        },
      )
      const result = await page.evaluate(
        async ({ format, kind }) => {
          const endpoint = '/es/index.js'
          const fixtureURL =
            '/test/browser/fixtures/native-scroll-existing-target.mjs'
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readExistingTargetNative: (id: string) => Promise<string>
          }
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : browser.htmlToImage
          if (!api) throw new Error('Built existing-target API missing')
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          return fixture.checkExistingScrollTarget(
            api,
            kind,
            async (id: string) => {
              const image = new Image()
              image.src =
                'data:image/png;base64,' +
                (await browser.readExistingTargetNative(id))
              await image.decode()
              const canvas = document.createElement('canvas')
              canvas.width = image.naturalWidth
              canvas.height = image.naturalHeight
              const context = canvas.getContext('2d')!
              context.drawImage(image, 0, 0)
              return context.getImageData(0, 0, canvas.width, canvas.height)
            },
          )
        },
        { format, kind },
      )
      if (kind === 'both-style-identity') {
        expect(result.competitorClassCount).toBe(2)
        expect(result.competitorInlineSnap).toBe('start')
      }
      if (kind === 'both-sibling-font')
        expect(result.fontStylePrepended).toBe(true)
      expect(result.sourceUnchanged).toBe(true)
      expect(result.nativeColors.orange).toBe(25)
      expect(result.nativeColors.purple).toBe(
        kind === 'single-scrolled' ? 0 : 25,
      )
      if (kind.endsWith('-flex-positioned'))
        expect(result.nativeColors.cyan).toBe(64)
      expect(result.differentChannels).toBe(0)
      expect(result.barStripDifferentChannels).toBe(0)
      expect(result.captureColors).toEqual(result.nativeColors)
      const endpoint =
        format === 'ESM' ? '/es/index.js' : '/dist/html-to-image.js'
      expect(requests.some((url) => new URL(url).pathname === endpoint)).toBe(
        true,
      )
      expect(
        requests.some((url) => new URL(url).pathname.startsWith('/src/')),
      ).toBe(false)
      await testInfo.attach('existing-target-result.json', {
        body: Buffer.from(JSON.stringify({ format, kind, result, requests })),
        contentType: 'application/json',
      })
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  ;[
    'active-auto',
    'callback-visible',
    'callback-contain-size',
    'retained-important-auto',
    'callback-important-visible',
    'callback-important-auto',
    'inline-important-auto-new-visible',
    'selected-empty',
  ].forEach((kind) => {
    test(`built ${format} content visibility: ${kind}`, async ({
      page,
    }, testInfo) => {
      const requests: string[] = []
      page.on('request', (request) => requests.push(request.url()))
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction('readVisibilityNative', async (id: string) => {
        const png = await page.locator('#' + id).screenshot({ scale: 'css' })
        await testInfo.attach('native-content-visibility.png', {
          body: png,
          contentType: 'image/png',
        })
        return png.toString('base64')
      })
      const result = await page.evaluate(
        async ({ format, kind }) => {
          const esmURL = '/es/index.js'
          const fixtureURL = '/test/browser/fixtures/content-visibility.mjs'
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readVisibilityNative: (id: string) => Promise<string>
          }
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ esmURL)
              : browser.htmlToImage
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          const readNative = async (id: string) => {
            const image = new Image()
            image.src =
              'data:image/png;base64,' +
              (await browser.readVisibilityNative(id))
            await image.decode()
            const canvas = document.createElement('canvas')
            canvas.width = image.naturalWidth
            canvas.height = image.naturalHeight
            const context = canvas.getContext('2d')!
            context.drawImage(image, 0, 0)
            return context.getImageData(0, 0, canvas.width, canvas.height)
          }
          return fixture.checkContentVisibility(api, kind, readNative)
        },
        { format, kind },
      )
      expect(result.sourceActive).toBe(true)
      expect(result.sourceUnchanged).toBe(true)
      expect(result.differentChannels).toBe(0)
      expect(result.alphaDifferentPixels).toBe(0)
      expect(result.transparentPixels).toBe(result.expectedTransparentPixels)
      const endpoint =
        format === 'ESM' ? '/es/index.js' : '/dist/html-to-image.js'
      expect(requests.some((url) => new URL(url).pathname === endpoint)).toBe(
        true,
      )
      expect(
        requests.some((url) => new URL(url).pathname.startsWith('/src/')),
      ).toBe(false)
      await testInfo.attach('content-visibility-result.json', {
        body: Buffer.from(JSON.stringify({ format, kind, result, requests })),
        contentType: 'application/json',
      })
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  ;[
    'stylesheet-height',
    'auto-content',
    'shadowed-client-rects',
    'ancestor-parentElement',
    'ancestor-getRootNode',
  ].forEach((kind) => {
    test(`built ${format} fragmented block: ${kind}`, async ({
      page,
    }, testInfo) => {
      const requests: string[] = []
      page.on('request', (request) => requests.push(request.url()))
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction('readFragmentNative', async (id: string) => {
        const png = await page.locator('#' + id).screenshot({ scale: 'css' })
        await testInfo.attach('native-fragment.png', {
          body: png,
          contentType: 'image/png',
        })
        return png.toString('base64')
      })
      const result = await page.evaluate(
        async ({ format, kind }) => {
          const esmURL = '/es/index.js'
          const fixtureURL = '/test/browser/fixtures/fragmented-layout.mjs'
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readFragmentNative: (id: string) => Promise<string>
          }
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ esmURL)
              : browser.htmlToImage
          if (!api) throw new Error('Built fragment API missing')
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          const readNative = async (id: string) => {
            const image = new Image()
            image.src =
              'data:image/png;base64,' + (await browser.readFragmentNative(id))
            await image.decode()
            const canvas = document.createElement('canvas')
            canvas.width = image.naturalWidth
            canvas.height = image.naturalHeight
            const context = canvas.getContext('2d')!
            context.drawImage(image, 0, 0)
            return context.getImageData(0, 0, canvas.width, canvas.height)
          }
          return fixture.checkFragmentedLayout(api, kind, readNative)
        },
        { format, kind },
      )
      expect(result.sourceUnchanged).toBe(true)
      expect(result.differentChannels).toBe(0)
      const endpoint =
        format === 'ESM' ? '/es/index.js' : '/dist/html-to-image.js'
      expect(requests.some((url) => new URL(url).pathname === endpoint)).toBe(
        true,
      )
      expect(
        requests.some((url) => new URL(url).pathname.startsWith('/src/')),
      ).toBe(false)
      await testInfo.attach('fragment-result.json', {
        body: Buffer.from(JSON.stringify({ format, kind, result, requests })),
        contentType: 'application/json',
      })
    })
  })
})

const cases = [
  'ESM import and basic PNG',
  'React Flow export preserves CSS-styled SVG edges',
  'UMD global and pixels',
  'empty video preserves background and border',
  'canvas snapshot pixels',
  'explicit dimensions and pixel ratio',
  'fractional fonts and tight last word',
  'SVG font-family glyph pixels',
  'SVG references after clone transforms',
  'iframe fonts and document scope',
  'capture source document lifetime',
  'pseudo background and injected mask resources',
  'SVG dependency graphs and reference precedence',
  'external SVG preserves native stylesheet scope',
  'external SVG use cycles preserve scoped identities',
  'external SVG font units retain loaded metrics',
  'external SVG data stylesheet imports preserve native scope',
  'external SVG redirects preserve file CSS bases',
  'external SVG fragments preserve native paint scope',
  'resource cache lifetime',
  'native HTTP cache policy',
  'per-URL resource credentials',
  'per-URL request options',
  'relative clone resources and callback errors',
  'per-node customization',
  'shadow slot fallback and assignment',
  'same-origin iframe viewport',
  'nested visible scroll position',
  'mixed text and inline scroll positions',
  'fixed positioning follows its source containing block',
  'scroll preserves positioned containing blocks',
  'scrollbar box preserves native space',
  'sticky child after spacer',
  'same-document clip path',
  'SVG use local and external symbols',
  'large embedded data image',
  'snapshot retries preserve frozen pixels',
  'cross-origin stylesheet fallback',
  'repeated Content-Type embeds image and CSS',
  'asynchronous image error recovery',
]

cases.forEach((name) => {
  test(`built ESM: ${name}`, async ({ page }) => {
    await page.goto(`/test/browser/smoke.html?case=${encodeURIComponent(name)}`)
    const results = page.locator('#results')
    await expect(results).toContainText('DONE', { timeout: 60000 })
    const text = await results.textContent()
    expect(text).toContain(`PASS ${name}`)
    expect(text).not.toContain('FAIL')
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  test(`built ${format} exports a decodable PNG with HTML directives`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api: typeof import('../../src') =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : browser.htmlToImage
      const node = document.createElement('div')
      node.style.cssText = 'width:20px;height:20px'
      node.innerHTML =
        '<div x-bind:class="active" @click="go" style="height:100%;background:red"></div>'
      document.body.append(node)
      try {
        const image = new Image()
        image.src = await api.toPng(node, { pixelRatio: 1, skipFonts: true })
        await image.decode()
        const context = document.createElement('canvas').getContext('2d')!
        context.drawImage(image, 0, 0)
        return Array.from(context.getImageData(10, 10, 1, 1).data)
      } finally {
        node.remove()
      }
    }, format)
    expect(result).toEqual([255, 0, 0, 255])
  })

  test(`built ${format} shares a plain font URL with suffix-like fragments`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const requests: string[] = []
    page.on('request', (request) => {
      if (
        request.resourceType() === 'fetch' &&
        request.url().includes('font-metrics.ttf')
      )
        requests.push(request.url())
    })
    const counts = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api: typeof import('../../src') =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : browser.htmlToImage
      const style = document.createElement('style')
      style.textContent = ['', '#bold', '#italic.woff2', '#regular']
        .map(
          (suffix, i) =>
            `@font-face{font-family:HintBatch;font-weight:${100 * (i + 1)};src:url("/test/browser/fixtures/font-metrics.ttf${suffix}")}`,
        )
        .join('')
      document.head.append(style)
      const root = document.querySelector<HTMLElement>('#capture')!
      root.style.font = '20px HintBatch'
      root.textContent = 'AA'
      const first = await api.getFontEmbedCSS(root)
      const next = await api.getFontEmbedCSS(root, { cacheBust: true })
      return [first, next].map((css) => (css.match(/base64,/g) || []).length)
    }, format)
    expect(counts).toEqual([4, 4])
    expect(requests).toHaveLength(2)
    expect(new URL(requests[0]).search).toBe('')
    expect(new URL(requests[1]).searchParams.has('_htmlToImage')).toBe(true)
  })

  test(`built ${format} shares a font GET across fragment-only variants per capture`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const requests: string[] = []
    page.on('request', (request) => {
      if (
        request.resourceType() === 'fetch' &&
        request.url().includes('font-metrics.ttf')
      )
        requests.push(request.url())
    })
    const counts = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api: typeof import('../../src') =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : browser.htmlToImage
      const style = document.createElement('style')
      style.textContent = [100, 200, 300, 400]
        .map(
          (weight) =>
            `@font-face{font-family:Batch; font-weight:${weight};src:url("/test/browser/fixtures/font-metrics.ttf?v=1#face${weight}") format("truetype")}`,
        )
        .join('')
      document.head.append(style)
      const root = document.querySelector<HTMLElement>('#capture')!
      root.style.font = '20px Batch'
      root.textContent = 'AA'
      const css = await api.getFontEmbedCSS(root)
      const next = await api.getFontEmbedCSS(root, { cacheBust: true })
      return [css, next].map((value) => (value.match(/base64,/g) || []).length)
    }, format)
    expect(counts).toEqual([4, 4])
    expect(requests).toHaveLength(2)
    expect(new URL(requests[0]).search).toBe('?v=1')
    expect(new URL(requests[1]).searchParams.has('_htmlToImage')).toBe(true)
  })

  test(`built ${format} keeps the source's conditional SVG font faces`, async ({
    page,
  }) => {
    const alternateRequests: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.searchParams.get('face') === 'alternate')
        alternateRequests.push(url.searchParams.get('conditional') || '')
    })
    await page.exposeFunction('__conditionalFontPNG', async (id: string) =>
      (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
        'base64',
      ),
    )
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.evaluate(async (format) => {
      const scope = window as typeof window & {
        htmlToImage: typeof import('../../src')
        __conditionalFontPNG: (id: string) => Promise<string>
      }
      const endpoint = '/es/index.js'
      const api = format === 'UMD' ? scope.htmlToImage : await import(endpoint)
      const fixtureURL = '/test/browser/fixtures/svg-conditional-font-faces.mjs'
      const fixture = await import(fixtureURL)
      const modes: string[] = fixture.conditionalSVGFontModes
      for (let i = 0; i < modes.length; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await fixture.checkConditionalSVGFontFace(
          api,
          modes[i],
          scope.__conditionalFontPNG,
        )
      }
    }, format)
    expect([...new Set(alternateRequests)]).toEqual(['active-media'])
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  ;(['scroll', 'scrollbars', 'style-resources'] as const).forEach((group) => {
    test(`built ${format}: native ${group} matches actual source pixels`, async ({
      page,
    }, testInfo) => {
      await page.exposeFunction('__nativeScrollSourcePNG', async (id: string) =>
        (
          await page.locator(`[id=${JSON.stringify(id)}]`).screenshot({
            scale: 'css',
            timeout: 5000,
          })
        ).toString('base64'),
      )
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      const report = await page.evaluate(
        async ({ format, group }) => {
          const scope = window as typeof window & {
            htmlToImage: typeof import('../../src')
            __nativeScrollSourcePNG(id: string): Promise<string>
          }
          const apiURL = '/es/index.js'
          const api =
            format === 'UMD' ? scope.htmlToImage : await import(apiURL)
          if (!api?.createRenderer)
            throw new Error(`${format} createRenderer export is missing`)
          const fixtureURL =
            group === 'style-resources'
              ? '/test/browser/fixtures/scrollbar-style-resources.mjs'
              : `/test/browser/fixtures/native-${group}.mjs`
          const fixture = await import(fixtureURL)
          const kinds: string[] =
            group === 'scroll'
              ? fixture.nativeScrollCases
              : group === 'scrollbars'
                ? fixture.nativeScrollbarCases
                : fixture.scrollbarStyleResourceCases
          const check =
            group === 'scroll'
              ? fixture.checkNativeScroll
              : group === 'scrollbars'
                ? fixture.checkNativeScrollbars
                : fixture.checkScrollbarStyleResources
          const readNative = async (id: string) => {
            const png = await scope.__nativeScrollSourcePNG(id)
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
          const supportsLegacy = CSS.supports('selector(::-webkit-scrollbar)')
          const report = {
            format,
            group,
            userAgent: navigator.userAgent,
            dpr: devicePixelRatio,
            listed: kinds.length,
            executed: [] as string[],
            passed: [] as string[],
            failed: [] as { kind: string; error: string }[],
            unsupported: [] as { kind: string; reason: string }[],
          }
          for (let index = 0; index < kinds.length; index += 1) {
            const kind = kinds[index]
            if (
              (group === 'style-resources' ||
                (group === 'scrollbars' && kind.startsWith('legacy'))) &&
              !supportsLegacy
            ) {
              report.unsupported.push({
                kind,
                reason: 'CSS.supports(selector(::-webkit-scrollbar)) is false',
              })
              continue
            }
            report.executed.push(kind)
            try {
              // Run every supported case even if another case fails. A warmed
              // replay or a successful later case never replaces its verdict.
              // eslint-disable-next-line no-await-in-loop
              await check(api, kind, readNative)
              report.passed.push(kind)
            } catch (error) {
              report.failed.push({
                kind,
                error:
                  ((error as Error).message || String(error)) +
                  '\n' +
                  ((error as Error).stack || ''),
              })
            }
          }
          return report
        },
        { format, group },
      )
      await testInfo.attach('native-source-pixel-verdicts', {
        body: JSON.stringify(report, null, 2),
        contentType: 'application/json',
      })
      report.unsupported.forEach(({ kind, reason }) => {
        testInfo.annotations.push({
          type: 'unsupported fixture',
          description: `${kind}: ${reason}`,
        })
      })
      expect(report.listed).toBeGreaterThan(0)
      if (
        !report.executed.length &&
        report.unsupported.length === report.listed
      )
        test.skip(true, 'Native scrollbar styling is not supported')
      expect(report.executed.length).toBeGreaterThan(0)
      expect(report.executed.length + report.unsupported.length).toBe(
        report.listed,
      )
      expect(report.passed.length + report.failed.length).toBe(
        report.executed.length,
      )
      expect(report.failed).toEqual([])
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  test(`built ${format} Chromium scrollbar minima match the native bitmap`, async ({
    page,
    browserName,
  }, testInfo) => {
    test.skip(browserName !== 'chromium' || process.platform !== 'darwin')
    await page.goto('/test/browser/umd.html')
    await page.locator('#capture').evaluate((node) => node.remove())
    await page.mouse.move(500, 300)
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.exposeFunction('readChromiumThumbNative', async (id: string) =>
      (await page.locator(`#${id}`).screenshot({ scale: 'css' })).toString(
        'base64',
      ),
    )
    const report = await page.evaluate(async (format) => {
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
        readChromiumThumbNative: (id: string) => Promise<string>
      }
      const moduleURL = '/test/browser/fixtures/chromium-scrollbar-thumb.mjs'
      const fixture = await import(/* @vite-ignore */ moduleURL)
      if (!fixture.supportsChromiumThumbFixture()) return null
      const endpoint = '/es/index.js'
      const api =
        format === 'UMD' ? browser.htmlToImage : await import(endpoint)
      const rows = await fixture.checkChromiumThumb(
        api,
        browser.readChromiumThumbNative,
      )
      try {
        fixture.verifyChromiumThumb(rows)
        return { rows, failure: null }
      } catch (error) {
        return { rows, failure: String(error) }
      }
    }, format)
    if (!report) {
      test.skip(true, 'Requires native DPR1 Chromium 156 on macOS')
      return
    }
    await testInfo.attach('chromium-scrollbar-thumb', {
      body: JSON.stringify(report, null, 2),
      contentType: 'application/json',
    })
    expect(report.rows).toHaveLength(20)
    expect(report.failure).toBeNull()
  })
})

test('the full mobile smoke page completes without a hidden failure', async ({
  page,
}, testInfo) => {
  const caseTimeout = testInfo.timeout
  testInfo.setTimeout(3 * caseTimeout)
  await page.goto('/test/browser/smoke.html')
  const results = page.locator('#results')
  // The page runs each case serially. Detect a stalled case without giving
  // the whole page the same deadline as one browser test.
  /* eslint-disable no-await-in-loop -- each serial case has its own deadline */
  for (let index = 0; index < cases.length; index += 1) {
    const name = cases[index]
    const verdict = await page.waitForFunction(
      (caseName) =>
        document
          .querySelector('#results')
          ?.textContent?.split('\n')
          .find(
            (line) =>
              line === `PASS ${caseName}` ||
              line.startsWith(`FAIL ${caseName}:`),
          ),
      name,
      { polling: 250, timeout: caseTimeout },
    )
    try {
      expect(await verdict.jsonValue(), name).toBe(`PASS ${name}`)
    } finally {
      await verdict.dispose()
    }
  }
  /* eslint-enable no-await-in-loop */
  await expect(results).toContainText('REPORT SAVED', { timeout: caseTimeout })
  const text = await results.textContent()
  expect(text).not.toContain('FAIL')
  expect(text).toContain('DPR=')
  const id = text?.match(/REPORT SAVED ([a-f0-9-]{36})/)?.[1]
  expect(id).toBeDefined()
  const report = JSON.parse(
    await readFile(`test-results/mobile-smoke-reports/${id}.json`, 'utf8'),
  )
  expect(report.id).toBe(id)
  expect(report.complete).toBe(true)
  expect(report.userAgent).toBeTruthy()
  expect(report.gitHead).toBe(
    execFileSync('git', ['rev-parse', 'HEAD']).toString().trim(),
  )
  expect(report.verdicts).toHaveLength(cases.length + 2)
  const rejected = await page.request.post(
    '/test/browser/mobile-smoke-report',
    { data: { complete: true } },
  )
  expect(rejected.status()).toBe(403)
})

test('built UMD global renders pixels in a browser', async ({ page }) => {
  await page.goto('/test/browser/umd.html')
  await page.addScriptTag({ url: '/dist/html-to-image.js' })
  const result = await page.evaluate(async () => {
    const node = document.getElementById('capture')!
    const api = (
      window as typeof window & {
        htmlToImage?: {
          toImageData: (
            node: HTMLElement,
            options: { pixelRatio: number; skipFonts: boolean },
          ) => Promise<ImageData>
        }
      }
    ).htmlToImage
    if (!api) throw new Error('UMD global missing')
    const image = await api.toImageData(node, {
      pixelRatio: 1,
      skipFonts: true,
    })
    const offset = 4 * (16 * image.width + 16)
    return {
      width: image.width,
      height: image.height,
      pixel: Array.from(image.data.slice(offset, offset + 4)),
    }
  })
  expect(result).toEqual({ width: 32, height: 32, pixel: [255, 0, 0, 255] })
})

test('built UMD validates explicit dimensions and preserves the scaled pixel buffer', async ({
  page,
}) => {
  await page.goto('/test/browser/umd.html')
  await page.addScriptTag({ url: '/dist/html-to-image.js' })
  const result = await page.evaluate(async () => {
    const api = (
      window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
    ).htmlToImage
    const node = document.createElement('div')
    node.style.cssText = 'width:16px;height:12px;background:red'
    document.body.append(node)
    const renderer = api.createRenderer({ skipFonts: true, pixelRatio: 2 })
    try {
      const canvas = await renderer.toCanvas(node, {
        width: 24,
        height: 18,
        canvasWidth: 40,
        canvasHeight: 30,
      })
      const zeros = []
      const invalid = []
      const dimensions = ['width', 'height'] as const
      for (let i = 0; i < dimensions.length; i += 1) {
        const dimension = dimensions[i]
        // eslint-disable-next-line no-await-in-loop
        const capture = await renderer.capture(node, { [dimension]: 0 })
        let rasterError = ''
        try {
          // eslint-disable-next-line no-await-in-loop
          await capture.toCanvas()
        } catch (error) {
          rasterError = (error as Error).message
        }
        // eslint-disable-next-line no-await-in-loop
        const svgURL = await capture.toSvg()
        const svg = new DOMParser().parseFromString(
          decodeURIComponent(svgURL.split(',')[1]),
          'image/svg+xml',
        )
        zeros.push({
          size: capture[dimension],
          svgSize: svg.documentElement.getAttribute(dimension),
          copySize: (svg.querySelector('foreignObject > div') as HTMLElement)
            .style[dimension],
          rasterError,
        })
        capture.dispose()
        try {
          // eslint-disable-next-line no-await-in-loop
          await renderer.capture(node, { [dimension]: NaN })
          invalid.push('accepted')
        } catch (error) {
          invalid.push((error as Error).message)
        }
      }
      return {
        css: [canvas.style.width, canvas.style.height],
        buffer: [canvas.width, canvas.height],
        pixel: Array.from(
          canvas.getContext('2d')!.getImageData(78, 58, 1, 1).data,
        ),
        zeros,
        invalid,
        source: [node.style.width, node.style.height],
      }
    } finally {
      renderer.dispose()
      node.remove()
    }
  })
  expect(result.css).toEqual(['40px', '30px'])
  expect(result.buffer).toEqual([80, 60])
  expect(result.pixel).toEqual([255, 0, 0, 255])
  expect(result.source).toEqual(['16px', '12px'])
  expect(result.zeros).toHaveLength(2)
  result.zeros.forEach((zero) => {
    expect(zero).toMatchObject({ size: 0, svgSize: '0', copySize: '0px' })
    expect(zero.rasterError).toMatch(/zero-sized/)
  })
  expect(result.invalid).toHaveLength(2)
  result.invalid.forEach((error) =>
    expect(error).toMatch(/dimensions must be finite/),
  )
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  ;[
    { kind: 'tall', width: 40, height: 20000, size: [32, 16384] },
    {
      kind: 'tall',
      shortSide: 49,
      width: 49,
      height: 25088,
      size: [32, 16384],
    },
    {
      kind: 'wide',
      shortSide: 49,
      width: 25088,
      height: 49,
      size: [16384, 32],
    },
    { kind: 'tall', shortSide: 1, width: 1, height: 20000, size: [1, 16384] },
    { kind: 'wide', shortSide: 1, width: 17000, height: 1, size: [16384, 1] },
  ].forEach(({ kind, shortSide, width, height, size }) => {
    test(`built ${format} preserves ${width} by ${height} edge pixels after automatic scaling`, async ({
      page,
    }) => {
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      const result = await page.evaluate(
        async ({ format, kind, shortSide, longSide }) => {
          const esmURL = '/es/index.js'
          const fixtureURL = '/test/browser/fixtures/auto-scale-dimensions.mjs'
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ esmURL)
              : (
                  window as typeof window & {
                    htmlToImage: typeof import('../../src')
                  }
                ).htmlToImage
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          return fixture.checkAutoScaleDimensions(
            api,
            kind,
            false,
            shortSide,
            longSide,
          )
        },
        { format, kind, shortSide, longSide: kind === 'wide' ? width : height },
      )
      expect(result).toEqual({
        size,
        imageSize: size,
        imageMatchesCanvas: true,
        cssSize: [`${width}px`, `${height}px`],
        pixels: [
          [255, 0, 0, 255],
          [0, 128, 0, 255],
          [0, 0, 255, 255],
        ],
        sourceUnchanged: true,
        svgUnchanged: true,
        svgViewport: `0 0 ${width} ${height}`,
        svgAspectRatio: null,
        diagnosticsBeforeRender: 0,
        warnings: [
          {
            code: 'canvas-auto-scaled',
            resource: 'canvas',
            message: `Canvas scaled from ${width}×${height} to ${size[0]}×${size[1]}`,
            requestedWidth: width,
            requestedHeight: height,
            actualWidth: size[0],
            actualHeight: size[1],
          },
        ],
        diagnostics: [
          {
            code: 'canvas-auto-scaled',
            resource: 'canvas',
            message: `Canvas scaled from ${width}×${height} to ${size[0]}×${size[1]}`,
            requestedWidth: width,
            requestedHeight: height,
            actualWidth: size[0],
            actualHeight: size[1],
          },
        ],
      })
    })
  })
})

test('built UMD keeps a fixed child above scrolled content', async ({
  page,
}) => {
  await page.goto('/test/browser/umd.html')
  await page.addScriptTag({ url: '/dist/html-to-image.js' })
  const result = await page.evaluate(async () => {
    const root = document.createElement('div')
    root.style.cssText = 'width:40px;height:40px;overflow:hidden'
    const panel = document.createElement('div')
    panel.style.cssText = 'width:40px;height:40px;overflow:auto'
    const fixed = document.createElement('div')
    fixed.style.cssText =
      'position:fixed;top:0;left:0;width:40px;height:8px;background:blue'
    const red = document.createElement('div')
    red.style.cssText = 'width:40px;height:40px;background:red'
    const green = document.createElement('div')
    green.style.cssText = 'width:40px;height:40px;background:green'
    panel.append(fixed, red, green)
    root.append(panel)
    document.body.append(root)
    panel.scrollTop = 40
    try {
      const api = (
        window as typeof window & {
          htmlToImage?: {
            toImageData: (
              node: HTMLElement,
              options: object,
            ) => Promise<ImageData>
          }
        }
      ).htmlToImage
      if (!api) throw new Error('UMD global missing')
      const image = await api.toImageData(root, {
        pixelRatio: 1,
        skipFonts: true,
      })
      const pixel = (y: number) =>
        Array.from(
          image.data.slice(
            4 * (y * image.width + 20),
            4 * (y * image.width + 20) + 4,
          ),
        )
      return { top: pixel(4), content: pixel(20), scrollTop: panel.scrollTop }
    } finally {
      root.remove()
    }
  })
  expect(result).toEqual({
    top: [0, 0, 255, 255],
    content: [0, 128, 0, 255],
    scrollTop: 40,
  })
})

test('built UMD preserves a same-origin iframe scroll position', async ({
  page,
}) => {
  await page.goto('/test/browser/umd.html')
  await page.addScriptTag({ url: '/dist/html-to-image.js' })
  const result = await page.evaluate(async () => {
    const root = document.createElement('div')
    root.style.cssText = 'width:40px;height:20px'
    const frame = document.createElement('iframe')
    frame.style.cssText = 'display:block;width:40px;height:20px;border:0'
    const loaded = new Promise<void>((resolve) => {
      frame.onload = () => resolve()
    })
    frame.srcdoc =
      '<style>html,body{margin:0}</style>' +
      '<div style="width:40px;height:20px;background:red"></div>' +
      '<div style="width:40px;height:20px;background:green"></div>'
    root.append(frame)
    document.body.append(root)
    try {
      await loaded
      frame.contentWindow!.scrollTo(0, 20)
      const api = (
        window as typeof window & {
          htmlToImage?: {
            toImageData: (
              node: HTMLElement,
              options: object,
            ) => Promise<ImageData>
          }
        }
      ).htmlToImage
      if (!api) throw new Error('UMD global missing')
      const options = {
        pixelRatio: 1,
        skipFonts: true,
      }
      const vertical = await api.toImageData(root, options)
      const verticalOffset = 4 * (10 * vertical.width + 20)
      const verticalPixel = Array.from(
        vertical.data.slice(verticalOffset, verticalOffset + 4),
      )
      const verticalScrollY = frame.contentWindow!.scrollY

      const reloaded = new Promise<void>((resolve) => {
        frame.onload = () => resolve()
      })
      frame.srcdoc =
        '<style>html,body{margin:0}body{width:80px;display:flex}</style>' +
        '<div style="width:40px;height:20px;flex:none;background:red"></div>' +
        '<div style="width:40px;height:20px;flex:none;background:green"></div>'
      await reloaded
      frame.contentWindow!.scrollTo(40, 0)
      const horizontal = await api.toImageData(root, options)
      const horizontalOffset = 4 * (10 * horizontal.width + 20)
      return {
        verticalPixel,
        verticalScrollY,
        horizontalPixel: Array.from(
          horizontal.data.slice(horizontalOffset, horizontalOffset + 4),
        ),
        horizontalScrollX: frame.contentWindow!.scrollX,
      }
    } finally {
      root.remove()
    }
  })
  expect(result).toEqual({
    verticalPixel: [0, 128, 0, 255],
    verticalScrollY: 20,
    horizontalPixel: [0, 128, 0, 255],
    horizontalScrollX: 40,
  })
})

test('built UMD omits HTML comments that invalidate XML', async ({ page }) => {
  await page.goto('/test/browser/umd.html')
  await page.addScriptTag({ url: '/dist/html-to-image.js' })
  const result = await page.evaluate(async () => {
    const node = document.createElement('div')
    node.style.cssText = 'width:20px;height:20px;background:red'
    const comment = document.createComment('bad -- XML comment')
    node.append(comment)
    document.body.append(node)
    try {
      const api = (
        window as typeof window & {
          htmlToImage?: {
            toSvg: (node: HTMLElement, options: object) => Promise<string>
            toImageData: (
              node: HTMLElement,
              options: object,
            ) => Promise<ImageData>
          }
        }
      ).htmlToImage
      if (!api) throw new Error('UMD global missing')
      const options = { pixelRatio: 1, skipFonts: true }
      const xml = await fetch(await api.toSvg(node, options)).then((response) =>
        response.text(),
      )
      const parsed = new DOMParser().parseFromString(xml, 'image/svg+xml')
      const image = await api.toImageData(node, options)
      return {
        parserError: Boolean(parsed.querySelector('parsererror')),
        hasComments: xml.includes('<!--'),
        pixel: Array.from(image.data.slice(0, 4)),
        sourceComment: comment.data,
      }
    } finally {
      node.remove()
    }
  })
  expect(result).toEqual({
    parserError: false,
    hasComments: false,
    pixel: [255, 0, 0, 255],
    sourceComment: 'bad -- XML comment',
  })
})

test('built UMD keeps inherited CSS variables without repeating them per child', async ({
  page,
}) => {
  await page.goto('/test/browser/umd.html')
  await page.addScriptTag({ url: '/dist/html-to-image.js' })
  const result = await page.evaluate(async () => {
    const root = document.createElement('div')
    root.style.cssText = 'width:20px;height:20px;--fill:rgb(0,128,0)'
    const child = document.createElement('div')
    child.style.cssText = 'width:20px;height:20px;background:var(--fill)'
    root.append(child)
    document.body.append(root)
    try {
      const api = (
        window as typeof window & {
          htmlToImage?: {
            toSvg: (node: HTMLElement, options: object) => Promise<string>
            toImageData: (
              node: HTMLElement,
              options: object,
            ) => Promise<ImageData>
          }
        }
      ).htmlToImage
      if (!api) throw new Error('UMD global missing')
      const options = { skipFonts: true, pixelRatio: 1 }
      const xml = await fetch(await api.toSvg(root, options)).then((response) =>
        response.text(),
      )
      const image = await api.toImageData(root, options)
      return {
        variableCopies: (xml.match(/--fill:/g) || []).length,
        pixel: Array.from(image.data.slice(0, 4)),
      }
    } finally {
      root.remove()
    }
  })
  expect(result).toEqual({ variableCopies: 1, pixel: [0, 128, 0, 255] })
})

test('built UMD preserves canvas pixels inside the exported image', async ({
  page,
}) => {
  await page.goto('/test/browser/umd.html')
  await page.addScriptTag({ url: '/dist/html-to-image.js' })
  const pixels = await page.evaluate(async () => {
    const source = document.createElement('canvas')
    source.width = 16
    source.height = 8
    source.style.cssText = 'display:block;width:32px;height:16px'
    const context = source.getContext('2d')!
    context.fillStyle = 'red'
    context.fillRect(0, 0, 8, 8)
    context.fillStyle = 'blue'
    context.fillRect(8, 0, 8, 8)
    document.body.append(source)
    const api = (
      window as typeof window & {
        htmlToImage?: {
          toImageData: (
            node: HTMLElement,
            options: { pixelRatio: number; skipFonts: boolean },
          ) => Promise<ImageData>
        }
      }
    ).htmlToImage
    if (!api) throw new Error('UMD global missing')
    const image = await api.toImageData(source, {
      pixelRatio: 1,
      skipFonts: true,
    })
    const pixel = (x: number) =>
      Array.from(
        image.data.slice(
          4 * (8 * image.width + x),
          4 * (8 * image.width + x) + 4,
        ),
      )
    return {
      size: [image.width, image.height],
      red: pixel(8),
      blue: pixel(24),
    }
  })
  expect(pixels).toEqual({
    size: [32, 16],
    red: [255, 0, 0, 255],
    blue: [0, 0, 255, 255],
  })
})

test('built UMD preserves video letterboxing instead of stretching the frame', async ({
  page,
}) => {
  await page.route('**/video-fixture.webm', async (route) => {
    await route.fulfill({
      body: await readFile('test/resources/video/flower.webm'),
      contentType: 'video/webm',
    })
  })
  await page.route('**/video-fixture.mp4', async (route) => {
    await route.fulfill({
      body: await readFile('test/resources/video/flower.mp4'),
      contentType: 'video/mp4',
    })
  })
  await page.goto('/test/browser/umd.html')
  await page.addScriptTag({ url: '/dist/html-to-image.js' })
  const result = await page.evaluate(async () => {
    const api = (
      window as typeof window & {
        htmlToImage?: {
          toImageData: (
            node: HTMLElement,
            options: object,
          ) => Promise<ImageData>
        }
      }
    ).htmlToImage
    if (!api) throw new Error('UMD global missing')
    const root = document.createElement('div')
    root.style.cssText = 'width:240px;height:160px'
    const video = document.createElement('video')
    video.style.cssText =
      'display:block;width:240px;height:160px;object-fit:contain;background:rgb(255,0,255)'
    video.preload = 'auto'
    video.muted = true
    video.innerHTML =
      '<source src="/test/browser/video-fixture.webm" type="video/webm">' +
      '<source src="/test/browser/video-fixture.mp4" type="video/mp4">'
    root.append(video)
    document.body.append(root)
    try {
      const loaded = new Promise<void>((resolve, reject) => {
        video.addEventListener('loadeddata', () => resolve(), { once: true })
        video.addEventListener(
          'error',
          () => reject(new Error('Video fixture failed to load')),
          { once: true },
        )
      })
      video.load()
      await loaded
      const image = await api.toImageData(root, {
        pixelRatio: 1,
        skipFonts: true,
      })
      const pixel = (y: number) =>
        Array.from(
          image.data.slice(
            (y * image.width + 120) * 4,
            (y * image.width + 121) * 4,
          ),
        )
      return {
        intrinsic: [video.videoWidth, video.videoHeight],
        top: pixel(2),
        center: pixel(80),
      }
    } finally {
      video.pause()
      root.remove()
    }
  })
  expect(result.intrinsic).toEqual([960, 540])
  expect(result.top).toEqual([255, 0, 255, 255])
  expect(result.center).not.toEqual(result.top)
})

test('built UMD awaits image recovery and propagates rejected callbacks', async ({
  page,
}) => {
  await page.goto('/test/browser/umd.html')
  await page.addScriptTag({ url: '/dist/html-to-image.js' })
  const result = await page.evaluate(async () => {
    const api = (
      window as typeof window & { htmlToImage: typeof import('../../src') }
    ).htmlToImage
    const root = document.createElement('div')
    root.style.cssText = 'width:20px;height:20px'
    root.innerHTML =
      '<img src="data:image/png;base64,broken" width="20" height="20">'
    document.body.append(root)
    const source = root.firstChild
    let enter!: () => void
    let release!: () => void
    const started = new Promise<void>((resolve) => {
      enter = resolve
    })
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const renderer = api.createRenderer({ skipFonts: true, pixelRatio: 1 })
    const pending = renderer.capture(root, {
      onImageErrorHandler: async function () {
        enter()
        await gate
        const replacement = document.createElement('div')
        replacement.style.cssText = 'width:20px;height:20px;background:green'
        ;(this as unknown as HTMLImageElement).replaceWith(replacement)
      },
    })
    try {
      await started
      const state = await Promise.race([
        pending.then(() => 'finished'),
        new Promise((resolve) => {
          setTimeout(() => resolve('waiting'), 50)
        }),
      ])
      release()
      const capture = await pending
      const image = await capture.toImageData()
      const offset = 4 * (10 * image.width + 10)
      const failure = new Error('recovery failed')
      const rejected = Promise.reject(failure)
      rejected.catch(() => {})
      let originalError = false
      try {
        await renderer.capture(root, { onImageErrorHandler: () => rejected })
      } catch (error) {
        originalError = error === failure
      }
      return {
        state,
        color: Array.from(image.data.slice(offset, offset + 4)),
        originalError,
        sourceUnchanged: root.firstChild === source,
      }
    } finally {
      release()
      await pending.catch(() => {})
      renderer.dispose()
      root.remove()
    }
  })
  expect(result).toEqual({
    state: 'waiting',
    color: [0, 128, 0, 255],
    originalError: true,
    sourceUnchanged: true,
  })
})

test('built UMD preserves fractional font size and text line metrics', async ({
  page,
}) => {
  await page.goto('/test/browser/umd.html')
  await page.addScriptTag({ url: '/dist/html-to-image.js' })
  const result = await page.evaluate(async () => {
    const api = (
      window as typeof window & { htmlToImage: typeof import('../../src') }
    ).htmlToImage
    // Browser-native import exercises the checked-in fixture with the actual UMD API.
    const fixtureURL = '/test/browser/fixtures/font-metrics.mjs'
    const { checkFontMetrics } = await import(/* @vite-ignore */ fixtureURL)
    return checkFontMetrics(api)
  })
  expect(result.fontSize).toBe('20.75px')
  expect(result.sourceLines).toBe(2)
  expect(result.sourceUnchanged).toBe(true)
  expect(result.colors).toHaveLength(6)
  result.colors.forEach((color: number[]) =>
    expect(color).toEqual([255, 0, 0, 255]),
  )
})

;([
  ['ESM', 'div'],
  ['UMD', 'div'],
  ['ESM', 'form'],
  ['UMD', 'form'],
] as const).forEach((scenario) => {
  const [format, tag] = scenario
  const suffix = tag === 'form' ? ' on a form with a named field' : ''
  test(`built ${format} waits for the source document font layout before capture${suffix}`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const font = await readFile('test/browser/fixtures/font-metrics.ttf')
    let release!: () => void
    const pendingFont = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route('**/capture-font-ready.ttf', async (route) => {
      await pendingFont
      await route.fulfill({ body: font, contentType: 'font/ttf' })
    })
    await page.exposeFunction('releaseFontRequest', release)
    try {
      const result = await page.evaluate(async ([build, element]) => {
        const browser = window as typeof window & {
          htmlToImage: typeof import('../../src')
          releaseFontRequest: () => Promise<void>
        }
        const endpoint = '/es/index.js'
        const api =
          build === 'ESM'
            ? ((await import(
                /* @vite-ignore */ endpoint
              )) as typeof import('../../src'))
            : browser.htmlToImage
        const frame = document.createElement('iframe')
        const loaded = new Promise<void>((resolve) => {
          frame.addEventListener('load', () => resolve(), { once: true })
        })
        document.body.append(frame)
        await loaded
        const owner = frame.contentDocument!
        await owner.fonts.ready
        const stylesheet = owner.createElement('style')
        stylesheet.textContent =
          '@font-face{font-family:CaptureReady;src:url(/capture-font-ready.ttf);font-display:swap}'
        owner.head.append(stylesheet)
        const node = owner.createElement(element)
        node.style.cssText =
          'display:inline-block;font:20px/20px CaptureReady,monospace;color:red;background:white'
        node.textContent = 'AAAA'
        if (element === 'form') {
          node.style.margin = '0'
          const input = owner.createElement('input')
          input.type = 'hidden'
          input.name = 'getBoundingClientRect'
          node.append(input)
        }
        owner.body.append(node)

        const renderer = api.createRenderer({
          waitForFonts: true,
          skipFonts: true,
          pixelRatio: 1,
        })
        const controller = new AbortController()
        const reason = Object.freeze({ reason: 'cancel pending font layout' })
        let stoppedClones = 0
        const onStoppedClone = () => {
          stoppedClones += 1
        }
        let readyStatus = ''
        try {
          const ready = renderer.toImageData(node, {
            skipFonts: false,
            onClone() {
              readyStatus = owner.fonts.status
            },
          })
          const cancelled = renderer
            .capture(node, {
              signal: controller.signal,
              onClone: onStoppedClone,
            })
            .then(
              (capture) => capture.dispose(),
              (error: unknown) => error === reason,
            )
          const timedOut = renderer
            .capture(node, { timeout: 25, onClone: onStoppedClone })
            .then(
              (capture) => capture.dispose(),
              (error: DOMException) => error.name,
            )
          await Promise.resolve()
          controller.abort(reason)
          const immediate = await renderer.capture(node, {
            waitForFonts: false,
          })
          const defaultWidth = immediate.width
          immediate.dispose()
          const sourceStatusWhilePending = owner.fonts.status
          const cancelledWithReason = await cancelled
          const timeoutName = await timedOut
          await browser.releaseFontRequest()
          const image = await ready
          const glyphStart = (8 * image.width + 4) * 4
          return {
            defaultWidth,
            sourceStatusWhilePending,
            readyStatus,
            sourceWidth: Element.prototype.getBoundingClientRect.call(node).width,
            output: [image.width, image.height],
            glyph: Array.from(image.data.slice(glyphStart, glyphStart + 4)),
            cancelledWithReason,
            timeoutName,
            stoppedClones,
          }
        } finally {
          renderer.dispose()
          frame.remove()
        }
      }, scenario)
      expect(result.defaultWidth).toBeLessThan(80)
      expect(result).toMatchObject({
        sourceStatusWhilePending: 'loading',
        readyStatus: 'loaded',
        sourceWidth: 80,
        output: [80, 20],
        glyph: [255, 0, 0, 255],
        cancelledWithReason: true,
        timeoutName: 'TimeoutError',
        stoppedClones: 0,
      })
    } finally {
      release()
    }
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  test(`built ${format} keeps disabled font sheets out of automatic discovery`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (format) => {
      const endpoint = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/disabled-font-sheet.mjs'
      const api =
        format === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      return fixture.checkDisabledFontSheet(api)
    }, format)
    expect(result).toBe(true)
  })

  ;[
    'entry.css',
    'redirect.css',
    'conditional.css',
    'le.css',
    'be.css',
    'legacy.css',
    'declared.css',
    'declared-import.css',
  ].forEach((entry) => {
    test(`built ${format}: remote font CSS keeps import conditions, order and response URLs: ${entry}`, async ({
      page,
    }) => {
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      const result = await page.evaluate(
        async ({ format, entry }) => {
          const endpoint = '/es/index.js'
          const fixtureURL = '/test/browser/fixtures/font-remote-stylesheet.mjs'
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : (
                  window as typeof window & {
                    htmlToImage: typeof import('../../src')
                  }
                ).htmlToImage
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          return fixture.checkRemoteFontStylesheet(api, entry)
        },
        { format, entry },
      )
      expect(result).toEqual({
        fonts: entry === 'conditional.css' ? 2 : 1,
        warnings: 0,
        fontEmbedded: true,
        sourceUnchanged: true,
      })
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  test(`built ${format} embeds a single Blob candidate added by onClone`, async ({ page }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/added-images.mjs'
      const { checkAddedImage } = await import(/* @vite-ignore */ fixture)
      return [await checkAddedImage(api, false), await checkAddedImage(api, true)]
    }, format)
    expect(results).toEqual([true, true])
  })

  test(`built ${format} freezes local responsive images in table cells`, async ({ page }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/cell-images.mjs'
      const { checkCellImage } = await import(/* @vite-ignore */ fixture)
      return [
        await checkCellImage(api, 'fallback'),
        await checkCellImage(api, 'revoked'),
        await checkCellImage(api, 'width'),
      ]
    }, format)
    expect(results).toEqual([true, true, true])
  })

  test(`built ${format} preserves the selected responsive image`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixtureURL = '/test/browser/fixtures/responsive-images.mjs'
      const { checkResponsiveImage, responsiveImageModes } = await import(
        /* @vite-ignore */ fixtureURL
      )
      return Promise.all(
        responsiveImageModes.map((mode: string) =>
          checkResponsiveImage(api, mode),
        ),
      )
    }, format)
    expect(results).toHaveLength(62)
    expect(results.every(Boolean)).toBe(true)
  })

  test(`built ${format} keeps inherited paint in local SVG groups`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/svg-group-paint.mjs'
      const { checkSVGGroupPaint } = await import(/* @vite-ignore */ fixture)
      return checkSVGGroupPaint(api)
    }, format)
    expect(result).toBe(true)
  })

  test(`built ${format} preserves embedded SVG image views`, async ({ page }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/image-views.mjs'
      const { checkImageViews } = await import(/* @vite-ignore */ fixture)
      return [await checkImageViews(api, false), await checkImageViews(api, true)]
    }, format)
    expect(results).toEqual([true, true])
  })

  test(`built ${format} captures a form with a field named querySelector`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/form-selector.mjs'
      const { checkFormSelector } = await import(/* @vite-ignore */ fixture)
      return checkFormSelector(api)
    }, format)
    expect(results).toBe(true)
  })

  test(`built ${format} freezes an animation in a form with a querySelectorAll field`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/form-animation.mjs'
      const { checkFormAnimation } = await import(/* @vite-ignore */ fixture)
      return [
        await checkFormAnimation(api, 'field'),
        await checkFormAnimation(api, 'clone'),
        await checkFormAnimation(api, 'svg'),
      ]
    }, format)
    expect(results).toEqual([true, true, true])
  })

  test(`built ${format} captures forms with a field named matches`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/form-matches.mjs'
      const { checkFormMatches } = await import(/* @vite-ignore */ fixture)
      return [
        await checkFormMatches(api, 'field'),
        await checkFormMatches(api, 'drop'),
        await checkFormMatches(api, 'keep'),
      ]
    }, format)
    expect(results).toEqual([true, true, true])
  })

  test(`built ${format} excludes forms with a field named nodeType`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/form-matches.mjs'
      const { checkFormExclusion } = await import(/* @vite-ignore */ fixture)
      return checkFormExclusion(api, 'field')
    }, format)
    expect(results).toEqual({ included: false, requests: 0, visits: 0 })
  })

  test(`built ${format} preserves scrolling with named form selectors`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/form-scroll.mjs'
      const { checkFormScroll } = await import(/* @vite-ignore */ fixture)
      return [
        await checkFormScroll(api, 'frame'),
        await checkFormScroll(api, 'snap'),
        await checkFormScroll(api, 'owner'),
      ]
    }, format)
    expect(results).toEqual([true, true, true])
  })

  test(`built ${format} captures forms with a field named style`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/form-style.mjs'
      const { checkFormStyle } = await import(/* @vite-ignore */ fixture)
      return [
        await checkFormStyle(api, 'frame'),
        await checkFormStyle(api, 'name'),
        await checkFormStyle(api, 'clone'),
      ]
    }, format)
    expect(results).toEqual([true, true, true])
  })

  test(`built ${format} preserves paired form pseudos with a field named className`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })

    // Hiding the caret can leave an empty style attribute on the fields.
    await page.exposeFunction('formShot', async () =>
      (
        await page
          .locator('#form-pair')
          .screenshot({ scale: 'css', caret: 'initial' })
      ).toString('base64'),
    )
    const results = await page.evaluate(async (build) => {
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
        formShot: () => Promise<string>
      }
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : browser.htmlToImage
      const fixture = '/test/browser/fixtures/form-tree.mjs'
      const { checkFormPseudos } = await import(/* @vite-ignore */ fixture)
      return [
        await checkFormPseudos(api, 'name', browser.formShot),
        await checkFormPseudos(api, 'foreign', browser.formShot),
        await checkFormPseudos(api, 'media', browser.formShot),
      ]
    }, format)
    expect(results).toEqual([true, true, true])
  })

  test(`built ${format} preserves form content behind named fields`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/form-tree.mjs'
      const { checkFormTree, checkFormFont } = await import(/* @vite-ignore */ fixture)
      return [
        await checkFormTree(api, 'frame'),
        await checkFormTree(api, 'tagName'),
        await checkFormTree(api, 'duplicate'),
        await checkFormFont(api),
      ]
    }, format)
    expect(results).toEqual([true, true, true, true])
  })

  test(`built ${format} keeps disabled style rules inert`, async ({ page }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/disabled-style.mjs'
      const { checkDisabledStyle } = await import(/* @vite-ignore */ fixture)
      return [await checkDisabledStyle(api, false), await checkDisabledStyle(api, true)]
    }, format)
    expect(results).toEqual([true, true])
  })

  test(`built ${format} handles empty and inline video posters`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = '/test/browser/fixtures/poster-urls.mjs'
      const { checkPosterURLs } = await import(/* @vite-ignore */ fixture)
      const empty = '/test/browser/fixtures/empty-video.mjs'
      const { checkEmptyPoster } = await import(/* @vite-ignore */ empty)
      return [
        await checkEmptyPoster(api, 'empty'),
        await checkPosterURLs(api, false),
        await checkPosterURLs(api, true),
        await checkPosterURLs(api, false, '#'),
        await checkPosterURLs(api, true, '#'),
      ]
    }, format)
    expect(results).toEqual([
      { requests: [], selected: false },
      true,
      true,
      true,
      true,
    ])
  })

  test(`built ${format} preserves existing image query bytes with cacheBust`, async ({
    page,
  }) => {
    const query = 'q=a%20b~&flag&v=x&v=y'
    const requests: string[] = []
    await page.route('**/query.svg?*', async (route) => {
      const search = new URL(route.request().url()).search
      requests.push(search)
      await route.fulfill({
        status: search.split('&_htmlToImage=')[0] === '?' + query ? 200 : 403,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="lime"/></svg>',
      })
    })
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const pixel = await page.evaluate(
      async ({ format, query }) => {
        const esmURL = '/es/index.js'
        const api: typeof import('../../src') =
          format === 'ESM'
            ? await import(/* @vite-ignore */ esmURL)
            : (
                window as typeof window & {
                  htmlToImage: typeof import('../../src')
                }
              ).htmlToImage
        const root = document.querySelector<HTMLElement>('#capture')!
        const image = new Image()
        root.appendChild(image)
        image.src = '/query.svg?' + query
        await image.decode()
        const out = new Image()
        out.src = await api.toJpeg(root, {
          cacheBust: true,
          pixelRatio: 1.4,
          skipFonts: true,
        })
        await out.decode()
        const ctx = document.createElement('canvas').getContext('2d')!
        ctx.drawImage(out, 0, 0)
        return Array.from(ctx.getImageData(20, 20, 1, 1).data)
      },
      { format, query },
    )
    expect(
      requests.some(
        (search) =>
          search.startsWith('?' + query + '&_htmlToImage=') &&
          /&_htmlToImage=\d+$/.test(search),
      ),
    ).toBe(true)
    expect(pixel[1]).toBeGreaterThan(245)
    expect(pixel[0] + pixel[2]).toBeLessThan(10)
  })

  ;([1, 2] as const).forEach((dpr) => {
    test.describe(`WebKit background at device ratio ${dpr}`, () => {
      test.use({ deviceScaleFactor: dpr })
      test(`built ${format} preserves cold opaque bitmap backgrounds`, async ({
        page,
        browserName,
      }) => {
        test.skip(
          browserName !== 'webkit',
          'The private raster proof targets desktop WebKit',
        )
        await page.goto('/test/browser/umd.html')
        if (format === 'UMD')
          await page.addScriptTag({ url: '/dist/html-to-image.js' })
        await page.exposeFunction(
          'readBitmapBackgroundNative',
          async (id: string) =>
            (
              await page.locator('#' + id).screenshot({ scale: 'css' })
            ).toString('base64'),
        )
        const tiles =
          dpr === 2
            ? [
                { width: 264, height: 423, rotated: true, color: 'black' },
                { width: 264, height: 422, rotated: true, color: 'black' },
                { width: 264, height: 423, rotated: false, color: '#36b1ad' },
                { width: 264, height: 424, rotated: true, color: '#36b1ad' },
                { width: 216, height: 347, rotated: true, color: '#36b1ad' },
              ]
            : []
        const fixtures = { format, tiles }
        const results = await page.evaluate(async (input) => {
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readBitmapBackgroundNative: (id: string) => Promise<string>
          }
          const endpoint = '/es/index.js'
          const api: typeof import('../../src') =
            input.format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : browser.htmlToImage
          Object.defineProperty(navigator, 'userAgent', {
            configurable: true,
            value:
              'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/27.2 Safari/605.1.15',
          })
          Object.defineProperty(navigator, 'platform', {
            configurable: true,
            value: 'MacIntel',
          })
          Object.defineProperty(navigator, 'vendor', {
            configurable: true,
            value: 'Apple Computer, Inc.',
          })
          const cases = [
            ['image/jpeg', 640, 201],
            ['image/jpeg', 2048, 1536],
            ...(window.devicePixelRatio === 2
              ? [
                  ['image/jpeg', 2048, 1536] as const,
                  ['image/jpeg', 640, 201] as const,
                  ['image/jpeg', 640, 201] as const,
                  ['image/jpeg', 2048, 1536] as const,
                  ['image/jpeg', 700, 490] as const,
                ]
              : []),
            ['image/png', 1930, 610],
            ...(window.devicePixelRatio === 2
              ? [['image/jpeg', 640, 400] as const]
              : []),
            ...input.tiles.map(
              (tile) => ['image/jpeg', 640, 400, tile] as const,
            ),
          ] as const
          // A live screenshot must not race fixture insertion/removal in the same page.
          const results: Array<{
            type: string
            mismatch: number
            route: string[]
            nativeHasColor: boolean
            width: number
            height: number
            frozen: boolean
            sourceUnchanged: boolean
          }> = []
          await cases.reduce(async (previous, entry, index) => {
            await previous
            const [type, width, height, tile] = entry
            const bitmap = document.createElement('canvas')
            bitmap.width = width
            bitmap.height = height
            const context = bitmap.getContext('2d')!
            const gradient = context.createLinearGradient(0, 0, width, height)
            gradient.addColorStop(0, '#c83214')
            gradient.addColorStop(1, '#1092d2')
            // macOS dithers large gradients. Keep the PNG's off-crop area
            // solid so its serialized URL fits the private bitmap size limit.
            if (type === 'image/png') {
              context.fillStyle = '#c83214'
              context.fillRect(0, 0, width, height)
            }
            context.fillStyle = gradient
            if (type === 'image/png') context.fillRect(0, 0, 96, 64)
            else context.fillRect(0, 0, width, height)
            context.fillStyle = '#19e060'
            for (let y = 0; y < 64; y += 7)
              for (let x = 0; x < 96; x += 7)
                if ((x + y) % 2) context.fillRect(x, y, 3, 3)
            // A distinct off-crop marker keeps the flex case cold.
            const flex = window.devicePixelRatio === 2 && index === 2
            const clipped = window.devicePixelRatio === 2 && index === 3
            const layered = window.devicePixelRatio === 2 && index === 4
            const wideJPEG = width === 640 && height === 400
            const tileWidth = tile?.width ?? 264
            const unrotated = tile?.rotated === false
            const edge = tile?.rotated
            const tail = edge && (tile.height === 424 || tile.height === 347)
            const edgeHeight = tile ? tile.height - (tail ? 1 : 0) : 0
            const rotated =
              (window.devicePixelRatio === 2 && index === 6) ||
              (wideJPEG && !unrotated)
            const scaled =
              (window.devicePixelRatio === 2 && index === 5) ||
              rotated ||
              unrotated
            if (scaled) {
              context.fillStyle = '#c83214'
              context.fillRect(0, 0, 16, 16)
              context.fillRect(330, 30, 37, 43)
              context.fillStyle = '#2147cf'
              context.fillRect(124, 154, 19, 21)
            }
            if (flex) context.fillRect(width - 48, height - 48, 32, 32)
            if (clipped || layered)
              context.fillRect(width - index * 48, height - 48, 32, 32)
            if (clipped || layered) {
              context.fillStyle = '#c83214'
              context.fillRect(12, 12, 20, 20)
            }
            if (rotated) {
              // High-contrast rows detect errors in the visible source rectangle.
              context.fillStyle = '#2147cf'
              for (let y = 0; y < 320; y += 7)
                context.fillRect(0, height - y - 3, 224, 3)
              // Skia and Core Graphics can crop different ends of the JPEG.
              // The stripes appear at the top with EXIF 6 and bottom with EXIF 8.
              context.fillRect(wideJPEG ? 26 : 56, 0, 32, height)
              context.fillStyle = '#c83214'
              context.fillRect(0, 0, 24, height)
              // Keep adjacent viewport heights cold with different JPEG bytes.
              if (tile?.height === 422) context.fillRect(215, 32, 16, 18)
              if (tail)
                context.fillRect(tileWidth === 216 ? 264 : 240, 32, 16, 18)
            }
            let url = bitmap.toDataURL(type)
            if (rotated) {
              const jpeg = atob(url.split(',')[1])
              const app1 = atob(
                edge
                  ? '/+EAIkV4aWYAAElJKgAIAAAAAQASAQMAAQAAAAgAAAAAAAAA'
                  : '/+EAIkV4aWYAAElJKgAIAAAAAQASAQMAAQAAAAYAAAAAAAAA',
              )
              url =
                'data:image/jpeg;base64,' +
                btoa(jpeg.slice(0, 2) + app1 + jpeg.slice(2))
            }
            const root = document.createElement('div')
            root.id = 'bitmap-native-' + index
            const size = tile
              ? 'width:' + tile.width + 'px;height:' + tile.height + 'px'
              : 'width:96px;height:64px'
            root.style.cssText = size + ';background:black'
            const child = document.createElement('div')
            child.style.cssText = size
            if (tile) child.style.backgroundColor = tile.color
            child.style.backgroundImage = `url("${url}")`
            if (scaled) {
              // Orientations 6 and 8 turn the 640×400 JPEG into a 400×640 image.
              // At DPR 2, 264px snaps up to 422.5px tall and 216px down to 345.5px.
              child.style.backgroundSize = wideJPEG
                ? tileWidth + 'px auto'
                : rotated
                  ? '140px auto'
                  : '320px auto'
              child.style.backgroundRepeat = 'no-repeat'
            }
            if (clipped) {
              child.style.width = '86px'
              child.style.backgroundRepeat = 'no-repeat'
              child.style.backgroundPosition = '3px 4px'
              child.style.clipPath = 'inset(2px 3px 4px 1px)'
            }
            if (layered) {
              child.style.backgroundImage = `linear-gradient(blue,blue),url("${url}")`
              child.style.backgroundRepeat = 'no-repeat, no-repeat'
              child.style.backgroundSize = '4px 16px, auto'
            }
            root.append(child)
            if (flex) {
              root.style.flex = 'none'
              document.body.style.display = 'flex'
            }
            document.body.append(root)
            const original = root.outerHTML
            const renderer = api.createRenderer({
              skipFonts: true,
              pixelRatio: 1,
            })
            const capture = await renderer.capture(root)
            try {
              const svg = await capture.toSvg()
              const proto = HTMLImageElement.prototype
              const src = Object.getOwnPropertyDescriptor(proto, 'src')!
              const route: string[] = []
              Object.defineProperty(proto, 'src', {
                ...src,
                set(this: HTMLImageElement, value: string) {
                  if (value === url) route.push('direct')
                  if (value.startsWith('data:image/svg+xml')) {
                    const xml = decodeURIComponent(
                      value.slice(value.indexOf(',') + 1),
                    )
                    route.push(xml.includes('decoding="sync"') ? 'sync' : 'svg')
                  }
                  src.set!.call(this, value)
                },
              })
              let actual: ImageData
              try {
                actual = await capture.toImageData()
                if (layered) {
                  // A shared size and an explicit second-layer auto can
                  // serialize identically. Only the explicit one is eligible.
                  const shared = root.cloneNode(true) as HTMLDivElement
                  shared.removeAttribute('id')
                  document.body.append(shared)
                  try {
                    const layer = shared.firstElementChild as HTMLElement
                    layer.style.backgroundSize = '4px 16px'
                    const start = route.length
                    await renderer.toCanvas(shared)
                    const fallback = route.splice(start)
                    if (fallback.join(',') !== 'svg,svg')
                      throw new Error(
                        'Unexpected shared size route: ' + fallback,
                      )
                  } finally {
                    shared.remove()
                  }
                }
              } finally {
                Object.defineProperty(proto, 'src', src)
              }
              // Take the reference after the cold export so it cannot prime the JPEG.
              const native = new Image()
              native.src =
                'data:image/png;base64,' +
                (await browser.readBitmapBackgroundNative(root.id))
              await native.decode()
              const reference = document.createElement('canvas')
              reference.width = native.naturalWidth
              reference.height = native.naturalHeight
              const referenceContext = reference.getContext('2d')!
              referenceContext.drawImage(native, 0, 0)
              if (
                reference.width !== actual.width ||
                reference.height !== actual.height
              )
                throw new Error('Unexpected native bitmap dimensions')
              const expected = referenceContext.getImageData(
                0,
                0,
                reference.width,
                reference.height,
              ).data
              if (unrotated || tail) {
                const color = [0x36, 0xb1, 0xad, 255]
                const stride = tileWidth * 4
                const firstEmpty = tail ? edgeHeight : 165
                if (
                  (unrotated &&
                    expected[(68 * tileWidth + 55) * 4 + 2] <= 175) ||
                  !expected
                    .subarray(firstEmpty * stride)
                    .every((channel, i) => channel === color[i % 4])
                )
                  throw new Error('Missing native bitmap marker or backdrop')
                // Every channel on the half row must mix the solid red stripe
                // above it with the child's color below it. Alpha stays opaque.
                if (tail) {
                  const half = expected.subarray(
                    (firstEmpty - 1) * stride,
                    firstEmpty * stride,
                  )
                  const mixed = half.every((value, i) => {
                    if (i % 4 === 3) return value === 255
                    const stripe = expected[(firstEmpty - 2) * stride + i]
                    const bg = color[i % 4]
                    return (
                      Math.min(stripe, bg) < value &&
                      value < Math.max(stripe, bg)
                    )
                  })
                  if (!mixed) throw new Error('Missing native half-row blend')
                }
              }
              const mismatch = actual.data.findIndex(
                (channel, offset) => channel !== expected[offset],
              )
              results.push({
                type,
                route,
                mismatch,
                ...(scaled && mismatch !== -1
                  ? {
                      actual: actual.data[mismatch],
                      expected: expected[mismatch],
                      differences: actual.data.reduce(
                        (count, value, i) =>
                          count + Number(value !== expected[i]),
                        0,
                      ),
                    }
                  : {}),
                nativeHasColor: edge
                  ? expected[(edgeHeight - 10) * tileWidth * 4] > 175 &&
                    expected[(edgeHeight - 20) * tileWidth * 4 + 2] > 175
                  : expected[clipped || layered ? (20 * 96 + 20) * 4 : 0] >
                      175 &&
                    (!rotated || expected[20 * 96 * 4 + 2] > 175),
                width: actual.width,
                height: actual.height,
                frozen: svg === (await capture.toSvg()),
                sourceUnchanged: root.outerHTML === original,
              })
            } finally {
              capture.dispose()
              renderer.dispose()
              root.remove()
              if (flex) document.body.style.removeProperty('display')
            }
          }, Promise.resolve())
          return results
        }, fixtures)
        expect(results).toEqual(
          [
            'image/jpeg',
            'image/jpeg',
            ...(dpr === 2
              ? [
                  'image/jpeg',
                  'image/jpeg',
                  'image/jpeg',
                  'image/jpeg',
                  'image/jpeg',
                ]
              : []),
            'image/png',
            ...(dpr === 2 ? ['image/jpeg'] : []),
            ...tiles,
          ].map((item, index) => ({
            type: typeof item === 'string' ? item : 'image/jpeg',
            route:
              dpr === 1 || [5, 6, 8].includes(index) || typeof item !== 'string'
                ? ['direct']
                : item === 'image/jpeg'
                  ? ['sync', 'svg']
                  : ['sync', 'svg', 'svg'],
            mismatch: -1,
            nativeHasColor: true,
            width: typeof item === 'string' ? 96 : item.width,
            height: typeof item === 'string' ? 64 : item.height,
            frozen: true,
            sourceUnchanged: true,
          })),
        )
      })
    })
  })

  test(`built ${format} preserves intrinsic size and art direction`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.exposeFunction('readArtDirectionNative', async (id: string) =>
      (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
        'base64',
      ),
    )
    const results = await page.evaluate(async (build) => {
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
        readArtDirectionNative: (id: string) => Promise<string>
      }
      const endpoint = '/es/index.js'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : browser.htmlToImage
      const fixtureURL = '/test/browser/fixtures/art-directed-images.mjs'
      const { checkArtDirectedImage, artDirectedImageModes, checkImageModes } =
        await import(/* @vite-ignore */ fixtureURL)
      return checkImageModes(
        api,
        artDirectedImageModes,
        checkArtDirectedImage,
        browser.readArtDirectionNative,
      )
    }, format)
    expect(results.serial).toHaveLength(36)
    expect(results.parallel).toHaveLength(36)
    expect(
      [...results.serial, ...results.parallel].every(
        ({ result }) => result === true,
      ),
    ).toBe(true)
  })

  const checkIntrinsicSelection = async (page: Page, dpr: 1 | 2) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.exposeFunction('readIntrinsicSrcsetNative', async (id: string) =>
      (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
        'base64',
      ),
    )
    const results = await page.evaluate(
      async ({ build, dpr }) => {
        const browser = window as typeof window & {
          htmlToImage: typeof import('../../src')
          readIntrinsicSrcsetNative: (id: string) => Promise<string>
        }
        const endpoint = '/es/index.js'
        const api =
          build === 'ESM'
            ? await import(/* @vite-ignore */ endpoint)
            : browser.htmlToImage
        const fixtureURL = '/test/browser/fixtures/art-directed-images.mjs'
        const { checkIntrinsicSrcset, intrinsicSrcsetModes, checkImageModes } =
          await import(/* @vite-ignore */ fixtureURL)
        const modes = dpr === 2 ? ['same-url-density'] : intrinsicSrcsetModes
        return checkImageModes(
          api,
          modes,
          checkIntrinsicSrcset,
          browser.readIntrinsicSrcsetNative,
        )
      },
      { build: format, dpr },
    )
    expect(results.serial).toHaveLength(dpr === 2 ? 1 : 9)
    expect(results.parallel).toHaveLength(dpr === 2 ? 1 : 9)
    ;[...results.serial, ...results.parallel].forEach(
      ({
        mode,
        result,
      }: {
        mode: string
        result: { nativeDifferences: number; naturalSize: number[] }
      }) => {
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
        if (dpr === 2) expect(result.naturalSize).toEqual([20, 24])
      },
    )
  }

  ;([1, 2] as const).forEach((dpr) => {
    test.describe(`Intrinsic image sizing at DPR${dpr}`, () => {
      test.use({ deviceScaleFactor: dpr })
      test(`built ${format} preserves intrinsic IMG size and selection`, ({
        page,
      }) => checkIntrinsicSelection(page, dpr))
      if (format === 'UMD' && dpr === 2) {
        test('built UMD reads PNG dimensions in a windows-1252 document', async ({
          page,
        }) => {
          // Classic scripts without a charset inherit the document encoding.
          await page.route('**/test/browser/umd.html', (route) =>
            route.fulfill({
              contentType: 'text/html',
              body: '<!doctype html><meta charset="windows-1252"><body>',
            }),
          )
          await page.route('**/dist/html-to-image.js', (route) =>
            route.fulfill({
              contentType: 'text/javascript',
              path: 'dist/html-to-image.js',
            }),
          )
          await checkIntrinsicSelection(page, dpr)
          expect(await page.evaluate(() => document.characterSet)).toBe(
            'windows-1252',
          )
        })
      }
    })
  })
})

test.describe('Automatic image sizing at DPR2', () => {
  test.use({ deviceScaleFactor: 2 })
  ;(['ESM', 'UMD'] as const).forEach((format) => {
    test(`built ${format} preserves qualified auto scale-down selection`, async ({
      page,
      browserName,
    }) => {
      await page.goto('/test/browser/umd.html')
      await page.locator('#capture').evaluate((node) => node.remove())
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction('readAutoNative', async (id: string) =>
        (await page.locator('#' + id).screenshot({ scale: 'device' })).toString(
          'base64',
        ),
      )
      const desktop = browserName === 'webkit' && process.platform === 'darwin'
      const modes = [
        'wide',
        'small',
        'author',
        ...(desktop ? autoScaleDownHTTPCases.map(({ mode }) => mode) : []),
      ]
      const results = await page.evaluate(
        async ({ format, desktop, modes }) => {
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readAutoNative: (id: string) => Promise<string>
          }
          const endpoint = '/es/index.js'
          const fixtureURL = '/test/browser/fixtures/responsive-images.mjs'
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : browser.htmlToImage
          const { checkAutoScaleDown } = await import(
            /* @vite-ignore */ fixtureURL
          )
          const outcomes = []
          for (let index = 0; index < modes.length; index += 1) {
            outcomes.push(
              // eslint-disable-next-line no-await-in-loop
              await checkAutoScaleDown(
                api,
                modes[index],
                desktop ? browser.readAutoNative : undefined,
              ),
            )
          }
          return outcomes
        },
        { format, desktop, modes },
      )
      expect(results.slice(0, 3)).toEqual([
        {
          selected: desktop ? 'chosen' : 'fallback',
          equalCanvas: desktop,
          equalNative: desktop ? true : undefined,
          unchanged: true,
        },
        {
          selected: 'fallback',
          equalCanvas: false,
          equalNative: desktop ? false : undefined,
          unchanged: true,
        },
        {
          selected: 'author',
          equalCanvas: false,
          equalNative: desktop ? true : undefined,
          unchanged: true,
        },
      ])
      if (desktop)
        expect(results.slice(3)).toEqual(
          autoScaleDownHTTPCases.map(
            ({ selected, captureRequests, diagnostics }) => ({
              selected,
              equalCanvas: selected === 'chosen',
              equalNative: true,
              unchanged: true,
              diagnostics,
              nativeRequests: 1,
              captureRequests,
            }),
          ),
        )
    })
    test(`built ${format} preserves observed automatic image density`, async ({
      page,
      browserName,
    }) => {
      await page.goto('/test/browser/umd.html')
      await page.locator('#capture').evaluate((node) => node.remove())
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction('readAutoNoneNative', async (id: string) =>
        (await page.locator('#' + id).screenshot({ scale: 'device' })).toString(
          'base64',
        ),
      )
      const desktop = browserName === 'webkit' && process.platform === 'darwin'
      const results = await page.evaluate(
        async ({ format, desktop }) => {
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readAutoNoneNative: (id: string) => Promise<string>
          }
          const endpoint = '/es/index.js'
          const fixtureURL = '/test/browser/fixtures/responsive-images.mjs'
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : browser.htmlToImage
          const { autoNoneCases, checkAutoNone } = await import(
            /* @vite-ignore */ fixtureURL
          )
          const rows = []
          for (let index = 0; index < autoNoneCases.length; index += 1) {
            const entry = autoNoneCases[index]
            const { mode, width, deviceGrid } = entry
            // eslint-disable-next-line no-await-in-loop
            const result = await checkAutoNone(
              api,
              mode,
              desktop && width && deviceGrid !== false
                ? browser.readAutoNoneNative
                : undefined,
            )
            rows.push({ ...entry, result })
          }
          return rows
        },
        { format, desktop },
      )
      results.forEach((row) => {
        const {
          mode,
          width,
          deviceGrid,
          nativeVariant,
          rasterWidth = 41,
          result,
        } = row
        const selected = desktop && width
        const texture = mode.startsWith('http-texture')
        const reload = mode.endsWith('-reload')
        const requestVariant =
          nativeVariant ||
          ([
            'http-narrow',
            'http-transparent',
            'http-svg',
            'http-tall',
          ].includes(mode)
            ? mode.slice(5)
            : texture
              ? 'texture'
              : 'solid')
        const captureVariant = reload
          ? texture
            ? 'textureChanged'
            : 'changed'
          : requestVariant
        expect.soft(result, mode).toEqual({
          selected: selected
            ? 'chosen'
            : mode === 'author'
              ? 'author'
              : 'fallback',
          density: selected ? rasterWidth / width : undefined,
          nativeDifferentChannels:
            selected && !reload && deviceGrid !== false ? 0 : undefined,
          sourceUnchanged: true,
          ...(deviceGrid !== undefined && {
            deviceGridReadback: desktop && deviceGrid,
            frozenUnchanged: true,
          }),
          ...(mode.startsWith('http-') && {
            requests: {
              native:
                mode === 'http-resized'
                  ? expect.arrayContaining([['solid', true]])
                  : [[requestVariant, true]],
              capture: selected ? [[captureVariant, true]] : [],
            },
          }),
        })
      })
    })
  })
})

;[2, 3].forEach((ratio) => {
  test.describe(`Responsive contained bitmap at DPR${ratio}`, () => {
    test.use({ deviceScaleFactor: ratio })
    ;(['ESM', 'UMD'] as const).forEach((format) => {
      test(`built ${format} contained responsive image preserves the native grid`, async ({
        page,
        browserName,
      }) => {
        await page.goto('/test/browser/umd.html')
        await page.locator('#capture').evaluate((node) => node.remove())
        if (format === 'UMD')
          await page.addScriptTag({ url: '/dist/html-to-image.js' })
        await page.exposeFunction('readResponsiveNative', async (id: string) =>
          (
            await page.locator('#' + id).screenshot({ scale: 'device' })
          ).toString('base64'),
        )
        const desktop =
          browserName === 'webkit' && process.platform === 'darwin'
        const pictureModes = ['aligned', 'fractional', 'mixed']
        const stackModes =
          ratio === 2
            ? [
                'opaque-top',
                'raised',
                'translucent',
                'fractional',
                'solid-backdrop',
                'short-backdrop',
                'translucent-backdrop',
                'transparent-top',
                'transparent-top-short-backdrop',
                'radial-backdrop',
                'radial-group',
                'radial-clipped',
                'radial-layers',
                'radial-layers-local',
                'radial-layers-positioned',
                'radial-no-repeat',
                'radial-no-repeat-percent',
                'radial-no-repeat-shifted',
                'radial-no-repeat-half-css-shift',
                'radial-no-repeat-unaligned-shift',
                'translucent-backdrop-on-solid-root',
                'translucent-radial-on-solid-root',
                'pictures-on-solid-root',
                'backdrop-stack-on-solid-root',
                'backdrop-stack-clips-on-solid-root',
                'backdrop-stack-with-text-on-solid-root',
                'radial-blend',
                'radial-background-clip',
                'radial-equivalent-boxes',
                'radial-padded-boxes',
                'radial-translucent-base',
                'transparent-top-group-opacity',
                'solid-backdrop-group-opacity',
                'short-backdrop-group-opacity',
                'opaque-top-group-opacity',
                'clipped-backdrop-over-shadow',
                'rounded-clip-over-shadow',
                'rounded-clip-on-solid-root',
                'opaque-top-fractional-inner',
                'solid-backdrop-fractional-inner',
                'short-backdrop-fractional-inner',
                'opaque-top-fractional-half-child',
                'opaque-top-fractional-half-offset',
              ]
            : []
        const result = await page.evaluate(
          async ({ desktop, format, ratio, pictureModes, stackModes }) => {
            const browser = window as typeof window & {
              htmlToImage: typeof import('../../src')
              readResponsiveNative: (id: string) => Promise<string>
            }
            const endpoint = '/es/index.js'
            const fixtureURL = '/test/browser/fixtures/responsive-fit-grid.mjs'
            const api =
              format === 'ESM'
                ? await import(/* @vite-ignore */ endpoint)
                : browser.htmlToImage
            const fixture = await import(/* @vite-ignore */ fixtureURL)
            const solid = await fixture.checkResponsiveFitGrid(
              api,
              ratio,
              browser.readResponsiveNative,
            )
            const warmed = []
            if (desktop) {
              const placements = [
                { left: 0, top: 0 },
                { left: 0.25, top: 0.25 },
                { left: 0.125, top: 0.21875 },
                { left: -0.25, top: 0.25, preservePhase: false },
                { left: 0.25, top: 0.25, preservePhase: false, onClone() {} },
              ]
              for (let index = 0; index < placements.length; index += 1) {
                // eslint-disable-next-line no-await-in-loop
                const sampled = await fixture.checkWarmedResponsiveFitGrid(
                  api,
                  ratio,
                  placements[index],
                )
                warmed.push(sampled)
              }
              warmed.push(
                ...(await fixture.checkScrolledResponsiveFitGrid(api, ratio)),
              )
            }
            const pictures = []
            for (let index = 0; index < pictureModes.length; index += 1) {
              // eslint-disable-next-line no-await-in-loop
              const picture = await fixture.checkResponsivePictureReadback(
                api,
                ratio,
                browser.readResponsiveNative,
                pictureModes[index],
              )
              pictures.push(picture)
            }
            const stacks = []
            for (let index = 0; index < stackModes.length; index += 1) {
              // eslint-disable-next-line no-await-in-loop
              const stack = await fixture.checkStackedPictureReadback(
                api,
                browser.readResponsiveNative,
                stackModes[index],
              )
              stacks.push(stack)
            }
            const resourceOnlyStack =
              desktop && ratio === 2
                ? await fixture.checkStackedPictureReadback(
                    api,
                    browser.readResponsiveNative,
                    'opaque-top',
                    [
                      {
                        name: 'resource-only',
                        resolveResource: () => undefined,
                      },
                    ],
                  )
                : null
            return { solid, warmed, pictures, stacks, resourceOnlyStack }
          },
          { desktop, format, ratio, pictureModes, stackModes },
        )
        expect(result.solid.selected).toBe(true)
        expect(result.solid.sourceUnchanged).toBe(true)
        expect(result.solid.frozenUnchanged).toBe(true)
        if (desktop || browserName !== 'webkit')
          expect(result.solid.differentChannels).toBe(0)
        expect(result.solid.sourceIsPublic).toBe(!desktop)
        expect(result.pictures).toHaveLength(pictureModes.length)
        result.pictures.forEach((picture, index) => {
          const readback = desktop && pictureModes[index] === 'aligned'
          expect(picture.selected).toBe(true)
          expect(picture.sourceUnchanged).toBe(true)
          expect(picture.frozenUnchanged).toBe(true)
          expect(picture.draws).toEqual([{ public: true, readback }])
          if (readback) expect(picture.differentChannels).toBe(0)
        })
        expect(result.stacks).toHaveLength(stackModes.length)
        result.stacks.forEach((stack, index) => {
          const readback =
            desktop &&
            [
              'opaque-top',
              'solid-backdrop',
              'short-backdrop',
              'transparent-top',
              'transparent-top-short-backdrop',
              'radial-backdrop',
              'radial-group',
              'radial-clipped',
              'radial-background-clip',
              'radial-equivalent-boxes',
              'radial-layers',
              'radial-layers-local',
              'radial-layers-positioned',
              'radial-no-repeat',
              'radial-no-repeat-percent',
              'radial-no-repeat-shifted',
              'translucent-backdrop-on-solid-root',
              'translucent-radial-on-solid-root',
              'transparent-top-group-opacity',
              'solid-backdrop-group-opacity',
              'short-backdrop-group-opacity',
              'clipped-backdrop-over-shadow',
              'rounded-clip-on-solid-root',
              'pictures-on-solid-root',
              'backdrop-stack-on-solid-root',
              'backdrop-stack-clips-on-solid-root',
              'opaque-top-fractional-inner',
              'solid-backdrop-fractional-inner',
            ].includes(stackModes[index])
          const draws = [
            { source: true, dimensions: [356, 176], readback: false },
          ]
          const fullReadback = stackModes[index].endsWith('-on-solid-root')
          if (readback)
            draws.push({
              source: true,
              dimensions: fullReadback ? [356, 176] : stack.readbackSize,
              readback: true,
            })
          expect(stack.sourceUnchanged).toBe(true)
          expect(stack.frozenUnchanged).toBe(true)
          if (!readback || !fullReadback)
            expect(stack.ordinaryDifferences).toBe(0)
          expect(stack.draws, stackModes[index]).toEqual(draws)
          if (readback) expect(stack.nativeDifferences, stackModes[index]).toBe(0)
          if (readback && fullReadback)
            expect(stack.fullNativeDifferences).toBe(0)
        })
        if (desktop && ratio === 2) {
          expect(result.resourceOnlyStack).toMatchObject({
            nativeDifferences: 0,
            ordinaryDifferences: 0,
            sourceUnchanged: true,
            frozenUnchanged: true,
          })
          expect(result.resourceOnlyStack.draws).toEqual([
            { source: true, dimensions: [356, 176], readback: false },
            {
              source: true,
              dimensions: result.resourceOnlyStack.readbackSize,
              readback: true,
            },
          ])
        }
        expect(result.warmed).toHaveLength(desktop ? 8 : 0)
        result.warmed.forEach((warmed, index) => {
          expect(warmed, `placement ${index}`).toEqual({
            differentChannels: 0,
            sourceUnchanged: true,
            frozenUnchanged: true,
          })
        })
      })
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  test('built ' + format + ' reports export diagnostics', async ({ page }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.evaluate(async (build) => {
      const endpoint = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/export-diagnostics.mjs'
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const { checkExportDiagnostics, verifyExportDiagnostics } = await import(
        /* @vite-ignore */ fixtureURL
      )
      verifyExportDiagnostics(await checkExportDiagnostics(api))
    }, format)
  })
})

const resourceCases = [
  {
    name: 'relative clone resources and callback errors',
    method: 'checkRelativeCloneAssets',
    expected: {
      relativeBackground: true,
      insertedImage: true,
      iframeImage: true,
      originalError: true,
      sourceUnchanged: true,
    },
  },
  {
    name: 'resource cache lifetime',
    method: 'checkResourceCache',
    expected: {
      fetches: 3,
      nativeDuplicates: 0,
      disposed: true,
      rendererDisposed: true,
      sourceUnchanged: true,
    },
  },
  {
    name: 'native HTTP cache policy',
    method: 'checkNativeCachePolicy',
    expected: { revalidated: 'blue', requestRevalidated: true },
  },
  {
    name: 'per-URL resource credentials',
    method: 'checkResourceCredentials',
    expected: {
      negativeControl: true,
      privateCredential: true,
      publicCredential: false,
      font: true,
      publicImage: true,
      sourceUnchanged: true,
    },
  },
  {
    name: 'per-URL request options',
    method: 'checkResourceRequestInit',
    expected: {
      negativeControl: true,
      privateCredential: true,
      publicCredential: false,
      font: true,
      publicImage: true,
      sourceUnchanged: true,
    },
  },
]

resourceCases.forEach(({ name, method, expected }) => {
  test(`built UMD: ${name}`, async ({ page }) => {
    await page.goto('/test/browser/umd.html')
    await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (methodName) => {
      const moduleURL = '/test/browser/fixtures/resource-policy.mjs'
      const fixture = await import(/* @vite-ignore */ moduleURL)
      const api = (
        window as typeof window & { htmlToImage: typeof import('../../src') }
      ).htmlToImage
      return fixture[methodName](api)
    }, method)
    expect(result).toMatchObject(expected)
  })
})

test('built UMD preserves document-local iframe fonts and reusable CSS', async ({
  page,
}) => {
  await page.goto('/test/browser/umd.html')
  await page.addScriptTag({ url: '/dist/html-to-image.js' })
  const result = await page.evaluate(async () => {
    const api = (
      window as typeof window & { htmlToImage: typeof import('../../src') }
    ).htmlToImage
    const moduleURL = '/test/browser/fixtures/iframe-fonts.mjs'
    const { checkIframeFonts } = await import(/* @vite-ignore */ moduleURL)
    return checkIframeFonts(api)
  })
  expect(result).toEqual(
    [
      'content',
      'frame',
      'ancestor',
      'reused-css',
      'quoted-family',
      'explicit-css',
      'explicit-comment',
      'important-style',
    ].map((mode) => ({
      mode,
      fonts: mode.startsWith('explicit-') ? 0 : mode === 'content' ? 1 : 2,
      pixels: true,
      sourceUnchanged: true,
    })),
  )
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  ;[
    'important-root',
    'important-child',
    'loser-winner',
    'inline16',
    'style-text16',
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
    'late-layer',
    'shorthand-sides',
    'layered-shorthand-sides',
    'non-target-insert',
    'positioned-absolute-inline',
    'positioned-absolute-auto-size',
    'positioned-relative-end',
    'positioned-external-logical',
    'positioned-options-end',
    'positioned-clone-logical-end',
    'positioned-zero-options-end',
    'positioned-zero-clone-logical-end',
    'positioned-node-same-value',
    'positioned-retained-winner-switch',
    'positioned-retained-cascade-old-important',
    'positioned-retained-cascade-author-important',
    'positioned-retained-cascade-opposite-edges',
    'positioned-retained-cascade-same-value-inline',
    'positioned-retained-cascade-inline-options',
    'positioned-retained-cascade-css-text-fallback',
    'positioned-retained-cascade-inline-removal-fallback',
    'positioned-retained-cascade-logical-fallback',
    'positioned-retained-cascade-external-fallback',
    'positioned-retained-cascade-external-nested-fallback',
    'positioned-retained-layer-important-order',
    'positioned-retained-layer-normal-order',
    'positioned-retained-layer-explicit-options',
    'positioned-retained-layer-external-order',
    'positioned-retained-layer-filtered-order',
    'positioned-retained-layer-anonymous-fallback',
    'positioned-retained-layer-hook-fallback',
    'positioned-retained-logical-horizontal',
    'positioned-retained-logical-hook-color',
    'positioned-retained-logical-hook-same-physical',
    'positioned-retained-logical-hook-new-logical',
    'positioned-retained-logical-hook-authored-flow',
    'positioned-retained-logical-upright',
    'positioned-retained-mixed-logical-order',
    'positioned-retained-mixed-auto-fallback',
    'positioned-retained-mixed-same-value-option',
    'positioned-retained-mixed-hook-color',
    'positioned-retained-mixed-hook-same-physical',
    'positioned-retained-mixed-hook-same-logical',
    'positioned-retained-mixed-hook-new-logical',
    'positioned-retained-mixed-ambiguous-alias',
    'positioned-retained-mixed-ambiguous-priority',
    'positioned-retained-mixed-changing-flow',
    'positioned-retained-mixed-serialized-flow',
    'positioned-retained-mixed-serialized-flow-webkit',
    'positioned-retained-mixed-authored-flow',
    'positioned-retained-mixed-upright-bottom',
    'positioned-fixed-viewport-start',
    'positioned-fixed-viewport-end',
    'positioned-fixed-viewport-auto-size',
    'positioned-fixed-external-contained',
    'positioned-fixed-external-translated',
    'positioned-fixed-multiple',
    'positioned-fixed-viewport-child-translated',
    'positioned-fixed-external-child-translated',
    'positioned-fixed-nested-anchor',
    'positioned-fixed-nested-anchor-only',
    'positioned-fixed-hook-node-color',
    'positioned-fixed-hook-node-same',
    'positioned-fixed-hook-clone-color',
    'positioned-fixed-hook-clone-same',
    'positioned-fixed-hook-node-110',
    'positioned-fixed-hook-node-translated-same',
    'positioned-fixed-hook-clone-translated-110',
    'positioned-fixed-hook-clone-translated-transform',
    'positioned-fixed-hook-clone-axis',
    'positioned-fixed-hook-clone-margin',
    'positioned-fixed-hook-clone-anchor',
    'positioned-fixed-hook-clone-stylesheet',
    'positioned-zero-fixed-hook',
  ].forEach((kind) => {
    const insets = kind.startsWith('positioned-')
    test(`built ${format} root ${insets ? 'insets' : 'margin cascade'}: ${kind}`, async ({
      page,
    }, testInfo) => {
      const requests: string[] = []
      page.on('request', (request) => requests.push(request.url()))
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction('readRootMarginNative', async (id: string) => {
        const png = await page.locator('#' + id).screenshot({ scale: 'css' })
        await testInfo.attach('native-root-margin.png', {
          body: png,
          contentType: 'image/png',
        })
        return png.toString('base64')
      })
      const result = await page.evaluate(
        async ({ format, kind }) => {
          const esmURL = '/es/index.js',
            fixtureURL = '/test/browser/fixtures/root-layout.mjs'
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readRootMarginNative: (id: string) => Promise<string>
          }
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ esmURL)
              : browser.htmlToImage
          if (!api) throw new Error('Built root-margin API missing')
          if (kind.endsWith('shorthand-sides')) {
            const shorthandURL =
              '/test/browser/fixtures/root-margin-shorthand.mjs'
            const shorthand = await import(/* @vite-ignore */ shorthandURL)
            return shorthand.checkRootMarginShorthand(
              api,
              kind === 'layered-shorthand-sides',
            )
          }
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          const readNative = async (id: string) => {
            const image = new Image()
            image.src =
              'data:image/png;base64,' +
              (await browser.readRootMarginNative(id))
            await image.decode()
            const canvas = document.createElement('canvas')
            canvas.width = image.naturalWidth
            canvas.height = image.naturalHeight
            const context = canvas.getContext('2d')!
            context.drawImage(image, 0, 0)
            return context.getImageData(0, 0, canvas.width, canvas.height)
          }
          if (kind.startsWith('positioned-'))
            return fixture.checkRootInsets(
              api,
              kind.slice('positioned-'.length),
              readNative,
            )
          return kind.startsWith('important-')
            ? fixture.checkRootLayout(api, kind, readNative)
            : fixture.checkRootMarginCascade(api, kind, readNative)
        },
        { format, kind },
      )
      if (insets) {
        await testInfo.attach('root-insets-result.json', {
          body: Buffer.from(JSON.stringify({ format, kind, result, requests })),
          contentType: 'application/json',
        })
        const origin = kind.startsWith('positioned-retained-cascade-external-')
          ? [7, 5]
          : kind.startsWith('positioned-zero-')
            ? [0, 0]
            : [24, 16]
        if (
          kind === 'positioned-retained-logical-upright' ||
          kind === 'positioned-retained-mixed-upright-bottom'
        ) {
          const left = kind === 'positioned-retained-logical-upright' ? 124 : 12
          expect(result.sourceBox).toEqual([left, expect.any(Number), 160, 80])
          expect([24, 136]).toContain(result.sourceBox[1])
        } else if (kind === 'positioned-retained-mixed-auto-fallback') {
          expect(result.sourceBox).toEqual([0, 16, 160, 80])
        } else expect(result.sourceBox).toEqual([...origin, 160, 80])
        expect(result.nativeDifferentChannels).toBe(0)
        if (kind.startsWith('positioned-fixed-nested-anchor')) {
          expect(result.sourceAnchors).toEqual(
            kind.endsWith('-only') ? ['nested'] : ['viewport', 'nested'],
          )
          expect(result.differentChannels).toBe(0)
          expect(result.frozenPlacement).toEqual(result.expectedPlacement)
          expect(result.legacyDifferentChannels).toBeGreaterThan(0)
        } else if (kind.includes('fixed')) {
          expect(result.fixedAnchor).toBe(
            kind.startsWith('positioned-fixed-external-')
              ? 'outer'
              : 'viewport',
          )
        }
        if (kind.startsWith('positioned-fixed-hook-')) {
          expect(result.seen).toEqual({
            root: ['24px', '16px'],
            fixed: ['90px', '70px'],
          })
          expect(
            result.placementMatches,
            JSON.stringify(result.placement),
          ).toBe(true)
        }
        if (kind === 'positioned-zero-fixed-hook')
          expect(result.authorFixedAnchor).toBe(true)
        if (kind === 'positioned-retained-layer-hook-fallback')
          expect(result.hookLeft).toBe('24px')
      }
      expect(result.sourceUnchanged).toBe(true)
      if (kind.startsWith('positioned-retained-mixed-serialized-flow')) {
        const prefixUnsupported =
          kind.endsWith('-webkit') && !result.prefixedWritingModeSupported
        expect(result.serializedFlowInsets).toEqual(
          prefixUnsupported ? ['auto', 'auto'] : ['24px', '16px'],
        )
      } else expect(result.differentChannels).toBe(0)
      if (kind === 'layer-embedded-mask') expect(result.embeddedMask).toBe(true)
      if (kind.endsWith('shorthand-sides')) {
        expect(result, JSON.stringify(result.rows)).toMatchObject({
          rawStyleAtHook: true,
          nativeMarginsMatch: true,
          dimensionsMatch: true,
        })
      }
      if (!insets && !kind.startsWith('important-'))
        expect(result.alphaDifferentPixels).toBe(0)
      const endpoint =
        format === 'ESM' ? '/es/index.js' : '/dist/html-to-image.js'
      expect(requests.some((url) => new URL(url).pathname === endpoint)).toBe(
        true,
      )
      expect(
        requests.some((url) => new URL(url).pathname.startsWith('/src/')),
      ).toBe(false)
      if (!insets)
        await testInfo.attach('root-margin-result.json', {
          body: Buffer.from(JSON.stringify({ format, kind, result, requests })),
          contentType: 'application/json',
        })
    })
  })
})

;['ESM', 'UMD'].forEach((format) => {
  test(`built ${format} gives resource plugins string MIME hints`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const colors = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/resource-policy.mjs'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      return fixture.checkMimeHints(api, true)
    }, format)
    expect(colors).toEqual([
      '0,255,0,255',
      '0,255,0,255',
      '0,255,0,255',
      '0,0,255,255',
    ])
  })

  test(`built ${format} preserves images with MIME parameter delimiters`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const colors = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/resource-policy.mjs'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      return fixture.checkImageParameters(api, true)
    }, format)
    expect(colors).toEqual(['0,255,0,255', '0,0,255,255'])
  })

  test(`built ${format} fetches a repeated missing background once per capture`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/resource-policy.mjs'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      return fixture.checkRepeatedBackground(api)
    }, format)
    expect(result).toEqual({
      statuses: [404, 404],
      pixels: ['0,255,0,255', '0,255,0,255'],
    })
  })

  test(`built ${format} preserves the encoded format and quality without native toBlob`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/canvas-blob.mjs'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      return fixture.checkBlobFallback(api)
    }, format)
    expect(result).toEqual({
      type: 'image/png',
      signature: [137, 80, 78, 71, 13, 10, 26, 10],
      size: [64, 32],
      left: [255, 0, 0, 255],
      right: [0, 0, 255, 255],
      defaultQuality: true,
      zeroQuality: true,
    })
  })

  test(`built ${format} retains quoted SVG clip IDs in PNG output`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/quoted-clip.mjs'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      return fixture.checkQuotedClip(api)
    }, format)
    expect(result).toEqual({
      reference: 'url("#package(1)")',
      unchanged: true,
      size: [40, 40],
      inside: [255, 0, 0, 255],
      outside: [0, 128, 0, 255],
    })
  })

  test(`built ${format} preserves image fragments when ignoring query parameters`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api: typeof import('../../src') =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      const source = document.querySelector<HTMLElement>('#capture')!
      const requests: string[] = []
      const image = await api.toImageData(source, {
        skipFonts: true,
        pixelRatio: 1,
        includeQueryParams: false,
        onClone({ root }) {
          root.innerHTML = ['?v=1#lime', '?v=2#blue', '?v=3#lime']
            .map(
              (suffix) =>
                `<img style="display:block;width:8px;height:8px" src="asset:pixel${suffix}">`,
            )
            .join('')
        },
        resources: {
          resolve({ url }) {
            requests.push(url)
            const color = new URL(url).hash.slice(1)
            return new Blob(
              [
                `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="${color}"/></svg>`,
              ],
              { type: 'image/svg+xml' },
            )
          },
        },
      })
      const colors = [4, 12, 20].map((y) => {
        const start = 4 * (y * image.width + 4)
        return Array.from(image.data.slice(start, start + 4))
      })
      return { requests: requests.sort(), colors }
    }, format)
    expect(result).toEqual({
      requests: ['asset:pixel?v=1#lime', 'asset:pixel?v=2#blue'],
      colors: [
        [0, 255, 0, 255],
        [0, 0, 255, 255],
        [0, 255, 0, 255],
      ],
    })
  })

  test(`built ${format} releases per-call options after disposal`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const held = await page.evaluateHandle(async (build) => {
      const esmURL = '/es/index.js'
      const fixture = '/test/browser/fixtures/disposed-capture.mjs'
      const { holdDisposedCapture } = await import(/* @vite-ignore */ fixture)
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      return holdDisposedCapture(api)
    }, format)
    try {
      const collect = async () => {
        await page.requestGC()
        await page.evaluate(() => undefined)
      }
      await collect()
      await collect()
      await collect()
      const result = await held.evaluate(async (state) => ({
        callbackCollected: state.stats.deref() === undefined,
        reasonCollected: state.reason.deref() === undefined,
        width: state.capture.width,
        rejected: await state.toImageData().then(
          () => false,
          (error: Error) => /disposed/.test(error.message),
        ),
      }))
      expect(result).toEqual({
        callbackCollected: true,
        reasonCollected: true,
        width: 12,
        rejected: true,
      })
    } finally {
      await held.dispose()
    }
  })

  test(`built ${format} preserves assigned and fallback colors across shadow roots`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixture = '/test/browser/fixtures/slot-colors.mjs'
      const { checkSlotColors } = await import(/* @vite-ignore */ fixture)
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      return checkSlotColors(api)
    }, format)
    expect(result).toBe(true)
  })

  test(`built ${format} freezes external UTF-16 and UTF-8 SVG documents`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixture = '/test/browser/fixtures/svg-document-encoding.mjs'
      const { checkSVGDocumentEncoding } = await import(/* @vite-ignore */ fixture)
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      return checkSVGDocumentEncoding(api)
    }, format)
    expect(result).toBe(true)
  })

  test(`built ${format} embeds a registered heading alongside a stylesheet font`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixture = '/test/browser/fixtures/registered-heading.mjs'
      const { checkRegisteredHeading } = await import(/* @vite-ignore */ fixture)
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      return checkRegisteredHeading(api)
    }, format)
    expect(result).toBe(true)
  })

  test(`built ${format} selects a font when a URL contains closing parentheses`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixture = '/test/browser/fixtures/font-source-list.mjs'
      const { checkFontSourceList } = await import(/* @vite-ignore */ fixture)
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      return checkFontSourceList(api)
    }, format)
    expect(result).toBe(true)
  })

  test(`built ${format} keeps a preferred trailing variable font and its technology`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixture = '/test/browser/fixtures/font-source-list.mjs'
      const { checkVariationSource } = await import(/* @vite-ignore */ fixture)
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      return [await checkVariationSource(api), await checkVariationSource(api, true)]
    }, format)
    expect(result).toEqual([true, true])
  })

  test(`built ${format} recovers an SVG image after a CORS failure`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixture = '/test/browser/fixtures/svg-image-recovery.mjs'
      const { checkSVGImageRecovery } = await import(/* @vite-ignore */ fixture)
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      return checkSVGImageRecovery(api)
    }, format)
    expect(result).toBe(true)
  })

  test(`built ${format} preserves an SVG sibling updated during error recovery`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixture = '/test/browser/fixtures/svg-sibling-recovery.mjs'
      const { checkSVGSiblingRecovery } = await import(/* @vite-ignore */ fixture)
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      return checkSVGSiblingRecovery(api, 'before')
    }, format)
    expect(result).toBe(true)
  })


  test(`built ${format} keeps disabled SVG styles inert at default display`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const pixels = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixture = '/test/browser/fixtures/disabled-svg-style.mjs'
      const { checkDisabledSVGStyle } = await import(/* @vite-ignore */ fixture)
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      return (
        (await checkDisabledSVGStyle(api)) &&
        (await checkDisabledSVGStyle(api, true))
      )
    }, format)
    expect(pixels).toBe(true)
  })

  test(`built ${format} keeps frozen PNGs usable after a hook adds an invalid comment`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const green = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api: typeof import('../../src') =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      const root = document.body.appendChild(document.createElement('div'))
      root.style.cssText = 'width:16px;height:16px;background:lime'
      const renderer = api.createRenderer({
        skipFonts: true,
        pixelRatio: 1,
        onCloneNode(_, copy) {
          copy.append(document.createComment('bad -- comment'))
        },
      })
      try {
        const capture = await renderer.capture(root)
        root.remove()
        const image = new Image()
        image.src = await capture.toPng()
        await image.decode()
        const context = document.createElement('canvas').getContext('2d')!
        context.drawImage(image, 0, 0)
        return (
          image.naturalWidth === 16 &&
          image.naturalHeight === 16 &&
          context
            .getImageData(0, 0, 16, 16)
            .data.every((v, i) => v === (i % 2 ? 255 : 0))
        )
      } finally {
        renderer.dispose()
        root.remove()
      }
    }, format)
    expect(green).toBe(true)
  })

  test(`built ${format} encodes split surrogate pairs in SVG and PNG`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const pixels = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const fixture = '/test/browser/fixtures/xml-characters.mjs'
      const { checkXMLCharacters } = await import(/* @vite-ignore */ fixture)
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      return checkXMLCharacters(api)
    }, format)
    expect(pixels).toBe(true)
  })

  test(`built ${format} uses the iframe's relative feImage in the first PNG`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const images = await page.evaluate(() =>
      ['lime', 'blue'].map((color) => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 20
        const context = canvas.getContext('2d')!
        context.fillStyle = color
        context.fillRect(0, 0, 20, 20)
        return canvas.toDataURL().split(',')[1]
      }),
    )
    const child = '/test/browser/filter-frame/'
    await page.route('**/filter-input.png', (route) =>
      route.fulfill({
        contentType: 'image/png',
        body: Buffer.from(
          images[
            new URL(route.request().url()).pathname.startsWith(child) ? 0 : 1
          ],
          'base64',
        ),
      }),
    )
    await page.route('**/filter-frame/index.html', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body:
          '<!doctype html><style>body{margin:0}</style>' +
          '<svg width="20" height="20" style="display:block">' +
          '<defs><filter id="tile" x="0" y="0" width="100%" height="100%">' +
          '<feImage xlink:href="filter-input.png" width="20" height="20"/></filter></defs>' +
          '<rect width="20" height="20" fill="red" filter="url(#tile)"/></svg>',
      }),
    )
    const root = page.locator('#capture')
    await root.evaluate(async (host, path) => {
      host.style.cssText = 'width:20px;height:20px'
      const frame = document.createElement('iframe')
      frame.style.cssText = 'border:0;display:block;width:20px;height:20px'
      const loaded = new Promise<void>((resolve) => {
        frame.onload = () => resolve()
      })
      frame.src = path + 'index.html'
      host.append(frame)
      await loaded
    }, child)
    const native = (await root.screenshot({ scale: 'css' })).toString('base64')
    const result = await page.evaluate(
      async ({ build, native }) => {
        const esmURL = '/es/index.js'
        const browser = window as typeof window & {
          htmlToImage: typeof import('../../src')
        }
        const api: typeof import('../../src') =
          build === 'ESM'
            ? await import(/* @vite-ignore */ esmURL)
            : browser.htmlToImage
        const requests: string[] = []
        const png = await api.toPng(
          document.querySelector<HTMLElement>('#capture')!,
          {
            skipFonts: true,
            pixelRatio: 1,
            resources: {
              resolve({ url }) {
                requests.push(new URL(url).pathname)
                return undefined
              },
            },
          },
        )
        const pixels = async (url: string) => {
          const image = new Image()
          image.src = url
          await image.decode()
          const context = document.createElement('canvas').getContext('2d')!
          context.drawImage(image, 0, 0)
          return {
            size: [image.naturalWidth, image.naturalHeight],
            data: context.getImageData(0, 0, 20, 20).data,
          }
        }
        const expected = await pixels('data:image/png;base64,' + native)
        const actual = await pixels(png)
        return {
          requests,
          sizes: [expected.size, actual.size],
          center: Array.from(expected.data.slice(840, 844)),
          mismatch: actual.data.findIndex(
            (value, i) => value !== expected.data[i],
          ),
        }
      },
      { build: format, native },
    )
    expect(result).toEqual({
      requests: [child + 'filter-input.png'],
      sizes: [
        [20, 20],
        [20, 20],
      ],
      center: [0, 255, 0, 255],
      mismatch: -1,
    })
  })

  test(`built ${format} paints a solid body color independently of attachment`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 160, height: 90 })
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const api: typeof import('../../src') =
        build === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      document.documentElement.style.overflow = 'hidden'
      const body = document.body
      body.style.cssText =
        'margin:0;height:200vh;opacity:.5;background:rgb(20,40,60)'
      body.innerHTML =
        '<div style="width:8px;height:8px;background:rgb(60,80,100)"></div>'
      const renderer = api.createRenderer({ pixelRatio: 1 })
      try {
        const sample = async (attachment: string) => {
          body.style.backgroundAttachment = attachment
          const canvas = await api.toCanvas(body, { pixelRatio: 1 })
          const capture = await renderer.capture(body)
          try {
            body.style.backgroundColor = 'lime'
            const frozen = await capture.toCanvas()
            const ctx = canvas.getContext('2d')!
            const pixels = (image: HTMLCanvasElement) =>
              image.getContext('2d')!.getImageData(0, 0, 160, 180).data
            const replay = pixels(frozen)
            return {
              size: [canvas.width, canvas.height],
              page: Array.from(ctx.getImageData(80, 130, 1, 1).data),
              marker: Array.from(ctx.getImageData(4, 4, 1, 1).data),
              stable:
                frozen.width === canvas.width &&
                frozen.height === canvas.height &&
                pixels(canvas).every((v, i) => replay[i] === v),
            }
          } finally {
            capture.dispose()
            body.style.backgroundColor = 'rgb(20,40,60)'
          }
        }
        return [await sample('fixed'), await sample('local')]
      } finally {
        renderer.dispose()
      }
    }, format)
    expect(results).toEqual(
      Array(2).fill({
        size: [160, 180],
        page: [20, 40, 60, 255],
        marker: [40, 60, 80, 255],
        stable: true,
      }),
    )
  })

  test(`built ${format} preserves CSS d:none for sibling SVG paths`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.addStyleTag({
      content: '.segments path:nth-child(even) { d: none }',
    })
    const chart = page.locator('#capture')
    await chart.evaluate((root) => {
      root.style.cssText = 'width:80px;height:20px;background:white'
      const paths = [2, 22, 42, 62].map((x) => `<path d="M${x} 2h16v16h-16z"/>`)
      root.innerHTML =
        '<svg class="segments" width="80" height="20">' +
        paths.join('') +
        '</svg>'
    })
    const native = await chart.screenshot()
    const result = await page.evaluate(
      async ({ build, reference }) => {
        const esmURL = '/es/index.js'
        const api: typeof import('../../src') =
          build === 'ESM'
            ? await import(/* @vite-ignore */ esmURL)
            : (
                window as typeof window & {
                  htmlToImage: typeof import('../../src')
                }
              ).htmlToImage
        const root = document.querySelector<HTMLElement>('#capture')!
        const options = { skipFonts: true, pixelRatio: devicePixelRatio }
        const png = await api.toPng(root, options)
        const renderer = api.createRenderer(options)
        try {
          const frozen = await renderer.capture(root)
          root.remove()
          try {
            const pixels = async (src: string) => {
              const image = new Image()
              image.src = src
              await image.decode()
              const canvas = document.createElement('canvas')
              canvas.width = 80 * devicePixelRatio
              canvas.height = 20 * devicePixelRatio
              if (
                image.width !== canvas.width ||
                image.height !== canvas.height
              )
                throw new Error('Unexpected chart dimensions')
              const ctx = canvas.getContext('2d')!
              ctx.drawImage(image, 0, 0)
              return ctx.getImageData(0, 0, canvas.width, canvas.height).data
            }
            const expected = await pixels(reference)
            const first = await pixels(png)
            const replay = await pixels(await frozen.toPng())
            return expected.findIndex(
              (v, i) => v !== first[i] || v !== replay[i],
            )
          } finally {
            frozen.dispose()
          }
        } finally {
          renderer.dispose()
        }
      },
      {
        build: format,
        reference: 'data:image/png;base64,' + native.toString('base64'),
      },
    )
    expect(result).toBe(-1)
  })

  test(`built ${format} preserves CSS d:none on a named path after removal`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const colors = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const api: typeof import('../../src') =
        build === 'ESM'
          ? await import(esmURL)
          : (window as unknown as { htmlToImage: typeof import('../../src') })
              .htmlToImage
      const root = document.querySelector<HTMLElement>('#capture')!
      root.style.cssText = 'width:20px;height:20px;background:white'
      root.innerHTML =
        '<svg width="20" height="20"><path class="link" d="M2 2h16v16h-16z"><title>Line</title></path></svg>'
      const style = document.createElement('style')
      style.textContent = '.link { d:none }'
      document.head.append(style)
      const options = { skipFonts: true, pixelRatio: 1 }
      const sample = (c: HTMLCanvasElement) =>
        Array.from(c.getContext('2d')!.getImageData(10, 10, 1, 1).data)
      const first = sample(await api.toCanvas(root, options))
      const renderer = api.createRenderer(options)
      try {
        const frozen = await renderer.capture(root)
        root.remove()
        style.remove()
        try {
          return {
            first,
            replay: sample(await frozen.toCanvas()),
            supported: CSS.supports('d', 'none'),
          }
        } finally {
          frozen.dispose()
        }
      } finally {
        renderer.dispose()
      }
    }, format)
    const expected = colors.supported ? [255, 255, 255, 255] : [0, 0, 0, 255]
    expect(colors.first).toEqual(expected)
    expect(colors.replay).toEqual(expected)
  })

  test(`built ${format} preserves CSS d:none beside a generated pseudo-element`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const colors = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const api: typeof import('../../src') =
        build === 'ESM'
          ? await import(esmURL)
          : (window as unknown as { htmlToImage: typeof import('../../src') })
              .htmlToImage
      const root = document.querySelector<HTMLElement>('#capture')!
      root.style.cssText = 'position:relative;width:20px;height:20px;background:white'
      root.innerHTML =
        '<svg width="20" height="20"><path class="link" d="M2 2h16v16h-16z"/></svg>'
      const style = document.createElement('style')
      style.textContent =
        '.link { d:none } #capture::before { content:""; position:absolute; inset:0 auto 0 0; width:2px; background:blue }'
      document.head.append(style)
      const options = { skipFonts: true, pixelRatio: 1 }
      const sample = (c: HTMLCanvasElement) =>
        [0, 10].map((x) =>
          Array.from(c.getContext('2d')!.getImageData(x, 10, 1, 1).data),
        )
      const first = sample(await api.toCanvas(root, options))
      const renderer = api.createRenderer(options)
      try {
        const frozen = await renderer.capture(root)
        root.remove()
        style.remove()
        try {
          return {
            first,
            replay: sample(await frozen.toCanvas()),
            supported: CSS.supports('d', 'none'),
          }
        } finally {
          frozen.dispose()
        }
      } finally {
        renderer.dispose()
      }
    }, format)
    const expected = colors.supported ? [255, 255, 255, 255] : [0, 0, 0, 255]
    expect(colors.first).toEqual([[0, 0, 255, 255], expected])
    expect(colors.replay).toEqual(colors.first)
  })

  test(`built ${format} preserves CSS d:none from an inserted rule`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const api: typeof import('../../src') =
        build === 'ESM'
          ? await import(esmURL)
          : (window as unknown as { htmlToImage: typeof import('../../src') })
              .htmlToImage
      const root = document.querySelector<HTMLElement>('#capture')!
      root.style.cssText = 'width:20px;height:20px;background:white'
      root.innerHTML =
        '<style></style><svg width="20" height="20"><path class="link" d="M2 2h16v16h-16z"/></svg>'
      const style = root.querySelector('style')!
      style.sheet!.insertRule('.link { d:none }')
      const options = { skipFonts: true, pixelRatio: 1 }
      const pixel = (c: HTMLCanvasElement) =>
        Array.from(c.getContext('2d')!.getImageData(10, 10, 1, 1).data)
      const first = pixel(await api.toCanvas(root, options))
      const renderer = api.createRenderer(options)
      try {
        const capture = await renderer.capture(root)
        root.remove()
        return {
          first,
          replay: pixel(await capture.toCanvas()),
          supported: CSS.supports('d', 'none'),
        }
      } finally {
        renderer.dispose()
      }
    }, format)
    expect(result.first).toEqual(
      result.supported ? [255, 255, 255, 255] : [0, 0, 0, 255],
    )
    expect(result.replay).toEqual(result.first)
  })

  test(`built ${format} keeps missing paint templates local to the source tree`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (build) => {
      const esmURL = '/es/index.js'
      const api: typeof import('../../src') =
        build === 'ESM'
          ? await import(esmURL)
          : (window as unknown as { htmlToImage: typeof import('../../src') })
              .htmlToImage
      const root = document.querySelector<HTMLElement>('#capture')!
      root.style.cssText = 'width:16px;height:16px;background:white'
      root.innerHTML =
        '<svg width="0" height="0" style="display:block"><defs>' +
        '<linearGradient id="tile"><stop stop-color="red"/></linearGradient>' +
        '</defs></svg>'
      const host = root.appendChild(document.createElement('div'))
      host.attachShadow({ mode: 'open' }).innerHTML =
        '<svg width="16" height="16" style="display:block"><defs>' +
        '<linearGradient id="paint" href="#tile"/></defs>' +
        '<rect width="16" height="16" fill="url(#paint)"/></svg>'
      const canvas = await api.toCanvas(root, { pixelRatio: 1 })
      return Array.from(canvas.getContext('2d')!.getImageData(8, 8, 1, 1).data)
    }, format)
    expect(result).toEqual([255, 255, 255, 255])
  })

  ;['#tile', 'umd.html#tile'].forEach((href) => {
    test(`built ${format} preserves local feImage pixels without fetching the document (${href})`, async ({
      page,
    }) => {
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.locator('#capture').evaluate((root, reference) => {
        root.style.cssText = 'width:20px;height:20px;background:white'
        root.innerHTML =
          '<svg width="20" height="20"><defs><rect id="tile" width="20" height="20" fill="lime"/>' +
          '<filter id="fx" x="0" y="0" width="100%" height="100%">' +
          `<feImage xlink:href="${reference}" width="20" height="20"/></filter></defs>` +
          '<rect width="20" height="20" fill="red" filter="url(#fx)"/></svg>'
      }, href)
      const native = await page.locator('#capture').screenshot()
      const result = await page.evaluate(
        async ({ build, reference }) => {
          const esmURL = '/es/index.js'
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
          }
          const api: typeof import('../../src') =
            build === 'ESM'
              ? await import(/* @vite-ignore */ esmURL)
              : browser.htmlToImage
          const root = document.querySelector<HTMLElement>('#capture')!
          const requests: string[] = []
          const png = await api.toPng(root, {
            skipFonts: true,
            pixelRatio: 1,
            resources: {
              resolve: ({ url }) => {
                requests.push(url)
                return undefined
              },
            },
          })
          const pixels = async (src: string) => {
            const img = new Image()
            img.src = src
            await img.decode()
            const ctx = document.createElement('canvas').getContext('2d')!
            ctx.drawImage(img, 0, 0)
            return ctx.getImageData(0, 0, 20, 20).data
          }
          const expected = await pixels(reference)
          const actual = await pixels(png)
          return {
            requests,
            mismatch: actual.findIndex((v, i) => v !== expected[i]),
          }
        },
        {
          build: format,
          reference: 'data:image/png;base64,' + native.toString('base64'),
        },
      )
      expect(result).toEqual({ requests: [], mismatch: -1 })
    })
  })

  test(`built ${format} keeps direct SVG pattern fallback and resource contracts`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const rows = await page.evaluate(async (format) => {
      const esmURL = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/svg-direct-pattern-paint.mjs'
      const browser = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        format === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      return fixture.runDirectPatternPaintCases(api)
    }, format)
    expect(rows).toHaveLength(11)
    rows.forEach((result: { option?: string; rejection?: boolean }) => {
      const label = JSON.stringify(result)
      expect(result, label).toMatchObject({
        sourceUnchanged: true,
        measurementReleased: true,
        usedRequestedAssetOnce: true,
        measured: !result.option,
      })
      if (result.option === 'reject') expect(result.rejection, label).toBe(true)
      else
        expect(result, label).toMatchObject({
          dimensions: [60, 20],
          differentChannels: 0,
        })
    })
  })

  test(`built ${format} uses the qualified native paint fallback on hosted static absolute patterns`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const rows = await page.evaluate(async (format) => {
      const esmURL = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/svg-direct-pattern-paint.mjs'
      const api =
        format === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      return fixture.runHostedPatternPaintCases(api)
    }, format)
    expect(rows).toHaveLength(9)
    rows.forEach((result: object) => {
      expect(result, JSON.stringify(result)).toMatchObject({
        dimensions: [60, 20],
        differentChannels: 0,
        measuredAsExpected: true,
        sourceUnchanged: true,
        measurementReleased: true,
        usedRequestedAssetsOnce: true,
      })
    })
  })

  test(`built ${format} parent API preserves the source SVG paint base`, async ({
    page,
  }, testInfo) => {
    const requests: string[] = []
    page.on('request', (request) =>
      requests.push(new URL(request.url()).pathname),
    )
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.exposeFunction('readParentPaintNative', async (id: string) =>
      (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
        'base64',
      ),
    )
    const rows = await page.evaluate(
      async ({ format, safariPaint }) => {
        const browser = window as typeof window & {
          htmlToImage: typeof import('../../src')
          readParentPaintNative: (id: string) => Promise<string>
        }
        const esmURL = '/es/index.js'
        const fixtureURL = '/test/browser/fixtures/svg-relative-paint.mjs'
        const api =
          format === 'ESM'
            ? await import(/* @vite-ignore */ esmURL)
            : browser.htmlToImage
        const fixture = await import(/* @vite-ignore */ fixtureURL)
        const readNative = async (id: string) => {
          const image = new Image()
          image.src =
            'data:image/png;base64,' + (await browser.readParentPaintNative(id))
          await image.decode()
          const canvas = document.createElement('canvas')
          canvas.width = image.naturalWidth
          canvas.height = image.naturalHeight
          const context = canvas.getContext('2d')!
          context.drawImage(image, 0, 0)
          return context.getImageData(0, 0, canvas.width, canvas.height)
        }
        const results = []
        const kinds = safariPaint
          ? [...fixture.relativePaintCases, ...fixture.safariPaintCases]
          : fixture.relativePaintCases
        for (let i = 0; i < kinds.length; i += 1) {
          // eslint-disable-next-line no-await-in-loop
          const result = await fixture.checkParentSVGPaintBase(
            api,
            kinds[i],
            readNative,
          )
          results.push(result)
        }
        return results.map(
          ({
            kind,
            nativeColor,
            actualColor,
            differentChannels,
            sourceUnchanged,
            requests,
          }) => ({
            kind,
            nativeColor,
            actualColor,
            differentChannels,
            sourceUnchanged,
            requests,
          }),
        )
      },
      { format, safariPaint: testInfo.project.name === 'webkit' },
    )
    await testInfo.attach('parent-svg-paint-base.json', {
      body: Buffer.from(JSON.stringify({ format, rows, requests })),
      contentType: 'application/json',
    })
    rows.forEach((row) => {
      expect(row.sourceUnchanged).toBe(true)
      expect(row.differentChannels).toBe(0)
    })
    expect(requests).toContain(
      format === 'ESM' ? '/es/index.js' : '/dist/html-to-image.js',
    )
    expect(requests.some((path) => path.startsWith('/src/'))).toBe(false)
  })

  test(`built ${format}: SVG paint URL tokens preserve native pixels and query identities`, async ({
    page,
  }, testInfo) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.exposeFunction('paintTokenNativePNG', async (id: string) =>
      (
        await page
          .locator('#' + id)
          .screenshot({ scale: 'css', animations: 'allow' })
      ).toString('base64'),
    )
    await page.exposeFunction(
      'paintTokenRecord',
      async (record: { mode: string }) => {
        await testInfo.attach('svg-paint-url-tokens-' + record.mode, {
          body: Buffer.from(JSON.stringify(record)),
          contentType: 'application/json',
        })
      },
    )
    const result = await page.evaluate(async (entry) => {
      const fixtureURL = '/test/browser/fixtures/svg-paint-url-tokens.mjs'
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      const esmURL = '/es/index.js'
      const api =
        entry === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const bridge = window as typeof window & {
        paintTokenNativePNG: (id: string) => Promise<string>
        paintTokenRecord: (record: object) => Promise<void>
      }
      const results = []
      for (
        let index = 0;
        index < fixture.svgPaintURLTokenCases.length;
        index += 1
      ) {
        const mode = fixture.svgPaintURLTokenCases[index]
        // Each fixture checks real screenshot RGBA and cleans its renderer/DOM.
        // eslint-disable-next-line no-await-in-loop
        const measured = await fixture.checkSVGPaintURLTokens(
          api,
          mode,
          async (id: string) => {
            const image = new Image()
            image.src =
              'data:image/png;base64,' + (await bridge.paintTokenNativePNG(id))
            await image.decode()
            const canvas = document.createElement('canvas')
            canvas.width = image.width
            canvas.height = image.height
            canvas.getContext('2d')!.drawImage(image, 0, 0)
            return canvas
              .getContext('2d')!
              .getImageData(0, 0, canvas.width, canvas.height)
          },
          (record: object) => bridge.paintTokenRecord(record),
        )
        results.push(measured)
      }
      return results
    }, format)
    expect(result).toHaveLength(12)
    expect(
      result.every(
        (item) =>
          item.fullPixelMatch &&
          item.sourceUnchanged &&
          item.queryIdentitiesPreserved,
      ),
    ).toBe(true)
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  test(`built ${format} keeps cssText border callback order`, async ({
    page,
  }, testInfo) => {
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    let nativeIndex = 0
    await page.exposeFunction('readCSSTextNative', async (id: string) => {
      const png = await page.locator('#' + id).screenshot({ scale: 'css' })
      await testInfo.attach(`cssText-native-${nativeIndex++}.png`, {
        body: png,
        contentType: 'image/png',
      })
      return png.toString('base64')
    })
    const result = await page.evaluate(async (format) => {
      const esmURL = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/css-text-copy-order.mjs'
      const browser = window as typeof window & {
        htmlToImage?: unknown
        readCSSTextNative: (id: string) => Promise<string>
      }
      const api =
        format === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : browser.htmlToImage
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      return fixture.checkCSSTextBorderOrder(api, async (id: string) => {
        const image = new Image()
        image.src =
          'data:image/png;base64,' + (await browser.readCSSTextNative(id))
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        const context = canvas.getContext('2d')!
        context.drawImage(image, 0, 0)
        return context.getImageData(0, 0, canvas.width, canvas.height)
      })
    }, format)
    await testInfo.attach('cssText-border-result.json', {
      body: Buffer.from(JSON.stringify({ format, result, requests })),
      contentType: 'application/json',
    })
    expect(result.observed).toEqual({
      calls: 1,
      borderPriority: 'important',
      borderWidth: '4px',
      backgroundPriority: 'important',
      opacityPriority: 'important',
      afterBorderWidth: '0px',
      afterBorderPriority: '',
      afterBackgroundPriority: '',
    })
    expect(result.cssTextReads).toBeGreaterThan(0)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.differentChannels).toBe(0)
    expect(result.cleaned).toBe(true)
    expect(result.getComputedStyleRestored).toBe(true)
    const endpoint =
      format === 'ESM' ? '/es/index.js' : '/dist/html-to-image.js'
    expect(requests.some((url) => new URL(url).pathname === endpoint)).toBe(
      true,
    )
    expect(
      requests.some((url) => new URL(url).pathname.startsWith('/src/')),
    ).toBe(false)
  })
})

;(['esm', 'umd'] as const).forEach((format) => {
  test(`built ${format.toUpperCase()} freezes CSS animation poses and preserves callback timing`, async ({
    page,
  }) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'umd')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.exposeFunction('animationNativePNG', async (id: string) =>
      (
        await page
          .locator('#' + id)
          .screenshot({ scale: 'css', animations: 'allow' })
      ).toString('base64'),
    )
    const results = await page.evaluate(async (bundleFormat) => {
      const fixtureURL = '/test/browser/fixtures/css-animation-snapshots.mjs'
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      const esmURL = '/es/index.js'
      const api =
        bundleFormat === 'esm'
          ? await import(/* @vite-ignore */ esmURL)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const rows = []
      for (let index = 0; index < fixture.animationCases.length; index += 1) {
        rows.push(
          // eslint-disable-next-line no-await-in-loop
          await fixture.checkCSSAnimationSnapshot(
            api,
            fixture.animationCases[index],
            async (id: string) => {
              const data = await (
                window as typeof window & {
                  animationNativePNG: (id: string) => Promise<string>
                }
              ).animationNativePNG(id)
              const image = new Image()
              image.src = 'data:image/png;base64,' + data
              await image.decode()
              const canvas = document.createElement('canvas')
              canvas.width = image.naturalWidth
              canvas.height = image.naturalHeight
              canvas.getContext('2d')!.drawImage(image, 0, 0)
              return canvas
                .getContext('2d')!
                .getImageData(0, 0, canvas.width, canvas.height)
            },
          ),
        )
      }
      return rows
    }, format)
    expect(results).toHaveLength(14)
    results.forEach((row) =>
      expect(row).toEqual({
        mode: row.mode,
        differentChannels: 0,
        sourceUnchanged: true,
        hrefsUnchanged: true,
        sourceStylesRetained: true,
      }),
    )
  })
  test(`built ${format.toUpperCase()} image resources preserve mask alpha and reset-only values`, async ({
    page,
    browserName,
  }, testInfo) => {
    await page.goto('/test/browser/umd.html')
    if (format === 'umd')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.exposeFunction('maskLonghandNative', async (id: string) =>
      (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
        'base64',
      ),
    )
    const results = await page.evaluate(
      async ({ format, browserName }) => {
        const fixtureURL = '/test/browser/fixtures/mask-longhands.mjs'
        const fixture = await import(/* @vite-ignore */ fixtureURL)
        const esmURL = '/es/index.js'
        const bridge = window as typeof window & {
          htmlToImage: typeof import('../../src')
          maskLonghandNative: (id: string) => Promise<string>
        }
        const api =
          format === 'esm'
            ? await import(/* @vite-ignore */ esmURL)
            : bridge.htmlToImage
        const readNative = async (id: string) => {
          const image = new Image()
          image.src =
            'data:image/png;base64,' + (await bridge.maskLonghandNative(id))
          await image.decode()
          const canvas = document.createElement('canvas')
          canvas.width = image.width
          canvas.height = image.height
          canvas.getContext('2d')!.drawImage(image, 0, 0)
          return canvas
            .getContext('2d')!
            .getImageData(0, 0, image.width, image.height)
        }
        const modes = [
          'mask-image-url',
          ...fixture.pendingImageModes,
          ...(browserName === 'webkit'
            ? [
                'gradient-border',
                'gradient-border-alias',
                'background-image-url-border',
                'mask-border-url',
                'gradient-border-child-animation',
                'gradient-border-child-animation-mask',
                ...fixture.pendingMaskBorderModes,
              ]
            : []),
        ]
        const records = []
        for (let index = 0; index < modes.length; index += 1) {
          // eslint-disable-next-line no-await-in-loop
          const record = await fixture.checkMaskLonghands(
            api,
            modes[index],
            readNative,
          )
          records.push(record)
        }
        return records
      },
      { format, browserName },
    )
    await testInfo.attach('mask-longhand-results.json', {
      body: Buffer.from(JSON.stringify(results)),
      contentType: 'application/json',
    })
    expect(results.length).toBe(browserName === 'webkit' ? 13 : 5)
    results.forEach((result) => {
      expect(result.nativeLeft).toEqual([255, 0, 0, 255])
      expect(result.nativeRight).toEqual([0, 255, 0, 255])
      expect(result.differentChannels).toBe(0)
      expect(result.alphaDifferentPixels).toBe(0)
      expect(result.sourceUnchanged).toBe(true)
      expect(result.embeddedURL).toBe(true)
      expect(result.originalURLRetained).toBe(false)
      expect(result.resourceCalls).toBe(
        result.mode.startsWith('gradient-border') ? 0 : 1,
      )
      if (result.mode === 'gradient-border-alias')
        expect(result.cssTextReads).toBeGreaterThan(0)
      if (result.mode.startsWith('gradient-border-child-animation')) {
        expect(result.animationTime).toBe(500)
        expect(result.animationPlayState).toBe('paused')
        expect(result.frozenAnimation).toBe(true)
        expect(result.nativePoseInside).toEqual([0, 0, 255, 255])
        expect(result.nativePoseRight).toEqual(
          result.mode.endsWith('-mask') ? [255, 0, 0, 255] : [0, 0, 255, 255],
        )
      }
    })
  })
})

;[1, 3].forEach((pixelRatio) => {
  test.describe(`private inset bands DPR${pixelRatio}`, () => {
    test.use({ deviceScaleFactor: pixelRatio })
    ;(['ESM', 'UMD'] as const).forEach((format) => {
      test(`built ${format} inset-shadow solid bands at DPR${pixelRatio}`, async ({
        page,
      }, testInfo) => {
        const requests: string[] = []
        page.on('request', (request) => requests.push(request.url()))
        await page.goto('/test/browser/umd.html')
        if (format === 'UMD')
          await page.addScriptTag({ url: '/dist/html-to-image.js' })
        await page.exposeFunction('readInsetNative', async (id: string) =>
          (
            await page.locator('#' + id).screenshot({ scale: 'device' })
          ).toString('base64'),
        )
        const result = await page.evaluate(
          async ({ format, pixelRatio }) => {
            const endpoint = '/es/index.js'
            const fixtureURL =
              '/test/browser/fixtures/inset-shadow-snapshot.mjs'
            const bridge = window as typeof window & {
              htmlToImage: typeof import('../../src')
              readInsetNative: (id: string) => Promise<string>
            }
            const api =
              format === 'ESM'
                ? await import(/* @vite-ignore */ endpoint)
                : bridge.htmlToImage
            const fixture = await import(/* @vite-ignore */ fixtureURL)
            const readNative = async (id: string) => {
              const image = new Image()
              image.src =
                'data:image/png;base64,' + (await bridge.readInsetNative(id))
              await image.decode()
              const canvas = document.createElement('canvas')
              canvas.width = image.naturalWidth
              canvas.height = image.naturalHeight
              const context = canvas.getContext('2d')!
              context.drawImage(image, 0, 0)
              return context.getImageData(0, 0, canvas.width, canvas.height)
            }
            const rows = [],
              fallbacks = []
            const cases = [
              'native-padding-shadow',
              'overlap-auto',
              'overlap-positive',
              'signed-order',
              'retry',
            ]
            for (let index = 0; index < cases.length; index += 1) {
              // eslint-disable-next-line no-await-in-loop
              const row = await fixture.checkInsetShadowSnapshot(
                api,
                cases[index],
                readNative,
                pixelRatio,
              )
              rows.push(row)
            }
            const unsupported = [
              'fractional-ratio',
              'larger-integer-ratio',
              'nonuniform',
            ]
            for (let index = 0; index < unsupported.length; index += 1) {
              // eslint-disable-next-line no-await-in-loop
              const fallback = await fixture.checkUnsupportedInsetRasterSource(
                api,
                unsupported[index],
              )
              fallbacks.push(fallback)
            }
            return { rows, fallbacks }
          },
          { format, pixelRatio },
        )
        expect(result.rows).toHaveLength(5)
        result.rows.forEach((row) => {
          expect(row.differentChannels).toBe(0)
          expect(row.dimensions).toEqual(row.nativeDimensions)
          expect(row.dimensions).toEqual([40 * pixelRatio, 40 * pixelRatio])
          expect(row.pixelRatio).toBe(pixelRatio)
          expect(row.devicePixelRatio).toBe(pixelRatio)
          expect(
            row.sourceUnchanged &&
              row.publicSVGUnchanged &&
              row.publicRetainsShadow,
          ).toBe(true)
          expect(row.privateRemovesShadow || row.privateSourceUnchanged).toBe(
            true,
          )
          expect(row.originalChildrenUnchanged && row.secondReadUsesCache).toBe(
            true,
          )
          expect(row.imageDraws).toBe(row.attempts)
          expect(row.imageLoads).toBe(row.attempts)
        })
        result.fallbacks.forEach((row) =>
          expect(
            row.sourceUnchanged &&
              row.publicSVGUnchanged &&
              row.privateSourceUnchanged,
          ).toBe(true),
        )
        expect(
          requests.some(
            (url) =>
              new URL(url).pathname ===
              (format === 'ESM' ? '/es/index.js' : '/dist/html-to-image.js'),
          ),
        ).toBe(true)
        expect(
          requests.some((url) => new URL(url).pathname.startsWith('/src/')),
        ).toBe(false)
        await testInfo.attach('inset-shadow-native-results.json', {
          body: Buffer.from(JSON.stringify({ format, pixelRatio, ...result })),
          contentType: 'application/json',
        })
      })
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  test(`built ${format} nested iframe shadow font ignores an adopted stylesheet iterator`, async ({
    page,
  }, testInfo) => {
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const result = await page.evaluate(async (format) => {
      const fixtureURL = '/test/browser/fixtures/iframe-fonts.mjs'
      const { checkNestedIframeShadowFont } = await import(
        /* @vite-ignore */ fixtureURL
      )
      const esmURL = '/es/index.js'
      const scope = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        format === 'ESM'
          ? await import(/* @vite-ignore */ esmURL)
          : scope.htmlToImage
      return checkNestedIframeShadowFont(api)
    }, format)
    expect(result).toEqual({
      fontEmbedded: true,
      iteratorCalls: 0,
      dimensions: [20, 20],
      leftPixel: '255,255,255,255',
      rightPixel: '0,0,255,255',
      sourceUnchanged: true,
    })
    const endpoint =
      format === 'ESM' ? '/es/index.js' : '/dist/html-to-image.js'
    expect(requests.some((url) => new URL(url).pathname === endpoint)).toBe(
      true,
    )
    expect(
      requests.some((url) => new URL(url).pathname.startsWith('/src/')),
    ).toBe(false)
    await testInfo.attach('nested-iframe-shadow-font.json', {
      body: Buffer.from(JSON.stringify({ format, result, requests })),
      contentType: 'application/json',
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  ;[
    'physical',
    'logical-then-physical',
    'with-reset',
    'with-mask-border',
  ].forEach((mode) => {
    test(`built ${format} preserves cloned inset order: ${mode}`, async ({
      page,
      browserName,
    }) => {
      test.skip(mode === 'with-mask-border' && browserName !== 'webkit')
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      const result = await page.evaluate(
        async ({ format, mode }) => {
          const fixtureURL = '/test/browser/fixtures/inset-serialization.mjs'
          const { checkInsetSerialization } = await import(
            /* @vite-ignore */ fixtureURL
          )
          const esmURL = '/es/index.js'
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
          }
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ esmURL)
              : browser.htmlToImage
          return checkInsetSerialization(api, mode)
        },
        { format, mode },
      )
      expect(result).toEqual({
        dimensions: [40, 40],
        differentChannels: 0,
        sourceUnchanged: true,
      })
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  test(`built ${format} preserves nested auto sizing with a collapsed margin`, async ({
    page,
  }) => {
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    const results = await page.evaluate(async (format) => {
      const endpoint = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/nested-block-size.mjs'
      const { checkNestedBlockSize, nestedBlockSizeModes } = await import(
        /* @vite-ignore */ fixtureURL
      )
      const bridge = window as typeof window & {
        htmlToImage: typeof import('../../src')
      }
      const api =
        format === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : bridge.htmlToImage
      const results = []
      for (let i = 0; i < nestedBlockSizeModes.length; i += 1) {
        const mode = nestedBlockSizeModes[i]
        // Each mode mounts the same DOM IDs, so their captures must be serial.
        // eslint-disable-next-line no-await-in-loop
        const result = await checkNestedBlockSize(api, mode)
        results.push({ mode, ...result })
      }
      return results
    }, format)
    expect(results).toHaveLength(29)
    results.forEach((result) => {
      expect.soft(result.redRows, result.mode).toEqual(result.expectedRows)
      expect(result.sourceUnchanged).toBe(true)
      expect(result.sourceOffset).toBe(35)
    })
    const endpoint =
      format === 'ESM' ? '/es/index.js' : '/dist/html-to-image.js'
    expect(requests.some((url) => new URL(url).pathname === endpoint)).toBe(
      true,
    )
    expect(
      requests.some((url) => new URL(url).pathname.startsWith('/src/')),
    ).toBe(false)
  })

  ;(
    ['issue', 'nested', 'stripes', 'linear-root', 'linear-nested'] as const
  ).forEach((kind) => {
    test(`built ${format} gradient matches native pixels (${kind})`, async ({
      page,
    }) => {
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction('readGradientSource', async (id: string) =>
        (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
          'base64',
        ),
      )
      const result = await page.evaluate(
        async ({ format, kind }) => {
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readGradientSource: (id: string) => Promise<string>
          }
          const endpoint = '/es/index.js'
          const fixtureURL = '/test/browser/fixtures/repeating-gradient.mjs'
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : browser.htmlToImage
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          return fixture.checkRepeatingGradient(
            api,
            kind,
            browser.readGradientSource,
          )
        },
        { format, kind },
      )
      expect(result).toEqual({
        dimensions: [240, 120],
        nativeDimensions: [240, 120],
        differentChannels: 0,
        alphaAtCorner: kind === 'issue' || kind === 'linear-root' ? 255 : 0,
        alphaAtCenter: 255,
        returnedCanvasCanClear: true,
        sourceUnchanged: true,
        svgUnchanged: true,
        svgHasGradient: true,
        sharedRasterUntouched: true,
      })
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  ;(['video', 'logical'] as const).forEach((mode) => {
    test(`built ${format} preserves rounded media corners (${mode})`, async ({
      page,
    }) => {
      await page.route(
        /\/test\/browser\/video-corner\.(webm|mp4)$/,
        async (route) => {
          const extension = route.request().url().split('.').pop()
          await route.fulfill({
            body: await readFile(`test/resources/video/flower.${extension}`),
            contentType: `video/${extension}`,
          })
        },
      )
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction('readCornerSource', async (id: string) =>
        (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
          'base64',
        ),
      )
      const result = await page.evaluate(
        async ({ format, mode }) => {
          const endpoint = '/es/index.js'
          const fixtureURL = '/test/browser/fixtures/corner-style.mjs'
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readCornerSource: (id: string) => Promise<string>
          }
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : browser.htmlToImage
          const { checkCornerStyle } = await import(
            /* @vite-ignore */ fixtureURL
          )
          return checkCornerStyle(
            api,
            mode,
            '/test/browser/video-corner',
            browser.readCornerSource,
          )
        },
        { format, mode },
      )
      const dimensions = mode === 'video' ? [198, 132] : [48, 48]
      expect(result).toEqual({
        sourceUnchanged: true,
        dimensions,
        nativeDimensions: dimensions,
        nativeCenterCovered: true,
        nativeCornerClipped: true,
        centerBandMasked: mode === 'logical',
        differentSamples: 0,
        priority: mode === 'video' ? '' : 'important',
      })
    })
  })

  test(`built ${format} preserves the fractional video capture root`, async ({
    page,
  }) => {
    await page.route(
      /\/test\/browser\/video-root-size\.(webm|mp4)$/,
      async (route) => {
        const extension = route.request().url().split('.').pop()
        await route.fulfill({
          body: await readFile(`test/resources/video/flower.${extension}`),
          contentType: `video/${extension}`,
        })
      },
    )
    await page.goto('/test/browser/umd.html')
    if (format === 'UMD')
      await page.addScriptTag({ url: '/dist/html-to-image.js' })
    await page.evaluate(async (format) => {
      const endpoint = '/es/index.js'
      const fixtureURL = '/test/browser/fixtures/video-root-size.mjs'
      const api =
        format === 'ESM'
          ? await import(/* @vite-ignore */ endpoint)
          : (
              window as typeof window & {
                htmlToImage: typeof import('../../src')
              }
            ).htmlToImage
      const fixture = await import(/* @vite-ignore */ fixtureURL)
      await fixture.checkVideoRootSize(api, '/test/browser/video-root-size')
    }, format)
  })

  ;(['playback', 'preroll'] as const).forEach((group) => {
    test(`built ${format} captures visible video from srcObject (${group})`, async ({
      page,
      browserName,
    }) => {
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction('readLiveVideo', async (id: string) =>
        (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
          'base64',
        ),
      )
      const result = await page.evaluate(
        async ({ format, group }) => {
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readLiveVideo: (id: string) => Promise<string>
          }
          const endpoint = '/es/index.js'
          const fixtureURL = '/test/browser/fixtures/live-video.mjs'
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : browser.htmlToImage
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          return fixture.checkLiveVideo(
            api.toImageData,
            group,
            browser.readLiveVideo,
          )
        },
        { format, group },
      )
      if (result.nativeUnavailable) {
        test.skip(browserName === 'webkit', result.nativeUnavailable)
        throw Error(result.nativeUnavailable)
      }
      expect(result.frames.map(({ mode }: { mode: string }) => mode)).toEqual(
        group === 'preroll'
          ? ['paused-before-play']
          : ['active', 'active-poster', 'paused-after-play'],
      )
      result.frames.forEach(
        (frame: { decoded: boolean; differentChannels: number }) => {
          expect(frame).toMatchObject({
            nativeSize: [124, 104],
            exportSize: [124, 104],
            sourceUnchanged: true,
            differentChannelsOutsideInterpolation: 0,
          })
          if (group === 'playback') expect(frame.decoded).toBe(true)
          if (browserName !== 'webkit' || group === 'preroll')
            expect(frame.differentChannels).toBe(0)
        },
      )
    })
  })
})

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

;(['ESM', 'UMD'] as const).forEach((format) => {
  documentViewportCases.forEach((kind) => {
    test(`built ${format} document viewport ${kind} preserves scroll position and paint`, async ({
      page,
      browserName,
    }) => {
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction('readViewportNative', async (id: string) =>
        (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
          'base64',
        ),
      )
      const result = await page.evaluate(
        async ({ format, kind }) => {
          const endpoint = '/es/index.js'
          const fixtureURL =
            '/test/browser/fixtures/document-viewport-scroll.mjs'
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readViewportNative: (id: string) => Promise<string>
          }
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : browser.htmlToImage
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          return fixture.checkDocumentViewportScroll(
            api,
            async (id: string) =>
              fixture.readViewportScreenshot(
                await browser.readViewportNative(id),
              ),
            kind,
          )
        },
        { format, kind },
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
        expect(result.viewportScrollWidth[1]).toBe(
          result.viewportScrollWidth[0],
        )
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
        if (browserName === 'chromium')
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
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  const cases: {
    gutter: string
    direction: string
    verticalOverflow: boolean
    bodyOverflow: boolean
    horizontalOverflow?: boolean
    oppositeBodyDirection?: boolean
  }[] = [
    ...['ltr', 'rtl'].flatMap((direction) =>
      ['auto', 'stable', 'stable both-edges'].flatMap((gutter) => [
        { gutter, direction, verticalOverflow: false, bodyOverflow: false },
        { gutter, direction, verticalOverflow: true, bodyOverflow: false },
      ]),
    ),
    ...['ltr', 'rtl'].flatMap((direction) => [
      {
        gutter: 'stable both-edges',
        direction,
        verticalOverflow: true,
        bodyOverflow: true,
      },
      ...['stable', 'stable both-edges'].map((gutter) => ({
        gutter,
        direction,
        verticalOverflow: false,
        bodyOverflow: true,
      })),
    ]),
    ...['ltr', 'rtl'].flatMap((direction) =>
      ['stable', 'stable both-edges'].flatMap((gutter) =>
        [false, true].map((oppositeBodyDirection) => ({
          gutter,
          direction,
          verticalOverflow: true,
          horizontalOverflow: false,
          bodyOverflow: direction === (oppositeBodyDirection ? 'ltr' : 'rtl'),
          oppositeBodyDirection,
        })),
      ),
    ),
    ...['ltr', 'rtl'].flatMap((direction) =>
      [
        { gutter: 'stable' },
        { gutter: 'stable both-edges' },
        { gutter: 'stable', horizontalOverflow: false },
        {
          gutter: 'stable',
          verticalOverflow: true,
          bodyOverflow: direction === 'rtl',
        },
        {
          gutter: 'stable both-edges',
          verticalOverflow: true,
          bodyOverflow: direction === 'rtl',
        },
      ].map((variant) => ({
        direction,
        verticalOverflow: false,
        bodyOverflow: false,
        oppositeBodyDirection: true,
        ...variant,
      })),
    ),
  ]
  cases.forEach((viewport) => {
    const {
      gutter,
      direction,
      verticalOverflow,
      bodyOverflow,
      horizontalOverflow = true,
      oppositeBodyDirection = false,
    } = viewport
    test(`built ${format} top-level ${direction} viewport with ${gutter} gutter and vertical overflow ${verticalOverflow}${bodyOverflow ? ' from body' : ''}${horizontalOverflow ? '' : ' without horizontal overflow'}${oppositeBodyDirection ? ' and opposite body direction' : ''}`, async ({
      page,
      browserName,
    }) => {
      const webKitGutter =
        browserName === 'webkit' &&
        (gutter === 'stable' ||
          gutter === 'stable both-edges' ||
          !verticalOverflow)
      const chromiumGutter =
        browserName === 'chromium' &&
        horizontalOverflow &&
        !oppositeBodyDirection &&
        (verticalOverflow || !bodyOverflow)
      test.skip(
        !webKitGutter && !chromiumGutter,
        'Top-level scrollbar geometry',
      )
      const fixtureURL =
        '/test/browser/fixtures/top-level-document-viewport.mjs'
      await page.goto('/test/browser/umd.html')
      if (webKitGutter)
        test.skip(
          !(await page.evaluate(
            () =>
              navigator.platform.startsWith('Mac') &&
              navigator.userAgent.includes('Version/27.2 '),
          )),
          'WebKit 27.2 macOS viewport geometry',
        )
      await page.setViewportSize({ width: 240, height: 120 })
      const markup = await page.evaluate(
        async ({
          fixtureURL,
          gutter,
          direction,
          verticalOverflow,
          bodyOverflow,
          horizontalOverflow,
          oppositeBodyDirection,
        }) => {
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          return fixture.topLevelViewportMarkup(
            gutter,
            verticalOverflow,
            direction,
            false,
            bodyOverflow,
            horizontalOverflow,
            oppositeBodyDirection,
          )
        },
        {
          fixtureURL,
          gutter,
          direction,
          verticalOverflow,
          bodyOverflow,
          horizontalOverflow,
          oppositeBodyDirection,
        },
      )
      await page.setContent(markup)
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.evaluate(
        async ({ fixtureURL, verticalOverflow, horizontalOverflow }) => {
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          await fixture.scrollTopLevelViewport(
            window,
            verticalOverflow,
            false,
            horizontalOverflow,
          )
        },
        { fixtureURL, verticalOverflow, horizontalOverflow },
      )
      const png = (
        await page.screenshot({ scale: 'css', omitBackground: webKitGutter })
      ).toString('base64')
      const contentLeft =
        !verticalOverflow || (gutter === 'stable' && direction === 'ltr')
          ? 0
          : 10
      const result = await page.evaluate(
        async ({ fixtureURL, format, png, contentOnly }) => {
          const endpoint = '/es/index.js'
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : (
                  window as typeof window & {
                    htmlToImage: typeof import('../../src')
                  }
                ).htmlToImage
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          return fixture.compareTopLevelViewport(api, window, png, contentOnly)
        },
        {
          fixtureURL,
          format,
          png,
          contentOnly: webKitGutter ? contentLeft : false,
        },
      )
      expect(result).toEqual({
        size: [240, 120],
        differentChannels: 0,
        sourceUnchanged: true,
      })
    })
  })

  const unoccupied = ['ltr', 'rtl'].flatMap((direction) =>
    ['auto', 'stable', 'stable both-edges'].map((gutter) => ({
      direction,
      gutter,
    })),
  )
  unoccupied.forEach(({ direction, gutter }) => {
    test(`built ${format} ${direction} viewport with unoccupied ${gutter} gutter`, async ({
      page,
    }) => {
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction('readViewportNative', async (id: string) =>
        (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
          'base64',
        ),
      )
      const result = await page.evaluate(
        async ({ format, direction, gutter }) => {
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readViewportNative: (id: string) => Promise<string>
          }
          const endpoint = '/es/index.js'
          const fixtureURL =
            '/test/browser/fixtures/top-level-document-viewport.mjs'
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : browser.htmlToImage
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          return fixture.checkUnoccupiedViewport(
            api,
            browser.readViewportNative,
            direction,
            gutter,
          )
        },
        { format, direction, gutter },
      )
      expect(result).toEqual({
        size: [240, 120],
        differentChannels: 0,
        sourceUnchanged: true,
        callbackSize: ['173px', '91px'],
        callbackPriority: 'important',
      })
    })
  })
})

;(['ESM', 'UMD'] as const).forEach((format) => {
  ;(['core', 'review'] as const).forEach((group) => {
    const contract =
      group === 'core'
        ? 'color callbacks, explicit alpha and untouched descendants'
        : 'parent guards and callback rollback'
    test(`built ${format} nested margins preserve ${contract}`, async ({
      page,
    }, testInfo) => {
      const requests: string[] = []
      page.on('request', (request) => requests.push(request.url()))
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      await page.exposeFunction('__nestedMarginNativePNG', async (id: string) =>
        (await page.locator('#' + id).screenshot({ scale: 'css' })).toString(
          'base64',
        ),
      )
      const rows = await page.evaluate(
        async ({ entry, group }) => {
          const fixtureURL =
              '/test/browser/fixtures/root-margin-nesting-contracts.mjs',
            entryURL = '/es/index.js'
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          const api =
            entry === 'ESM'
              ? await import(/* @vite-ignore */ entryURL)
              : (window as any).htmlToImage
          const cases = fixture.rootMarginNestingCases.filter(
            (item: { review?: boolean }) =>
              !!item.review === (group === 'review'),
          )
          const results = []
          for (let index = 0; index < cases.length; index++) {
            results.push(
              // eslint-disable-next-line no-await-in-loop
              await fixture.checkRootMarginNesting(
                api,
                cases[index].kind,
                (window as any).__nestedMarginNativePNG,
              ),
            )
          }
          return results
        },
        { entry: format, group },
      )
      await testInfo.attach('nested-margin-contracts.json', {
        body: Buffer.from(JSON.stringify({ format, rows, requests })),
        contentType: 'application/json',
      })
      expect(rows).toHaveLength(group === 'core' ? 13 : 2)
      rows.forEach((row) => {
        expect(row.differentChannels, row.kind).toBe(0)
        expect(row.alphaDifferentPixels, row.kind).toBe(0)
        expect(row.sourceUnchanged, row.kind).toBe(true)
        expect(row.legacyStylesRetained, row.kind).toBe(true)
        expect(row.privateInstalled, row.kind).toBe(
          !row.kind.startsWith('unknown-'),
        )
      })
      const endpoint =
        format === 'ESM' ? '/es/index.js' : '/dist/html-to-image.js'
      expect(requests.some((url) => new URL(url).pathname === endpoint)).toBe(
        true,
      )
      expect(
        requests.some((url) => new URL(url).pathname.startsWith('/src/')),
      ).toBe(false)
    })
  })
})

test.describe('Aligned SVG pattern edges at DPR2', () => {
  test.use({ deviceScaleFactor: 2 })
  ;(['ESM', 'UMD'] as const).forEach((format) => {
    test(
      'built ' + format + ' preserves native SVG pattern shape edges',
      async ({ page, browserName }) => {
        await page.goto('/test/browser/umd.html')
        await page.locator('#capture').evaluate((node) => node.remove())
        if (format === 'UMD')
          await page.addScriptTag({ url: '/dist/html-to-image.js' })
        await page.exposeFunction(
          'readNativePatternShape',
          async (id: string) =>
            (
              await page.locator('#' + id).screenshot({ scale: 'device' })
            ).toString('base64'),
        )
        const result = await page.evaluate(async (format) => {
          const browser = window as typeof window & {
            htmlToImage: typeof import('../../src')
            readNativePatternShape: (id: string) => Promise<string>
          }
          const endpoint = '/es/index.js'
          const fixtureURL = '/test/browser/fixtures/svg-pattern-shapes.mjs'
          const api =
            format === 'ESM'
              ? await import(/* @vite-ignore */ endpoint)
              : browser.htmlToImage
          const fixture = await import(/* @vite-ignore */ fixtureURL)
          return fixture.checkSVGPatternShapePixels(api, async (id: string) => {
            const image = new Image()
            image.src =
              'data:image/png;base64,' +
              (await browser.readNativePatternShape(id))
            await image.decode()
            const canvas = document.createElement('canvas')
            canvas.width = image.naturalWidth
            canvas.height = image.naturalHeight
            const context = canvas.getContext('2d')!
            context.drawImage(image, 0, 0)
            return context.getImageData(0, 0, canvas.width, canvas.height)
          })
        }, format)
        const desktop =
          browserName === 'webkit' && process.platform === 'darwin'
        if (desktop) {
          expect(result.cssTransformScaleViewport).toEqual({
            readback: true,
            differentChannels: 0,
          })
        }
        expect(result).toMatchObject({
          dimensions: [160, 40],
          nativeDimensions: [160, 40],
          originalPaint: true,
          positiveControl: true,
          overrides: true,
          exactRejection: true,
          selectedReadback: desktop,
          independentChildReadback: false,
          translatedChild: { readback: desktop },
          translatedChildAtAlignedOrigin: { readback: desktop },
          fractionalChildSize: { readback: desktop },
          viewBoxTranslation: { readback: desktop },
          viewBoxScale: { readback: desktop },
          viewBoxMeet: { readback: desktop },
          viewBoxDefaultMeet: { readback: desktop },
          viewBoxCornerMeet: { readback: desktop },
          viewBoxSlice: { readback: desktop },
          cssScaledViewport: { readback: desktop },
          cssTransformScaleViewport: { readback: desktop },
          translatedTransformViewport: { readback: false },
          arbitraryScale: { readback: false },
          textReadback: false,
          mixedReadback: false,
          unchanged: true,
        })
        if (desktop) {
          expect(result.differentChannels).toBe(0)
          expect(result.translatedChild.differentChannels).toBe(0)
          expect(result.translatedChildAtAlignedOrigin.differentChannels).toBe(
            0,
          )
          expect(result.fractionalChildSize.differentChannels).toBe(0)
          expect(result.viewBoxTranslation.differentChannels).toBe(0)
          expect(result.viewBoxScale.differentChannels).toBe(0)
          expect(result.viewBoxMeet.differentChannels).toBe(0)
          expect(result.viewBoxDefaultMeet.differentChannels).toBe(0)
          expect(result.viewBoxCornerMeet.differentChannels).toBe(0)
          expect(result.viewBoxSlice.differentChannels).toBe(0)
          expect(result.cssScaledViewport.differentChannels).toBe(0)
        }
        expect(result.fractional).toHaveLength(2)
        result.fractional.forEach(
          (row: {
            readback: boolean
            publicStable: boolean
            differentChannels: number
          }) => {
            if (desktop) expect(row.differentChannels).toBe(0)
            expect(row).toMatchObject({ readback: desktop, publicStable: true })
          },
        )
      },
    )
  })
})

test.describe('Frozen canvas regions', () => {
  ;(['ESM', 'UMD'] as const).forEach((format) => {
    test(`built ${format} exports independently writable region canvases`, async ({
      page,
    }, testInfo) => {
      await page.goto('/test/browser/umd.html')
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      const result = await page.evaluate(async (format) => {
        const browser = window as typeof window & {
          htmlToImage: typeof import('../../src')
        }
        const endpoint = '/es/index.js'
        const fixtureURL = '/test/browser/fixtures/capture-region.mjs'
        const api =
          format === 'ESM'
            ? await import(/* @vite-ignore */ endpoint)
            : browser.htmlToImage
        const {
          checkBorderShapeRegion,
          checkDecimalRegions,
          checkMixedRegion,
          checkOriginalRegions,
          checkResizeRegion,
        } = await import(/* @vite-ignore */ fixtureURL)
        return {
          resize: await checkResizeRegion(api, 'both'),
          shaped: await checkBorderShapeRegion(api, 'row'),
          decimal: await checkDecimalRegions(api, 1.25),
          mixed: await checkMixedRegion(api),
          original: await checkOriginalRegions(api),
        }
      }, format)
      expect(result.resize).toEqual({ requiresFull: true, differences: 0 })
      expect(result.shaped).toBe(true)
      expect(result.decimal).toEqual({
        matches: [true, true, true, true, true, true, true],
        narrow: [1, 1],
        over: 2,
      })
      expect(result.mixed).toMatchObject({
        size: [122, 21],
        cssSize: ['60.5px', '10.125px'],
        fullUnchanged: true,
        independent: true,
        frozenUnchanged: true,
      })
      expect(result.mixed.maximumDifference).toBeLessThanOrEqual(
        testInfo.project.name === 'webkit' ? 5 : 0,
      )
      expect(result.mixed.secondDifferences).toBe(
        result.mixed.firstDifferences,
      )
      expect(result.original.captureSize).toEqual([1024, 18000])
      expect(result.original.contexts).toEqual([
        [1024, 500],
        [1024, 500],
      ])
      expect(result.original.decodes).toBe(0)
      expect(result.original.regionRequiresFullRaster).toBe(false)
      expect(result.original.regionOutputs).toEqual(
        [16384, 17476].map((y) => ({
          kind: 'region',
          width: 1024,
          height: 500,
          region: { x: 0, y, width: 1024, height: 500 },
          requiresFullRaster: false,
        })),
      )
      expect(
        result.original.sourceUnchanged && result.original.frozenUnchanged,
      ).toBe(true)
      expect(
        result.original.tiles.map(
          (tile: { analyticalDifferences: number }) =>
            tile.analyticalDifferences,
        ),
      ).toEqual([0, 0])
    })
  })
})

test.describe('Frozen flow canvas regions at DPR1', () => {
  test.use({ deviceScaleFactor: 1 })

  ;(['ESM', 'UMD'] as const).forEach((format) => {
    test('built ' + format + ' preserves native flow regions', async ({
      page,
    }, testInfo) => {
      const inset = 16
      const viewport = { width: 1024 + 2 * inset, height: 500 + 2 * inset }
      await page.setViewportSize(viewport)
      await page.goto('/test/browser/umd.html')
      const nativeSnapshots: Buffer[] = []
      await page.exposeFunction('readNativeFlowRegion', async () => {
        const image = await page.screenshot({ scale: 'device' })
        nativeSnapshots.push(image)
        return image.toString('base64')
      })
      if (format === 'UMD')
        await page.addScriptTag({ url: '/dist/html-to-image.js' })
      const result = await page.evaluate(async ({ format, inset, viewport }) => {
        const browser = window as typeof window & {
          htmlToImage: typeof import('../../src')
          readNativeFlowRegion: () => Promise<string>
        }
        const endpoint = '/es/index.js'
        const fixtureURL = '/test/browser/fixtures/capture-region.mjs'
        const api =
          format === 'ESM'
            ? await import(/* @vite-ignore */ endpoint)
            : browser.htmlToImage
        const { checkOriginalRegions } = await import(
          /* @vite-ignore */ fixtureURL
        )
        document.querySelector('#capture')?.remove()
        // Sample a complete tile inside the viewport's edges.
        document.body.style.margin = inset + 'px'
        return checkOriginalRegions(
          api,
          async () => {
            const image = new Image()
            image.src =
              'data:image/png;base64,' + (await browser.readNativeFlowRegion())
            await image.decode()
            if (
              image.naturalWidth !== viewport.width ||
              image.naturalHeight !== viewport.height
            )
              throw new Error('Expected native pixels at the capture DPR')
            const canvas = document.createElement('canvas')
            canvas.width = 1024
            canvas.height = 500
            const context = canvas.getContext('2d')!
            context.drawImage(image, -inset, -inset)
            return context.getImageData(0, 0, canvas.width, canvas.height)
          },
          'flow',
        )
      }, { format, inset, viewport })
      if (
        result.tiles.some(
          (tile: { nativeDifferences?: number }) => tile.nativeDifferences !== 0,
        )
      )
        await Promise.all(
          nativeSnapshots.map((image, index) =>
            testInfo.attach('native-flow-' + index + '.png', {
              body: image,
              contentType: 'image/png',
            }),
          ),
        )
      expect(result).toMatchObject({
        captureSize: [1024, 18000],
        contexts: [
          [1024, 500],
          [1024, 500],
        ],
        decodes: 0,
        regionRequiresFullRaster: false,
        sourceUnchanged: true,
        frozenUnchanged: true,
        tiles: [16384, 17476].map((origin) => ({
          origin,
          size: [1024, 500],
          analyticalDifferences: 0,
          nativeDifferences: 0,
        })),
      })
    })
  })
})

test.describe('body background plate at DPR 2', () => {
  test.use({ deviceScaleFactor: 2 })
  ;(['UMD', 'ESM'] as const).forEach((format) => {
    test(`built ${format} preserves the body plate and frozen foreground`, async ({
      page,
      browserName,
    }) => {
      const run = async (version: null | '26.5.2' | '26.5.1') => {
        await page.goto('/test/browser/umd.html')
        if (version) {
          await page.evaluate((release) => {
            const agent =
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ' +
              'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/' +
              release +
              ' Safari/605.1.15'
            Object.defineProperties(navigator, {
              userAgent: { configurable: true, value: agent },
              vendor: { configurable: true, value: 'Apple Computer, Inc.' },
              platform: { configurable: true, value: 'MacIntel' },
            })
          }, version)
        }
        if (format === 'UMD')
          await page.addScriptTag({ url: '/dist/html-to-image.js' })
        return page.evaluate(
          async ({ format, version }) => {
            const path = '/test/browser/fixtures/body-plate.mjs'
            const helper = await import(/* @vite-ignore */ path)
            const esm = '/es/index.js'
            const api =
              format === 'ESM'
                ? await import(/* @vite-ignore */ esm)
                : (
                    window as typeof window & {
                      htmlToImage: typeof import('../../src')
                    }
                  ).htmlToImage
            if (window.devicePixelRatio !== 2) throw new Error('DPR 2 required')
            const modes: string[] = !version
              ? ['small']
              : version === '26.5.1'
                ? ['other-UA']
                : format === 'ESM'
                  ? ['private', 'png', 'jpeg', 'half', 'half-error']
                  : helper.policyCases
            const passed: string[] = []
            for (let i = 0; i < modes.length; i++) {
              // Instrument the current realm for one snapshot at a time.
              // eslint-disable-next-line no-await-in-loop
              passed.push(await helper.bodyPlateCase(api, modes[i]))
            }
            return passed
          },
          { format, version },
        )
      }
      expect(await run(null)).toEqual(['small'])
      if (browserName === 'webkit') {
        expect(await run('26.5.2')).toEqual(
          format === 'UMD'
            ? [
                'private',
                'png',
                'below',
                'misaligned',
                'filtered',
                'root-clip',
                'limit',
                'left',
                'rgba',
                'opaque',
                'injected',
                'font',
                'handler',
                'explicit',
                'private-error',
                'both-errors',
                'cancel',
                'jpeg',
                'half',
                'half-odd',
                'half-foreground',
                'half-fill',
                'half-error',
              ]
            : ['private', 'png', 'jpeg', 'half', 'half-error'],
        )
        if (format === 'UMD') expect(await run('26.5.1')).toEqual(['other-UA'])
      }
    })
  })
})
