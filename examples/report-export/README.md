# Report export example

Use a V2 capture to export one report as PNG, JPEG, and SVG. The example hides the toolbar from the export and applies the selected style to the report copy.

## Run the demo

Build the library and serve the repository root.

```sh
pnpm install --frozen-lockfile
pnpm run build
python3 -m http.server 4386 --bind 127.0.0.1
```

Open the [report demo](http://127.0.0.1:4386/examples/report-export/). Select **归档样式** (Archive style) or **页面样式** (Page style), then click **生成预览** (Generate preview). Choose PNG, JPEG, or SVG and use **下载** (Download) to save that format.

The preview reports the actual export size in CSS pixels for SVG and bitmap pixels for PNG and JPEG. When an asset fails, **资源诊断** (Resource diagnostics) shows the resource, failure reason and fallback used.

## Export one report in three formats

The demo loads the built V2 bundle. Use `exclude` to omit elements marked with `data-export-exclude` and `onClone` to style the report copy. All three outputs use the same capture.

```js
const renderer = window.htmlToImage.createRenderer({
  exclude: ['[data-export-exclude]'],
  pixelRatio: 2,
})

async function exportReport(report) {
  const capture = await renderer.capture(report, {
    onClone({ root }) {
      root.style.backgroundColor = '#f0f2fb'
    },
  })
  try {
    const [png, jpeg, svg] = await Promise.all([
      capture.toBlob({ type: 'image/png' }),
      capture.toBlob({ type: 'image/jpeg', quality: 0.92 }),
      capture.toSvg(),
    ])
    if (!png || !jpeg || jpeg.type !== 'image/jpeg') {
      throw new Error('Could not encode the report')
    }
    return { png, jpeg, svg }
  } finally {
    capture.dispose()
  }
}
```

The raster outputs are blobs. The SVG is a data URL. Reuse the renderer for later reports and call `renderer.dispose()` when finished. The browser example shows how to preview, download, and release the object URLs. [Full implementation](app.js)

## Supply assets from your application

For assets the application already holds as blobs, register a resource-only
plugin. Key the map by the exact URL the library resolves, including its query
string. The same renderer can reuse the plugin for later reports.

```js
function createReportRenderer(assetsByUrl) {
  return htmlToImage.createRenderer({
    exclude: ['[data-export-exclude]'],
    plugins: [{
      name: 'report-assets',
      resolveResource({ url }) {
        return assetsByUrl.get(url)
      },
    }],
  })
}
```

A missing entry returns `undefined`, so resource discovery continues with the
next resolver or browser fetch. Returning a different blob changes the
corresponding exported asset. Set `resources.resolve` on a single capture to
try a report-specific lookup before the shared plugin. Forward the resolver's
`signal` if it makes an asynchronous request. [Customization contract](../../docs/v2-architecture.md#customization-contract)

## Export a font registered in JavaScript

The browser can measure text with a font added to `document.fonts`. The
[FontFace interface](https://www.w3.org/TR/css-font-loading-3/#fontface-interface)
does not expose the original URL or bytes when you enumerate that set.
Keep the bytes when loading the font. Use a copy in the exported SVG so
the image can render without access to the page's registered fonts.

This example uses an embeddable TrueType file and a heading styled with
`font-family: ReportHeading` and `font-weight: 700`. [prepareHeading](./heading.js)
loads the face and builds a matching data URL rule from the same bytes.
Use the family, descriptors and file type of your own font.

```js
import { prepareHeading } from './heading.js'

async function exportWithHeading(report, fontBytes) {
  const { face, css } = await prepareHeading(fontBytes)
  document.fonts.add(face)
  try {
    const otherFonts = await window.htmlToImage.getFontEmbedCSS(report)
    return await window.htmlToImage.toPng(report, {
      fontEmbedCSS: [otherFonts, css].join('\n'),
      waitForFonts: true,
    })
  } finally {
    document.fonts.delete(face)
  }
}
```

Pass an `ArrayBuffer`, for example from `await response.arrayBuffer()`.
Supplying `fontEmbedCSS` replaces automatic discovery during capture. Include
the rules for any other fonts the report uses. If the application already
owns the registered face, keep it registered for as long as the page needs it.

## Render at a target viewport

To run the report's media and container queries at a different width, render
the same trusted, read-only report in a same-origin iframe. The browser lays out
the report there before capture. Setting `width` and `height` alone changes
the cloned root box while keeping computed descendant styles from the page.
`canvasWidth` and `canvasHeight` scale the resulting bitmap.

Copy the [viewport helper](viewport.js) into your app. Supply an export route
that renders the same data, stylesheets, fonts and assets. The route defines
`window.reportReady(signal)` and returns the mounted report element once
the application and layout-affecting images are ready.

```js
import { toPng } from 'html-to-image'
import { exportReportAtViewport } from './viewport.js'

const controller = new AbortController()
const png = await exportReportAtViewport(toPng, {
  url: '/reports/42/export',
  width: 1920,
  height: 1080,
  signal: controller.signal,
  ready: (doc, signal) => doc.defaultView.reportReady(signal),
})
```

The helper captures the measured report element. For a 1920×1080 PNG, remove
body margins in the export route, size the report to `100vw` by `100vh` with
`box-sizing: border-box`, and choose how overflow should behave. Keep the iframe
in layout. The helper sets `pixelRatio: 1` and opts into `waitForFonts`. Canvas
auto-scaling can still limit large outputs.

Call `controller.abort()` to cancel. The default 30-second deadline covers
navigation, application readiness and capture. The helper removes the iframe
after success, failure or cancellation. Have the route honor the signal for
its own asynchronous work.

Only use routes you control. Same-origin frames can share state and credentials
with the host page. Relative URLs use the report document as their base.
Cross-origin resources still need appropriate access. Resolution queries such
as `@media (min-resolution: 2dppx)` use the host device pixel ratio. Use a
separate browser context to control device features and user preferences.

See the [test route](../../test/browser/fixtures/responsive-export-route.html)
for a small example of asynchronous mounting and image decoding.

## Measure export sizes

Use this diagnostic with a trusted report when the Network panel shows a large
image. The helper reads the two data URLs in memory and prints no page content.
It parses the full SVG, so run it separately from timing measurements.

```js
import { measureExport } from './measure.js'

const report = document.getElementById('report')
const renderer = window.htmlToImage.createRenderer()
async function inspect(report, options) {
  const capture = await renderer.capture(report, options)
  try {
    const svg = await capture.toSvg()
    const jpeg = await capture.toJpeg()
    const sizes = await measureExport(svg, jpeg)
    console.table(sizes)
  } finally {
    capture.dispose()
  }
}

try {
  await inspect(report, {})
  await inspect(report, { pixelRatio: 1 })
  await inspect(report, { pixelRatio: 1, canvasWidth: 1, canvasHeight: 1 })
} finally {
  renderer.dispose()
}
```

- `svgURLBytes` includes the data URL prefix and percent escapes. `svgBytes`
  measures the decoded UTF-8 XML a saved SVG would contain.
- `imageBytes` counts decoded base64 image bytes once per HTML `img[src]`
  occurrence. Two copies of one image count twice. CSS, fonts and other SVG
  resources contribute to the XML size but are outside this subtotal.
- `jpegBytes` counts the file payload after base64 decoding. The dimensions
  come from decoding the JPEG. For an export made with `toBlob`, read
  `blob.size` and `blob.type` directly after checking for a null result.
- For network traffic, record actual HTTP(S) requests during capture, including
  their cache status and transferred bytes. Separate them from the page's
  initial image loads. A repeated image can be fetched once and embedded twice.

For a comparison across browsers, keep the same content and record the browser
version, device pixel ratio, capture options, file type and all four byte counts.
Keep signed URLs and page contents private.
