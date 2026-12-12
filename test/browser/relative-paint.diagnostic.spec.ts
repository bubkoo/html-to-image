import { expect, test } from '@playwright/test'

;[
  'attribute-relative',
  'inline-relative',
  'absolute-self',
  'selector-attribute',
  'selector-inline',
  'attribute-override',
  'inline-override',
  'inline-important',
  'opaque-attribute',
  'opaque-inline',
  'external-smil',
  'cross-document-attribute-override',
  'cross-document-inline-override',
].forEach((kind) => {
  test(`built ESM relative paint base: ${kind}`, async ({ page }, testInfo) => {
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await page.goto('/test/browser/fixtures/svg-relative-paint/page.html')
    await page.exposeFunction('readRelativeNative', async (id: string) => {
      const png = await page.locator('#' + id).screenshot({ scale: 'css' })
      await testInfo.attach('relative-native.png', {
        body: png,
        contentType: 'image/png',
      })
      return png.toString('base64')
    })
    const result = await page.evaluate(async (kind) => {
      const apiURL = '/es/index.js',
        fixtureURL = '/test/browser/fixtures/svg-relative-paint.mjs'
      const api = await import(/* @vite-ignore */ apiURL),
        fixture = await import(/* @vite-ignore */ fixtureURL)
      const browser = window as typeof window & {
        readRelativeNative: (id: string) => Promise<string>
      }
      return fixture.checkRelativePaintBase(api, kind, async (id: string) => {
        const image = new Image()
        image.src =
          'data:image/png;base64,' + (await browser.readRelativeNative(id))
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        const context = canvas.getContext('2d')!
        context.drawImage(image, 0, 0)
        return context.getImageData(0, 0, canvas.width, canvas.height)
      })
    }, kind)
    console.warn(
      'relative-paint-before',
      JSON.stringify({
        project: testInfo.project.name,
        kind,
        nativeMode: result.nativeMode,
        actualColor: result.actualColor,
        differentChannels: result.differentChannels,
        measurement: result.measurement,
      }),
    )
    await testInfo.attach('relative-paint-result.json', {
      body: Buffer.from(JSON.stringify({ result, requests })),
      contentType: 'application/json',
    })
    expect(
      requests.some((url) => new URL(url).pathname === '/es/index.js'),
    ).toBe(true)
    expect(
      requests.some((url) => new URL(url).pathname.startsWith('/src/')),
    ).toBe(false)
    expect(result.sourceUnchanged).toBe(true)
    expect(result.differentChannels).toBe(0)
  })
})

test('native HTTP relative paint base capability probe', async ({
  page,
}, testInfo) => {
  await page.goto('/test/browser/fixtures/svg-relative-paint/page.html')
  await page.exposeFunction('readProbeNative', async (id: string) => {
    const png = await page.locator('#' + id).screenshot({ scale: 'css' })
    await testInfo.attach('relative-probe-native.png', {
      body: png,
      contentType: 'image/png',
    })
    return png.toString('base64')
  })
  const result = await page.evaluate(async () => {
    const fixtureURL = '/test/browser/fixtures/svg-relative-paint.mjs'
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const browser = window as typeof window & {
      readProbeNative: (id: string) => Promise<string>
    }
    return fixture.probeRelativePaintBase(async (id: string) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + (await browser.readProbeNative(id))
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      return context.getImageData(0, 0, canvas.width, canvas.height)
    })
  })
  console.warn(
    'relative-base-capability',
    JSON.stringify({ project: testInfo.project.name, ...result }),
  )
  await testInfo.attach('relative-base-probe.json', {
    body: Buffer.from(JSON.stringify(result)),
    contentType: 'application/json',
  })
  expect(['page', 'file']).toContain(result.nativeMode)
  expect(['page', 'file', 'unknown']).toContain(result.capability)
  expect(result.productionPolicyChanged).toBe(false)
})
