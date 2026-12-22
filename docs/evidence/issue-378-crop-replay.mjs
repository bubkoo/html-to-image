import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium, firefox, webkit } from 'playwright'

const [packageDirectory, fixtureDirectory, mode = 'matrix'] =
  process.argv.slice(2)
if (
  !packageDirectory ||
  !fixtureDirectory ||
  !['matrix', 'dense-svg', 'webkit-zoom'].includes(mode)
) {
  throw new Error(
    'Usage: node docs/evidence/issue-378-crop-replay.mjs <unpacked-package> <fixture-directory> [matrix|dense-svg|webkit-zoom]',
  )
}
const packagePath = resolve(packageDirectory)
const metadata = JSON.parse(
  await readFile(resolve(packagePath, 'package.json'), 'utf8'),
)
assert.equal(metadata.version, '2.2.5')
const directRaster = mode !== 'matrix'
const fixtures = directRaster ? ['BaORKBy'] : ['BaORKBy', 'ZEMKWmj', 'QWVvNzO']
const sourceHTML = await Promise.all(
  fixtures.map(async (id) => [
    id,
    await readFile(
      resolve(fixtureDirectory, 'paragraph-378-' + id + '.iframe.html'),
      'utf8',
    ),
  ]),
)

const transforms = {
  none: '',
  'fractional-layout': 'body { position: relative; left: .35px; top: .45px; }',
  'root-translate': '#capture { transform: translate(.35px, .45px); }',
  'ancestor-translate': 'body { transform: translate(.35px, .45px); }',
  'root-scale': '#capture { transform: scale(.9); transform-origin: 30% 25%; }',
  'root-rotate': '#capture { transform: rotate(1deg); }',
  'inner-translate': '#capture p { transform: translate(.15px, .3px); }',
  'ancestor-scale': 'body { transform: scale(.9); transform-origin: 0 0; }',
}
const engines =
  mode === 'webkit-zoom' ? { webkit } : { chromium, firefox, webkit }
const formats = directRaster ? ['esm'] : ['esm', 'umd']
const ratios = [1, 1.25, 1.5, 2, 3]
const origin = 'http://127.0.0.1:46378'
const loaders = {
  esm: 'globalThis.htmlToImage = await import("/es/index.js")',
  umd: 'await new Promise((resolve, reject) => { const script = document.createElement("script"); script.src = "/dist/html-to-image.js"; script.onload = resolve; script.onerror = reject; document.head.append(script) })',
}
const cases = formats.flatMap((format) =>
  fixtures.flatMap((fixture) =>
    Object.entries(transforms).map(([variant, css]) => ({
      format,
      fixture,
      variant,
      css,
    })),
  ),
)

for (const [engine, browserType] of Object.entries(engines)) {
  const browser = await browserType.launch()
  try {
    for (const dpr of ratios) {
      const page = await browser.newPage({
        viewport: { width: 640, height: 500 },
        deviceScaleFactor: dpr,
      })
      const originalHTML = await page.evaluate(
        (sources) =>
          Object.fromEntries(
            sources.map(([id, html]) => {
              const document = new DOMParser().parseFromString(
                html,
                'text/html',
              )
              const source =
                document
                  .querySelector('iframe#result')
                  ?.getAttribute('srcdoc') ?? html
              return [
                id,
                source
                  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
                  .replace(/<link\b[^>]*>/gi, ''),
              ]
            }),
          ),
        sourceHTML,
      )
      let html = ''
      await page.route('**/*', async (route) => {
        const url = new URL(route.request().url())
        if (url.origin !== origin) return route.abort()
        if (url.pathname === '/')
          return route.fulfill({ contentType: 'text/html', body: html })
        if (
          url.pathname.startsWith('/es/') ||
          url.pathname === '/dist/html-to-image.js'
        ) {
          return route.fulfill({
            contentType: 'text/javascript',
            body: await readFile(resolve(packagePath, '.' + url.pathname)),
          })
        }
        return route.fulfill({ status: 404 })
      })
      try {
        for (const { format, fixture, variant, css } of cases) {
          html = originalHTML[fixture]
            .replace('</head>', '<style>' + css + '</style></head>')
            .replace(
              '</body>',
              '<script type="module">' + loaders[format] + '</script></body>',
            )
          await page.goto(origin)
          await page.waitForFunction(() => !!window.htmlToImage)
          const target = page.locator('#capture')
          const viewport = (
            await page.screenshot({ scale: 'device' })
          ).toString('base64')
          const result = await target.evaluate(measureCrop, {
            viewport,
            red: fixture === 'QWVvNzO',
            mode,
          })
          assert.equal(result.ratio, dpr)
          assert.deepEqual(result.nativeViewport, [640 * dpr, 500 * dpr])
          assert.deepEqual(result.explicit.size, result.nativeCrop)
          console.log(
            JSON.stringify({
              engine,
              browser: browser.version(),
              dpr,
              format,
              fixture,
              variant,
              ...result,
            }),
          )
        }
      } finally {
        await page.close()
      }
    }
  } finally {
    await browser.close()
  }
}

async function measureCrop(node, { viewport, red, mode }) {
  const api = window.htmlToImage
  const ratio = window.devicePixelRatio
  const rect = node.getBoundingClientRect()
  const measured = getComputedStyle(node)
  const layoutSize = [measured.width, measured.height]
  const horizontal = [
    measured.paddingLeft,
    measured.paddingRight,
    measured.borderLeftWidth,
    measured.borderRightWidth,
  ]
  const vertical = [
    measured.paddingTop,
    measured.paddingBottom,
    measured.borderTopWidth,
    measured.borderBottomWidth,
  ]
  const edges = (values) =>
    measured.boxSizing === 'border-box'
      ? 0
      : values.reduce((sum, value) => sum + parseFloat(value), 0)
  const width = parseFloat(measured.width) + edges(horizontal)
  const height = parseFloat(measured.height) + edges(vertical)
  const cropLeft = Math.floor(rect.left * ratio)
  const cropTop = Math.floor(rect.top * ratio)
  const cropSize = [
    Math.ceil(rect.right * ratio) - cropLeft,
    Math.ceil(rect.bottom * ratio) - cropTop,
  ]
  const phase = [rect.left - cropLeft / ratio, rect.top - cropTop / ratio]
  const transform = new DOMMatrix(
    measured.transform === 'none' ? undefined : measured.transform,
  )
  const [originX, originY] = measured.transformOrigin.split(' ').map(parseFloat)
  const transformed = [
    [0, 0],
    [0, height],
    [width, 0],
    [width, height],
  ].map(([x, y]) =>
    transform.transformPoint(new DOMPoint(x - originX, y - originY)),
  )
  const minimum = [
    Math.min(...transformed.map((p) => p.x)) + originX,
    Math.min(...transformed.map((p) => p.y)) + originY,
  ]
  const placeClone = ({ root }, offsetX, offsetY) =>
    Object.assign(root.style, {
      width: layoutSize[0],
      height: layoutSize[1],
      position: 'relative',
      left: offsetX + 'px',
      top: offsetY + 'px',
    })
  const defaults = await api.toCanvas(node, { pixelRatio: ratio })
  const explicit = await api.toCanvas(node, {
    pixelRatio: ratio,
    width: cropSize[0] / ratio,
    height: cropSize[1] / ratio,
    onClone(context) {
      placeClone(context, phase[0] - minimum[0], phase[1] - minimum[1])
    },
  })
  const readImage = async (url) => {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  }
  let gridExperiment
  if (mode !== 'matrix') {
    // Render on a viewport aligned to both the CSS and physical grids.
    const step = [1, 2, 4].find((value) => Number.isInteger(value * ratio))
    const stageX = Math.floor(rect.left / step) * step
    const stageY = Math.floor(rect.top / step) * step
    const stageWidth = Math.ceil((rect.right - stageX) / step) * step
    const stageHeight = Math.ceil((rect.bottom - stageY) / step) * step
    const url = await api.toSvg(node, {
      pixelRatio: ratio,
      width: stageWidth,
      height: stageHeight,
      onClone(context) {
        placeClone(
          context,
          rect.left - stageX - minimum[0],
          rect.top - stageY - minimum[1],
        )
      },
    })
    const xml = new DOMParser().parseFromString(
      decodeURIComponent(url.slice(url.indexOf(',') + 1)),
      'image/svg+xml',
    )
    const svg = xml.documentElement
    svg.setAttribute('width', String(stageWidth * ratio))
    svg.setAttribute('height', String(stageHeight * ratio))
    if (mode === 'webkit-zoom') {
      svg.setAttribute(
        'viewBox',
        [0, 0, stageWidth * ratio, stageHeight * ratio].join(' '),
      )
      svg
        .querySelector('foreignObject')
        .firstElementChild.style.setProperty('zoom', ratio)
    }
    const data = encodeURIComponent(new XMLSerializer().serializeToString(svg))
    const image = await readImage('data:image/svg+xml;charset=utf-8,' + data)
    gridExperiment = document.createElement('canvas')
    gridExperiment.width = cropSize[0]
    gridExperiment.height = cropSize[1]
    gridExperiment
      .getContext('2d')
      .drawImage(image, stageX * ratio - cropLeft, stageY * ratio - cropTop)
  }
  const viewportImage = await readImage('data:image/png;base64,' + viewport)
  const dimensions = (image) => [image.width, image.height]
  const canvas = document.createElement('canvas')
  canvas.width = cropSize[0]
  canvas.height = cropSize[1]
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const pixelsOf = (source, x = 0, y = 0) => {
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(source, x, y)
    return context.getImageData(0, 0, canvas.width, canvas.height).data
  }
  const isInk = (data, offset) =>
    red
      ? data[offset] > 180 && data[offset + 1] < 90 && data[offset + 2] < 90
      : data[offset] < 90 && data[offset + 1] < 90 && data[offset + 2] < 90
  const compare = (native, copy, comparedWidth, comparedHeight) => {
    let glyphs = 0
    let colors = 0
    let refGlyphs = 0
    for (let row = 0; row < comparedHeight; row++) {
      for (let col = 0; col < comparedWidth; col++) {
        const i = (row * canvas.width + col) * 4
        const ink = isInk(native, i)
        if (ink !== isInk(copy, i)) glyphs++
        if (ink) refGlyphs++
        if (
          native[i] !== copy[i] ||
          native[i + 1] !== copy[i + 1] ||
          native[i + 2] !== copy[i + 2]
        )
          colors++
      }
    }
    return { glyphs, colors, refGlyphs }
  }
  const nativeCrop = pixelsOf(viewportImage, -cropLeft, -cropTop)
  const stats = (copy) => {
    const pixels = pixelsOf(copy)
    return {
      size: dimensions(copy),
      nativeCrop: compare(nativeCrop, pixels, ...cropSize),
    }
  }
  return {
    ratio,
    rect: [rect.left, rect.top, rect.width, rect.height],
    layoutSize,
    cropOrigin: [cropLeft, cropTop],
    phase,
    nativeViewport: dimensions(viewportImage),
    nativeCrop: cropSize,
    baseline: stats(defaults),
    explicit: stats(explicit),
    gridExperiment: gridExperiment && stats(gridExperiment),
  }
}
