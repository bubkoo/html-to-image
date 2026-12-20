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
