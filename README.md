<h1 align="center">html-to-image</h1>

<p align="center"><strong>✂️ Generates an image from a DOM node using HTML5 canvas and SVG.</strong></p>

<p align="center">Fork from <a href="https://github.com/tsayen/dom-to-image" rel="nofollow">dom-to-image</a> with more maintainable code and some new features.</p>

<p align="center">
<a href="https://github.com/bubkoo/html-to-image/actions/workflows/ci.yml"><img alt="build" src="https://img.shields.io/github/actions/workflow/status/bubkoo/html-to-image/ci.yml?branch=master&logo=github&style=for-the-badge"></a>
<a href="https://app.codecov.io/gh/bubkoo/html-to-image"><img alt="coverage" src="https://img.shields.io/codecov/c/gh/bubkoo/html-to-image?logo=codecov&style=for-the-badge&token=BWweeU2uNX"></a>
<a href="https://www.npmjs.com/package/html-to-image" rel="nofollow"><img alt="NPM Package" src="https://img.shields.io/npm/v/html-to-image.svg?logo=npm&style=for-the-badge" /></a>
<a href="https://www.npmjs.com/package/html-to-image" rel="nofollow"><img alt="NPM Downloads" src="http://img.shields.io/npm/dm/html-to-image.svg?logo=npm&style=for-the-badge" /></a>


</p>

<p align="center">
<a href="/LICENSE"><img src="https://img.shields.io/github/license/bubkoo/html-to-image?style=for-the-badge" alt="MIT License"></a>
<a href="https://www.typescriptlang.org"><img alt="Language" src="https://img.shields.io/badge/language-TypeScript-blue.svg?style=for-the-badge"></a>
<a href="https://github.com/bubkoo/html-to-image/pulls"><img alt="PRs Welcome" src="https://img.shields.io/badge/PRs-Welcome-brightgreen.svg?style=for-the-badge"></a>
</p>

## Install

```shell
npm install --save html-to-image
```

## Usage

```js
/* ES6 */
import * as htmlToImage from 'html-to-image';
import { toPng, toJpeg, toBlob, toPixelData, toSvg } from 'html-to-image';

/* ES5 */
var htmlToImage = require('html-to-image');
```

All the top level functions accept a DOM node and rendering options, and return a promise with the requested output:

- [toPng](#toPng)
- [toSvg](#toSvg)
- [toJpeg](#toJpeg)
- [toBlob](#toBlob)
- [toCanvas](#toCanvas)
- [capture.toCanvas region](#capture-to-canvas-region)
- [toPixelData](#toPixelData)

### Copy a PNG to the clipboard

Call `copyPng` directly from a click handler on a secure page. Passing a
promise to `ClipboardItem` lets the clipboard write start during the click,
while the image is still rendering. [Async Clipboard API](https://webkit.org/blog/10855/async-clipboard-api/)

```ts
import { toBlob } from 'html-to-image'

export async function copyPng(node: HTMLElement) {
  const png = toBlob(node, { type: 'image/png' }).then((blob) => {
    if (!blob) throw new Error('The browser could not encode the PNG')
    return blob
  })
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
}
```

### Place a capture in a PDF

Install `pdf-lib` alongside `html-to-image` to center a rendered PNG on a PDF
page. Save the returned Blob as a `.pdf` file. [Embedding PNG images](https://pdf-lib.js.org/docs/api/classes/pdfdocument#embedpng)

```ts
import { toPng } from 'html-to-image'
import { PDFDocument } from 'pdf-lib'

export async function createPdf(node: HTMLElement) {
  const png = await toPng(node, { pixelRatio: 2 })
  const pdf = await PDFDocument.create()
  const image = await pdf.embedPng(png)
  const page = pdf.addPage()
  const { width, height } = page.getSize()
  const size = image.scaleToFit(width - 72, height - 72)
  page.drawImage(image, {
    ...size,
    x: (width - size.width) / 2,
    y: (height - size.height) / 2,
  })
  return new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' })
}
```

### Reuse and customization (v2 branch)

[Report export example (PNG, JPEG, and SVG)](examples/report-export/README.md)

For [live slide thumbnails](examples/live-thumbnail/README.md), make one capture
per update and cancel earlier work on each edit. Check that the result still
belongs to the latest request before updating the thumbnail.

The existing functions remain the shortest path for one image. Create a renderer
when several captures share defaults, and create a capture when the same DOM
snapshot needs several formats:

```ts
import { createRenderer } from 'html-to-image'

const renderer = createRenderer({ pixelRatio: 2, skipFonts: false })
const capture = await renderer.capture(document.querySelector('#receipt')!)
try {
  const png = await capture.toPng()
  const jpeg = await capture.toJpeg({ quality: 0.85 })
  const blob = await capture.toBlob({ type: 'image/webp', quality: 0.8 })
  // All three outputs use the same frozen DOM snapshot and rasterization.
} finally {
  capture.dispose()
  renderer.dispose()
}
```

Canvas encoding support varies by browser. Use `blob.type` to choose the file
extension. A WebP request can return a PNG when the browser lacks a WebP encoder.

For a one-off change, `onClone` edits the detached copy before resource
discovery. For reusable behavior, register a named plugin. A resource resolver
returns a `Blob` to handle a URL, or `undefined` to continue to the next
resolver and then normal `fetch`:

```ts
const renderer = createRenderer({
  onClone: ({ root }) => {
    root.querySelectorAll('[data-private]').forEach((node) => node.remove())
  },
  plugins: [{
    name: 'app-assets',
    resolveResource: async ({ url, kind }, { signal }) => {
      if (!url.startsWith('app:')) return undefined
      return fetch(`/assets/${url.slice(4)}`, { signal }).then((res) => res.blob())
    },
  }],
})
```

For a change tied to each source element, use `onCloneNode(original, copy)`.
It runs synchronously after that element's children, computed styles, pseudo
elements and form state have been copied. Children run before parents. For the
captured source tree, it runs before `onClone`, plugins, and resource embedding, so edit `copy`, not
`original`. Filtered nodes and text nodes do not call it. A thrown error rejects
the capture.

SVG references are resolved after `onClone` and plugin transforms. Added or
changed references are embedded; removed references are not requested by the
library. Local SVG definitions outside the captured tree are imported during
resource discovery and call `onCloneNode` at that point. Already copied source
nodes are reused without calling the callback again.

```ts
const png = await htmlToImage.toPng(node, {
  onCloneNode(original, copy) {
    if (original.matches('[data-private]')) copy.textContent = 'Hidden'
  },
})
```

The copy belongs to a private document without a browsing window
(`copy.ownerDocument.defaultView === null`). Create added nodes through
`copy.ownerDocument`; read layout and computed styles from `original`.
The private document prevents WebKit from making native image requests while
styles and image attributes are copied. Relative image addresses are resolved
before embedding, including images added by clone callbacks.

To add CSS to the snapshot, append a style element in `onClone`:

```ts
onClone({ root }) {
  const style = root.ownerDocument.createElement('style')
  style.textContent = '.export-badge::before { background-image: url("/badge.png") }'
  root.append(style)
}
```

URL values directly declared in background and mask properties are embedded
from inline styles and style rules, including generated `::before`/`::after`
rules and nested groups. They use the capture's resource resolver and cache.
Other CSS URL properties and imported stylesheets are not expanded by this step;
font faces retain the existing font-embedding policy. Custom selectors and media
conditions run in the serialized SVG and do not replace copied computed styles.

`stylePropertiesForNode(source)` chooses computed CSS properties before they
are copied. Its array applies to that element and its pseudo elements; `[]`
copies none, and `undefined` copies the full computed style even when a global
`includeStyleProperties` list exists. Inline styles already on the DOM clone
remain. Include `content` if a selected pseudo element needs its generated
text. The callback runs synchronously and must return an array or `undefined`.

Accessible iframe documents keep their own CSS font faces when captured as an
iframe or inside a larger subtree. Relative font URLs use the owning document's
base URL, and document-local family names remain separate in the exported copy.
Font faces introduced by clone transforms are collected too; source styles stay
unchanged. Local-only `src: local(...)` faces retain their local lookup.

`getFontEmbedCSS()` includes reachable iframe fonts. When its result contains
iframe fonts, reuse it for the same capture subtree and live iframe documents;
collect it again after frame navigation or replacement. Explicit custom
`fontEmbedCSS` with ordinary family names continues to apply those names globally.

Each capture has its own cancellation signal and resource cache. `capture.dispose()`
releases the snapshot; `renderer.dispose()` cancels outstanding work and releases
its captures. Per-call `signal` and `timeout` are supported. `exclude` accepts
CSS selectors for subtrees. See [v2 architecture](docs/v2-architecture.md) for
extension order, migration details, and current limits.

Returned canvases belong to the document where the library runs, including when
capturing content from an iframe. A completed snapshot can render after its source
iframe is removed; it does not need that source document for canvas creation.

The library keeps resource promises only within each capture; a later capture
fetches again subject to the browser's HTTP cache. To request revalidation,
use `fetchRequestInit: { cache: 'no-cache' }`. Disposal releases library-owned
references; it does not clear the browser's HTTP cache or force garbage collection.

For different credentials by URL, pass a function as `fetchRequestInit`. It
receives each resource request (`url`, `kind` and `contentType`) and returns the
`fetch` options for that request:

```ts
const renderer = createRenderer({
  fetchRequestInit: ({ url }) =>
    new URL(url).origin === 'https://public-assets.example.com'
      ? { credentials: 'omit' }
      : { credentials: 'include' },
})
```

The library still performs the request, checks its status and cancels it with
the capture. A resolver in `resources.resolve` is for supplying the bytes
yourself. Servers must permit the chosen CORS and credential policy; `include`
is not a general Safari fix.

#### Show image download progress during export

Track a known image URL through `resources.resolve` and report the bytes as its
response arrives. Use an indeterminate progress bar when `total` is undefined.
The example reports decoded response bytes. It uses `Content-Length` for a
same-origin response with no `Content-Encoding`.

```ts
import { toPng } from 'html-to-image'

function exportWithImageProgress(
  node: HTMLElement,
  imageUrl: string,
  report: (received: number, total?: number) => void,
) {
  const trackedUrl = new URL(imageUrl, node.ownerDocument.baseURI).href
  return toPng(node, {
    resources: {
      async resolve({ url, kind }, { signal }) {
        if (kind !== 'image' || url !== trackedUrl) return undefined
        const response = await fetch(url, { signal })
        if (!response.ok) throw new Error(`Image request failed: ${response.status}`)
        if (!response.body) return response.blob()

        const length = Number(response.headers.get('Content-Length'))
        const hasLength = response.type === 'basic' &&
          !response.headers.has('Content-Encoding') &&
          Number.isSafeInteger(length) && length > 0
        const total = hasLength ? length : undefined
        let received = 0
        const stream = response.body.pipeThrough(new TransformStream({
          transform(chunk, controller) {
            received += chunk.byteLength
            report(received, total)
            controller.enqueue(chunk)
          },
        }))
        const type = response.headers.get('Content-Type') ?? ''
        return new Response(stream, { headers: { 'Content-Type': type } }).blob()
      },
    },
  })
}
```

Use `skipFonts: true` when fallback fonts are acceptable. To omit a specific
unreadable stylesheet, match its URL and `kind: 'stylesheet'` in
`resources.resolve`, then return an empty `text/css` Blob.

For large trees, use [`cloneTimeSliceMs`](#clonetimeslicems) to let other page
tasks run during capture. Keep the source DOM stable until capture finishes
if other page tasks can modify it.

On WebKit, a large embedded image can be blank on the first rasterization.
If affected, opt into repeated rasterization of the same snapshot:

```ts
const png = await htmlToImage.toPng(node, { stabilizationAttempts: 3 });
```

Extra draws take time. The maximum is 10 attempts. See the
[browser-specific defaults](#stabilizationattempts) before overriding them.

Go with the following examples.

### Export diagnostics (v2 branch)

Use `onEvent` to read resource warnings and completed output sizes. Resource
warnings include a reason and the fallback used. The same warnings are available
on `capture.diagnostics`. For failed image downloads or decodes that reject
the capture, read the warning on `error.diagnostic`.

```ts
const renderer = createRenderer({
  onEvent(event) {
    if (event.type === 'warning' && event.diagnostic.code === 'resource-error') {
      const { resource, reason, status, fallback } = event.diagnostic
      console.warn(resource, reason, status, fallback)
    }
    if (event.type === 'output') {
      const { kind, width, height } = event.output
      console.log(kind, width, height)
    }
  },
})
```

An SVG output reports CSS pixels. Raster and region outputs report bitmap pixels.
Read `capture.regionRequiresFullRaster` before requesting a tile to check
whether it needs the full bitmap. [Diagnostic fields](docs/v2-architecture.md#export-diagnostics)

### Measuring a large export

A browser inspector can show a large `data:image/svg+xml` entry even for a
1×1 JPEG. The SVG contains the cloned layout, styles and embedded resources.
`canvasWidth`, `canvasHeight` and `pixelRatio` set the raster dimensions.
`quality` selects a JPEG encoding quality. The intermediate SVG can remain large.

Measure the [SVG and JPEG sizes](examples/report-export/README.md#measure-export-sizes)
from a single capture. In the Network panel, check the HTTP(S) requests for
the original resources separately. A data URL is processed locally.

#### toPng
Get a PNG image base64-encoded data URL and display it right away:

```js
const node = document.getElementById('my-node');

htmlToImage
  .toPng(node)
  .then((dataUrl) => {
    const img = new Image();
    img.src = dataUrl;
    document.body.appendChild(img);
  })
  .catch((err) => {
    console.error('oops, something went wrong!', err);
  });
```

Get a PNG image base64-encoded data URL and download it (using [download](https://github.com/rndme/download)):

```js
htmlToImage
  .toPng(document.getElementById('my-node'))
  .then((dataUrl) => download(dataUrl, 'my-node.png'));
```

#### toSvg
Get an SVG data URL with all descendant `<i>` elements excluded.

```js
htmlToImage
  .toSvg(document.getElementById('my-node'), { exclude: ['i'] })
  .then(function (dataUrl) {
    /* do something */
  });
```

**Importing a chart into a vector editor**

`toSvg` places the captured DOM inside an SVG `<foreignObject>`. A browser
can display the result even when an editor imports an empty frame. Use
[`toPng`](#toPng) on the chart container to keep HTML content such as a
legend in the image.

For editable bars, start with the chart's own SVG. This example uses
a trusted, static Recharts chart inside `#chart`. The SVG has an explicit
width, height and `viewBox`. Its bars use solid fills and strokes set by
page CSS. Copy their paint while the chart is still on the page.

```js
const chart = document.querySelector('#chart svg.recharts-surface');
const copy = chart.cloneNode(true);
const shapes = chart.querySelectorAll('path, rect');
copy.querySelectorAll('path, rect').forEach((shape, i) => {
  const style = getComputedStyle(shapes[i]);
  shape.style.fill = style.fill;
  shape.style.stroke = style.stroke;
  shape.style.strokeWidth = style.strokeWidth;
});

const xml = new XMLSerializer().serializeToString(copy);
const file = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
download(file, 'chart.svg', 'image/svg+xml');
```

This uses the [download helper](https://github.com/rndme/download) from
the PNG example. Fonts, external images, opacity and gradients need
separate handling. To make an HTML legend editable, draw it inside the
SVG with shapes and text.

#### toJpeg
Save and download a compressed JPEG image:

```js
htmlToImage
  .toJpeg(document.getElementById('my-node'), { quality: 0.95 })
  .then(function (dataUrl) {
    var link = document.createElement('a');
    link.download = 'my-image-name.jpeg';
    link.href = dataUrl;
    link.click();
  });
```

#### toBlob
Get a PNG image blob and download it (using [FileSaver](https://github.com/eligrey/FileSaver.js)):

```js
htmlToImage
  .toBlob(document.getElementById('my-node'))
  .then(function (blob) {
    if (!blob) throw new Error('PNG encoding returned no Blob');
    if (window.saveAs) {
      window.saveAs(blob, 'my-node.png');
    } else {
      FileSaver.saveAs(blob, 'my-node.png');
    }
  });
```

To preview the PNG in a new tab, create a link the user can click:

```js
async function createPreviewLink(node, container) {
  const blob = await htmlToImage.toBlob(node);
  if (!blob) throw new Error('PNG encoding returned no Blob');

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = 'Open PNG preview';
  container.appendChild(link);

  return () => {
    link.remove();
    URL.revokeObjectURL(url);
  };
}

const discardPreview = await createPreviewLink(
  document.getElementById('my-node'),
  document.getElementById('preview-links'),
);
// Call discardPreview() when the link and its opened preview are no longer needed.
```

Keep the object URL alive while the link or opened preview is in use. The
returned cleanup function removes the link and releases the URL; it does not
close a preview tab. See the [File API lifetime rules](https://w3c.github.io/FileAPI/#lifeTime).

#### toCanvas
Get a HTMLCanvasElement, and display it right away:

```js
htmlToImage
  .toCanvas(document.getElementById('my-node'))
  .then(function (canvas) {
    document.body.appendChild(canvas);
  });
```

#### capture.toCanvas region

For a large frozen snapshot, request one canvas at a time using CSS coordinates
within the capture. The returned canvas is independently writable; the source
DOM and `capture.toSvg()` stay unchanged:

```js
const capture = await renderer.capture(document.getElementById('my-node'))
try {
  for (let y = 0; y < capture.height; y += 2048) {
    const canvas = await capture.toCanvas({
      region: {
        x: 0,
        y,
        width: capture.width,
        height: Math.min(2048, capture.height - y),
      },
    })
    await consume(canvas)
  }
} finally {
  capture.dispose()
}
```

Region coordinates are in CSS pixels. Output pixels are rounded outward to the
requested bounds and use the capture's canvas dimensions and pixel ratio.
Regions outside the capture, non-finite values, and empty regions reject with a
`RangeError`. On a plain stack of opaque rows that fits a canvas dimension,
each requested tile is painted without decoding the full image. Other layouts
use the same frozen raster as `toCanvas()`, including resizable roots whose
handles may cover part of a row. With automatic scaling enabled
(the default), these requests reject before rendering if either dimension of
the full bitmap exceeds 16,384 pixels. Check `capture.regionRequiresFullRaster`
before requesting a tile.

#### toPixelData
Get the raw RGBA pixel data. `toPixelData` returns a `Uint8ClampedArray`;
`toImageData` also provides the actual output width and height, which account
for `pixelRatio` and canvas scaling:

```js
const { width, height, data } = await htmlToImage.toImageData(node);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const offset = 4 * (y * width + x);
    const rgba = data.slice(offset, offset + 4);
  }
}
```

#### React
```tsx
import React, { useCallback, useRef } from 'react';
import { toPng } from 'html-to-image';

const App: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null)

  const onButtonClick = useCallback(() => {
    if (ref.current === null) {
      return
    }

    toPng(ref.current, { cacheBust: true, })
      .then((dataUrl) => {
        const link = document.createElement('a')
        link.download = 'my-image-name.png'
        link.href = dataUrl
        link.click()
      })
      .catch((err) => {
        console.log(err)
      })
  }, [ref])

  return (
    <>
      <div ref={ref}>
      {/* DOM nodes you want to convert to PNG */}
      </div>
      <button onClick={onButtonClick}>Click me</button>
    </>
  )
}
```

## Options

### filter

```ts
(domNode: HTMLElement) => boolean
```

A function taking DOM node as argument. Should return true if passed node should be included in the output. Excluding node means excluding it's children as well.

You can add filter to every image function. For example, 

```ts
const filter = (node: HTMLElement) => {
  const exclusionClasses = ['remove-me', 'secret-div'];
  return !exclusionClasses.some((classname) => node.classList?.contains(classname));
}

htmlToImage.toJpeg(node, { quality: 0.95, filter: filter});
```
or

```js
htmlToImage.toPng(node, {filter:filter})
```

The filter runs on descendants only. For example, a `<canvas>` can contain
a fallback image for browsers that cannot display the canvas. A broken
fallback image can reject capture even when the bitmap is visible. If you
only need the bitmap, exclude that specific image by identity.

```ts
const fallback = canvas.querySelector('img[data-fallback]')
const png = await htmlToImage.toPng(canvas, {
  filter: (node) => node !== fallback,
})
```

Capture skips the excluded image, so it reports no load or decode warning
for that node. The browser may already have requested the image when it
loaded the page.

### backgroundColor

A string value for the background color, any valid CSS color value.

### width, height

Width and height in pixels to be applied to node before rendering.

Capture copies the source's computed descendant styles. For responsive layouts,
render the target at the desired size before capture. Set individual relative
dimensions with `onCloneNode` when you control the clone's layout.
For media and container queries, render the report in a
[separate same-origin viewport](examples/report-export/README.md#render-at-a-target-viewport)
before capture.

Omit a dimension to measure it from the source node. Explicit `0` is preserved
in SVG output; raster output rejects zero-sized captures. Negative or non-finite
dimensions reject capture creation.

If the measured size depends on a loading image, await its `decode()` before
capturing the node. [Image decoding](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode)

Use [`waitForFonts`](#waitforfonts) when the layout depends on web fonts that
are still loading.

### canvasWidth, canvasHeight

Scale the captured image to this canvas size in CSS pixels. The pixel buffer's
width and height are multiplied by `pixelRatio` (and may be reduced by automatic
canvas size limiting).

### style

An object whose properties to be copied to node's style before rendering. You might want to check [this reference](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Properties_Reference) for JavaScript names of CSS properties.

Computed font sizes, including fractional pixels, are preserved on the copy.
Capture does not automatically round down or shrink text. Font kerning follows
the source element's computed value.

### quality

A number between `0` and `1` indicating image quality (e.g. `0.92` => `92%`) of the JPEG image.

Defaults to `1.0` (`100%`)

### jpegDpi

Set JPEG print density in dots per inch with an integer from 1 to 65535.
Use `pixelRatio` or canvas dimensions to control bitmap size.
[JPEG File Interchange Format](https://www.itu.int/rec/T-REC-T.871-201105-I/en)

```ts
const jpeg = await htmlToImage.toJpeg(node, { jpegDpi: 300 })
const blob = await htmlToImage.toBlob(node, { type: 'image/jpeg', jpegDpi: 300 })
```

### cacheBust

Set to `true` to append the current time to the request URL to bypass the cache.
Blob object URLs keep their original address because adding a query would
invalidate the browser's lookup key. Video posters with a data URL and no
fragment or an empty fragment (a trailing `#`) skip the query because it would
change the image bytes. Nonempty fragments can select an SVG view and retain
their existing behavior.

Defaults to `false`

### fetchRequestInit

Options passed as the second argument of `fetch` when the library requests an
image, font or stylesheet. Pass a function to choose them per request: it
receives `{ url, kind, contentType }` and returns the options, or `undefined`
for the browser defaults. A `signal` returned by the function is ignored; use
`signal` to cancel a capture. An error thrown by the function rejects the
capture like a resolver error. Resources returned by `resources.resolve` or a
plugin are not fetched by the library and do not use this option.

### includeQueryParams

Full URLs, including query parameters, identify resources by default. Set
`false` only to opt into the legacy behavior that treats query variants as the
same resource within one capture.

### imagePlaceholder

A data URL for a placeholder image that will be used when fetching an image fails.

Use a transparent data URL to leave the failed image's area visually empty.
The default empty value follows the image error policy below.

### onImageErrorHandler

Handle an image load or decode failure. The callback runs with the failed
detached image as `this`; changes to that copy leave the source unchanged.
Capture waits for a returned Promise before serializing the snapshot. A thrown
error or rejected Promise rejects capture. Without a handler, image errors
reject capture. Custom resource resolver errors also reject capture.

A browser can display a cross-origin SVG `<image>` even when its server
doesn't allow the export to read the bytes. To preserve the original pixels,
configure CORS on the image server. If a substitute is acceptable, use
`imagePlaceholder` or set `href` on the failed copy. The copy can already
have an `href` even if the source used `xlink:href`, and `href` takes priority.

```js
// fallbackPng is a trusted, self-contained PNG data URL.
const png = await toPng(node, {
  onImageErrorHandler() {
    if (
      this.namespaceURI !== 'http://www.w3.org/2000/svg' ||
      this.localName !== 'image'
    )
      throw new Error('Unexpected image failure')
    this.setAttribute('href', fallbackPng)
  },
})
```

### pixelRatio

The pixel ratio of the captured image. Default use the actual pixel ratio of the device. Set `1` to
use as initial-scale `1` for the image.

For older iOS WebKit, budget up to 16,777,216 pixels after applying `pixelRatio`.
A 1080×1080 canvas with `pixelRatio: 2` produces a 2160×2160 image. If `toPng()`
returns `data:,`, reduce the canvas size or pixel ratio before retrying the
download. [WebKit canvas limit change](https://bugs.webkit.org/show_bug.cgi?id=271002) · [Empty canvas data URLs](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toDataURL#return_value)

### stabilizationAttempts

Use `stabilizationAttempts` when Safari/WebKit produces a blank embedded image
on its first draw. Set an integer from `1` to `10`. Desktop Safari 27.2 defaults
to two draws for large embedded JPEG backgrounds and three draws for large
embedded PNG backgrounds when the frozen SVG requires raster retries. A
strictly qualified, opaque, natural-size bitmap covering an isolated DPR1
viewport can instead be drawn directly from the embedded resource. This
private raster path leaves `toSvg()` unchanged. On a 2× desktop display with
`pixelRatio: 1`, a similarly isolated JPEG can use a synchronous copy in the
first discarded draw. The final draw uses the original SVG. Complex backgrounds
continue through the frozen SVG. Firefox 117 uses two draws for embedded
SVG backgrounds. Other captures default to one draw, and an explicit value
takes precedence.

A single `toJpeg` or `toPng` call with `stabilizationAttempts: 3` clones the DOM
and fetches resources once, then rasterizes the frozen SVG in three fresh image
decode contexts. The export uses the last result and remains subject to `timeout`.

### cloneTimeSliceMs

Yield interval in milliseconds during DOM cloning and between resource steps.
The default is `16`. Set it to `0` to disable these yields. Smaller values can
improve responsiveness and increase total capture time. Individual resource,
serialization, and raster steps can take longer than the interval.

### stylesheetFilter

Return `false` to skip a stylesheet when discovering fonts, including imported
stylesheets. Inline and constructed stylesheets have a `null` URL.

```ts
const png = await htmlToImage.toPng(element, {
  stylesheetFilter: ({ href }) =>
    href === null || new URL(href).origin !== 'https://widgets.example.com',
});
```

### preferredFontFormat

The format required for font embedding. This is a useful optimisation when a webfont provider
specifies several different formats for fonts in the CSS, for example:

```css
@font-face {
  name: 'proxima-nova';
  src: url("...") format("woff2"), url("...") format("woff"), url("...") format("opentype");
}
```

Instead of embedding each format, all formats other than the one specified will be discarded. If
this option is not specified then all formats will be downloaded and embedded.

A `src` declared as a plain `url(...)` embeds the full font. For a known set of
report text, serving a WOFF2 subset with `format('woff2')` reduces the bytes to
embed. Include every character that appears in the exported content.

### waitForFonts

Wait for the target node's document to finish its current font loading and
layout before measuring and cloning the node. The wait uses the capture's
`signal` and `timeout`. Default: `false`.

```js
const blob = await htmlToImage.toBlob(node, { waitForFonts: true })
```

For variable fonts or OpenType features, a first capture can measure fallback
text before the custom font loads. Waiting before measurement lets the browser
lay out the text with the loaded font and its selected axes and features.

Set `waitForFonts` on a renderer to apply it to each capture. Font embedding
is controlled separately by `skipFonts` and `fontEmbedCSS`. [FontFaceSet.ready](https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/ready)

### fontEmbedCSS

When supplied, the library will skip the process of parsing and embedding webfont URLs in CSS,
instead using this value. This is useful when combined with `getFontEmbedCSS()` to only perform the
embedding process a single time across multiple calls to library functions.

```javascript
const fontEmbedCSS = await htmlToImage.getFontEmbedCSS(element1);
htmlToImage.toSvg(element1, { fontEmbedCSS });
htmlToImage.toSvg(element2, { fontEmbedCSS });
```

For fonts registered with `new FontFace()`, build the `@font-face` rules from
the font data your application loaded. Use self-contained data URLs and the
same font families and descriptors as on the page. See the [example combining a
registered heading with stylesheet fonts](examples/report-export/README.md#export-a-font-registered-in-javascript).

### skipAutoScale

When supplied, the library will skip the process of scaling extra large doms into the canvas object.
You may experience loss of parts of the image if set to `true` and you are exporting a very large image.

Defaults to `false`  

### type

`toBlob` requests this image format from the browser. The default is
`image/png`. Browsers use PNG for unsupported formats. Check `blob.type`
before choosing a file extension. If the canvas encoder returns no data,
`toBlob` resolves to `null`. Encoding errors such as `SecurityError` reject
the promise.

### includeStyleProperties

An array of style property names. Can be used to manually specify which style properties are included when cloning nodes. This can be useful for performance-critical scenarios.

### stylePropertiesForNode

A synchronous callback that selects computed style property names for each source element and its pseudo elements. Returning `[]` copies no computed properties; returning `undefined` copies all of them, overriding `includeStyleProperties` for that element. Existing inline styles on the copy remain.

For a known SVG-heavy scene, limit the computed styles of its paths while
leaving the rest of the capture unchanged. For example, in a chart whose paths
only need these six computed paint properties:

```js
const pathStyles = [
  'fill',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
]

const canvas = await toCanvas(node, {
  stylePropertiesForNode: (element) =>
    element.namespaceURI === 'http://www.w3.org/2000/svg' &&
    element.localName === 'path' &&
    element.closest('svg[data-chart]')
      ? pathStyles
      : undefined,
})
```

Mark the known chart SVGs with `data-chart` before capture. This is a
scene-specific optimization, not a complete SVG property list. Include any
additional properties the scene uses (for example, opacity, transforms,
markers, clip paths, masks, or CSS-driven geometry). Compare the exported
pixels with the default capture before enabling it. Return `[]` only when
the retained inline styles and stylesheets are sufficient, including when
filters remove nodes. In [issue #687](https://github.com/bubkoo/html-to-image/issues/687#issuecomment-7988184528),
this six-property selection nearly halved capture time on three phones
without changing a pixel; omitting the fill rule and stroke cap/join or
dropping all computed styles changed pixels when the stylesheet was filtered
out. Default capture behavior is unchanged.

## Browsers

Only standard lib is currently used, but make sure your browser supports:

- [Promise](https://developer.mozilla.org/en/docs/Web/JavaScript/Reference/Global_Objects/Promise)
- SVG `<foreignObject>` tag

The V2 branch runs source and built-package browser tests in Chromium, Firefox,
and Playwright WebKit on every pull request. Playwright WebKit is not a real
iPhone/iPad Safari device. See the [test architecture](docs/test-architecture.md)
and [release readiness](docs/v2-release-readiness.md) for the exact validation
scope. Large DOM performance varies by browser and fixture; the measured V2
comparison is recorded [here](docs/v2-performance.md).

*Internet Explorer is not (and will not be) supported, as it does not support SVG `<foreignObject>` tag.*

## How it works

There might some day exist (or maybe already exists?) a simple and standard way of exporting parts of the HTML to image (and then this script can only serve as an evidence of all the hoops I had to jump through in order to get such obvious thing done) but I haven't found one so far.

This library uses a feature of SVG that allows having arbitrary HTML content inside of the `<foreignObject>` tag. So, in order to render that DOM node for you, following steps are taken:

1. Clone the original DOM node recursively
2. Compute the style for the node and each sub-node and copy it to corresponding clone 
   - and don't forget to recreate pseudo-elements, as they are not cloned in any way, of course
3. Embed web fonts
   - find all the `@font-face` declarations that might represent web fonts
   - parse file URLs, download corresponding files
   - base64-encode and inline content as dataURLs
   - concatenate all the processed CSS rules and put them into one `<style>` element, then attach it to the clone
4. Embed images
   - embed image URLs in `<img>` elements
   - inline images used in `background` CSS property, in a fashion similar to fonts
5. Serialize the cloned node to XML
6. Wrap XML into the `<foreignObject>` tag, then into the SVG, then make it a data URL
7. Optionally, to get PNG content or raw pixel data as a Uint8Array, create an Image element with the SVG as a source, and render it on an off-screen canvas, that you have also created, then read the content from the canvas
8. Done!


## Things to watch out for

- If the DOM node you want to render includes a `<canvas>` element with something drawn on it, it should be handled fine, unless the canvas is [tainted](https://developer.mozilla.org/en-US/docs/Web/HTML/CORS_enabled_image) - in this case rendering will rather not succeed.
- To capture a WebGL canvas after presenting a frame, set `preserveDrawingBuffer: true` when creating the context. With xterm.js and `@xterm/addon-webgl` 0.19.0, load the addon with `new WebglAddon(true)`. [WebGL drawing buffer behavior](https://www.khronos.org/files/webgl20-reference-guide.pdf#page=1)
- Rendering will failed on huge DOM due to the dataURI [limit varies](https://stackoverflow.com/questions/695151/data-protocol-url-size-limitations/41755526#41755526).

## Contributing

For usage questions, ask in [GitHub Discussions Q&A](https://github.com/bubkoo/html-to-image/discussions/categories/q-a).

Please let us know how can we help. Do check out [issues](https://github.com/bubkoo/html-to-image/issues) for bug reports or suggestions first.

To become a contributor, please follow our [contributing guide](/CONTRIBUTING.md).

<a href="https://github.com/bubkoo/html-to-image/graphs/contributors">
  <img src="/CONTRIBUTORS.svg" alt="Contributors" width="740" />
</a>


## License

The scripts and documentation in this project are released under the [MIT License](LICENSE)
