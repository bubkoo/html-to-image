# Live slide thumbnails

Use [createThumbnailUpdater](thumbnail.ts) with `toJpeg` to publish a thumbnail
for the latest edit of each slide. The helper is part of this example. Copy it
into your app and pass in a synchronous state update.

```ts
import { toJpeg } from 'html-to-image'
import { createThumbnailUpdater } from './thumbnail'

export function setupThumbnails(
  publish: (id: string, jpeg: string) => void,
  reportError: (error: unknown) => void,
) {
  const thumbnails = createThumbnailUpdater(toJpeg)
  const timers = new Map<string, number>()

  function cancel(id: string) {
    window.clearTimeout(timers.get(id))
    timers.delete(id)
    thumbnails.cancel(id)
  }

  function onEdit(id: string, slide: HTMLElement) {
    cancel(id)
    const timer = window.setTimeout(() => {
      timers.delete(id)
      thumbnails
        .update(id, slide, { canvasWidth: 320, canvasHeight: 180 }, (url) =>
          publish(id, url),
        )
        .catch(reportError)
    }, 150)
    timers.set(id, timer)
  }

  function dispose() {
    timers.forEach((timer) => window.clearTimeout(timer))
    timers.clear()
    thumbnails.dispose()
  }

  return { onEdit, cancel, dispose }
}
```

Call `onEdit` when the edited slide has mounted. If the DOM update itself is
deferred, call `cancel(id)` as soon as the user edits the slide. Also cancel
before removing or replacing a slide. Call `dispose()` when the editor closes.

The delay groups keystrokes. Wait separately for application data and images
that affect layout. The helper cancels superseded work with an `AbortSignal`
and checks the active request again before publishing. This protects against
a late completion even when the encoder ignores cancellation. Synchronous
encoding can still block the page. Keep the source stable during capture and
commit the URL synchronously. The latest request reports failures through its
rejected promise, leaving the previous thumbnail in place.

Each update calls `toJpeg` once. The example uses a 320×180 bitmap for a 16:9
slide at `pixelRatio: 1`. Choose dimensions that match your slide. They scale the
bitmap while preserving the source layout. JPEG quality controls compression.
The example sets a five-second timeout. Adjust it for your workload and bound
the number of slides that export concurrently.

If a browser drops an image on its first draw, see
[stabilizationAttempts](../../README.md#stabilizationattempts). Extra draws
of one frozen capture reuse the cloned DOM and embedded resources. To exclude
icons or wait for fonts, supply your own encoder while forwarding the helper's
signal and output options.

```ts
const thumbnails = createThumbnailUpdater((node, options) =>
  toJpeg(node, { ...options, exclude: ['i'], waitForFonts: true }),
)
```

The [browser tests](../../test/browser-unit/live-thumbnail-example.test.ts)
control image resolution order and inspect the winning JPEG. The original
[Windows performance report](https://github.com/bubkoo/html-to-image/issues/403)
requires separate profiling on the affected page.
