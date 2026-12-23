import { copyDOMCollection, readDOMMethod, readDOMProperty } from './dom.js'
import { staticBitmapSize } from './snapshot-density.js'
import { rewriteSVGStyleURLs } from './svg-style-imports.js'
import { supportedSafari272 } from './webkit-fractional-grid.js'
import type { CaptureTask } from './task.js'

export interface RasterStabilizationPlan {
  readonly attempts: number
  readonly kind:
    | 'single'
    | 'explicit'
    | 'firefox-svg-background'
    | 'webkit-bitmap-background'
}

function webKitBackgroundAttempts(root: HTMLElement) {
  const seen = new Set<string>()
  let attempts = 1
  const inspectBackground = (node: Element) => {
    const style = readDOMProperty(node as HTMLElement, 'style')
    const background = readDOMProperty(style, 'backgroundImage')
    if (!/data:image\/(?:jpeg|png);base64,/i.test(background)) return false
    rewriteSVGStyleURLs(background, (url) => {
      if (attempts === 3 || seen.has(url)) return undefined
      seen.add(url)
      const source = url.replace(
        /^data:image\/(?:jpeg|png);base64,/i,
        (prefix) => prefix.toLowerCase(),
      )
      const size = staticBitmapSize(source)
      // WebKit uses asynchronous decoding above 500 KiB of decoded RGBA.
      if (size && size.width * size.height * 4 > 500 * 1024)
        attempts = Math.max(
          attempts,
          source.startsWith('data:image/png;') ? 3 : 2,
        )
      return undefined
    })
    return attempts === 3
  }
  if (inspectBackground(root)) return 3
  const descendants = copyDOMCollection(
    readDOMMethod(root, 'querySelectorAll')('[style*="data:image/" i]'),
  )
  return descendants.some(inspectBackground) ? 3 : attempts
}

export function getRasterStabilizationPlan(
  root: HTMLElement,
  explicitAttempts?: number,
): RasterStabilizationPlan {
  if (explicitAttempts != null)
    return { attempts: explicitAttempts, kind: 'explicit' }
  if (!/\bFirefox\/117\./.test(navigator.userAgent)) {
    // The first paint starts decoding large CSS bitmaps inside the SVG.
    // A fresh raster of the frozen source avoids the incomplete initial image.
    const attempts =
      supportedSafari272() &&
      navigator.platform.startsWith('Mac') &&
      !CSS.supports('-webkit-touch-callout', 'none')
        ? webKitBackgroundAttempts(root)
        : 1
    return {
      attempts,
      kind: attempts > 1 ? 'webkit-bitmap-background' : 'single',
    }
  }

  // Firefox 117 can finish decoding the outer SVG before its nested SVG
  // background paints. A second decode of the same capture restores it.
  const usesSVGBackground = (element: Element) =>
    /url\(\s*['"]?data:image\/svg\+xml[;,]/i.test(
      readDOMProperty(
        readDOMProperty(element as HTMLElement, 'style'),
        'backgroundImage',
      ),
    )
  const candidates = readDOMMethod(
    root,
    'querySelectorAll',
  )('[style*="data:image/svg+xml" i]')
  const needsRetry =
    usesSVGBackground(root) ||
    copyDOMCollection(candidates).some(usesSVGBackground)
  return {
    attempts: needsRetry ? 2 : 1,
    kind: needsRetry ? 'firefox-svg-background' : 'single',
  }
}

// The first paint is what starts the nested CSS bitmap decoder. A microtask
// (including HTMLImageElement.decode() on the outer SVG) is not a readiness
// barrier. Yield to the event loop before requesting a new SVG decode. This
// does not claim that a message task guarantees all decoder work has finished.
export function yieldAfterRasterPaint(task: CaptureTask): Promise<void> {
  task.check()
  const { signal } = task.context
  return new Promise<void>((resolve, reject) => {
    const channel = new MessageChannel()
    const clean = () => {
      channel.port1.close()
      channel.port2.close()
      signal.removeEventListener('abort', abort)
    }
    const abort = () => {
      clean()
      reject(signal.reason)
    }
    signal.addEventListener('abort', abort, { once: true })
    channel.port1.onmessage = () => {
      clean()
      resolve()
    }
    channel.port2.postMessage(undefined)
  }).then(() => task.check())
}
