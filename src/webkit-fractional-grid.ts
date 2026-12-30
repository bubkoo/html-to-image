import { readDOMMethod, readDOMProperty } from './dom.js'
import {
  observePictureLayer,
  type PictureLayerWitness,
} from './picture-layer-readback.js'
import { elementProperty, nodeProperty, nodeRoot } from './style-parent.js'
import type { CaptureNode } from './types.js'

// Capture the library realm's platform accessor, never a source Window's
// potentially overridden property. Applying it to a same-origin source view
// reads that view's underlying device scale without invoking its JS override.
const nativeRatioGetter = (() => {
  try {
    if (typeof window === 'undefined' || typeof Window === 'undefined') return
    const descriptor =
      Object.getOwnPropertyDescriptor(Window.prototype, 'devicePixelRatio') ||
      Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')
    const getter = descriptor?.get
    return getter &&
      /\{\s*\[native code\]\s*\}/.test(Function.prototype.toString.call(getter))
      ? getter
      : undefined
  } catch {
    return undefined
  }
})()

/** Identify the tested Safari release for private raster workarounds. */
export function supportedSafari272(userAgent?: string, vendor?: string) {
  try {
    const ua =
      userAgent ?? (typeof navigator === 'undefined' ? '' : navigator.userAgent)
    const supplier =
      vendor ?? (typeof navigator === 'undefined' ? '' : navigator.vendor)
    return (
      supplier === 'Apple Computer, Inc.' &&
      /AppleWebKit\/605\.1\.15(?:\s|$)/.test(ua) &&
      /Version\/27\.2(?:\s|$)/.test(ua) &&
      /Safari\/\d+(?:\.\d+)*(?:\s|$)/.test(ua) &&
      !/Chrome|Chromium|CriOS|Firefox|FxiOS|Edg|OPR|Opera|Android|SamsungBrowser/i.test(
        ua,
      )
    )
  } catch {
    return false
  }
}

/** Read and release the source realm synchronously; retain only its number. */
export function sourceWebKitRatio(node: CaptureNode) {
  return supportedSafari272() ? sourceDeviceRatio(node) : 0
}

export function supportsBodyPlate(node: CaptureNode) {
  try {
    return (
      navigator.vendor === 'Apple Computer, Inc.' &&
      navigator.platform.startsWith('Mac') &&
      /AppleWebKit\/605\.1\.15 \(KHTML, like Gecko\) Version\/26\.5\.2 Safari\/605\.1\.15$/.test(
        navigator.userAgent,
      ) &&
      !CSS.supports('-webkit-touch-callout', 'none') &&
      sourceDeviceRatio(node) === 2
    )
  } catch {
    return false
  }
}

function sourceDeviceRatio(node: CaptureNode) {
  try {
    const owner = nodeProperty(node, 'ownerDocument')
    const getter = Object.getOwnPropertyDescriptor(
      Document.prototype,
      'defaultView',
    )?.get
    const view =
      owner && getter
        ? (Reflect.apply(getter, owner, []) as Window | null)
        : null
    const value =
      view && nativeRatioGetter ? Reflect.apply(nativeRatioGetter, view, []) : 0
    return value === 1 || value === 2 || value === 3 ? value : 0
  } catch {
    // Optional compatibility must not reject an otherwise valid capture.
    return 0
  }
}

export interface WebKitAutoObjectPosition {
  serialized: string
  values: [number, number]
}

export interface EmbeddedImagePhase {
  x: number
  y: number
  alignedPicture?: { width: number; height: number }
  alignedAutoImage?: true
  autoObjectPosition?: WebKitAutoObjectPosition
  svgShapeViewport?: true
  svgShapeTransform?: string
  pictureLayer?: PictureLayerWitness
}

export function hasLocalTransform(value: (name: string) => string) {
  return (
    [
      'transform',
      'translate',
      'scale',
      'rotate',
      'perspective',
      'offset-path',
    ].some((name) => !['', 'none'].includes(value(name))) ||
    !['', '1', 'normal'].includes(value('zoom'))
  )
}

function hasUniformSvgViewportScale(
  value: (name: string) => string,
  geometry: number[],
  ratio: number,
  transform: string,
) {
  const width = value('width')
  const height = value('height')
  const individualScale = value('scale')
  const matrix = transform ? new DOMMatrixReadOnly(transform) : undefined
  if (
    matrix &&
    (!matrix.is2D ||
      matrix.a !== matrix.d ||
      matrix.b !== 0 ||
      matrix.c !== 0 ||
      matrix.e !== 0 ||
      matrix.f !== 0 ||
      !['', 'none'].includes(individualScale))
  )
    return false
  const scale = matrix?.a ?? Number(individualScale)
  return (
    Number.isFinite(scale) &&
    scale > 1 &&
    ['0px 0px', '0px 0px 0px'].includes(value('transform-origin')) &&
    !hasLocalTransform((name) =>
      name === 'scale' || name === 'transform' ? 'none' : value(name),
    ) &&
    value('display') === 'block' &&
    value('position') === 'absolute' &&
    value('overflow-x') === 'hidden' &&
    value('overflow-y') === 'hidden' &&
    width.endsWith('px') &&
    height.endsWith('px') &&
    parseFloat(width) * scale === geometry[2] &&
    parseFloat(height) * scale === geometry[3] &&
    geometry.every((axis) => Number.isInteger(axis * ratio * 2))
  )
}

function hasUntransformedAncestors(node: HTMLElement, picture: boolean) {
  const getStyle = readDOMMethod(window, 'getComputedStyle')
  const scrollingRoot = document.scrollingElement
  let ancestor: Element | null = node
  while (ancestor) {
    const style = getStyle(ancestor)
    const value = readDOMMethod(style, 'getPropertyValue')
    // The document root clips at the viewport already checked above.
    const viewportOverflow =
      ancestor === scrollingRoot && ancestor === document.documentElement
    if (
      elementProperty(ancestor, 'assignedSlot') ||
      elementProperty(ancestor, 'namespaceURI') !==
        'http://www.w3.org/1999/xhtml' ||
      hasLocalTransform(value) ||
      (picture &&
        (!['', '1'].includes(value('opacity')) ||
          !['', 'normal'].includes(value('mix-blend-mode')) ||
          !['', 'auto'].includes(value('clip')) ||
          [
            'filter',
            'backdrop-filter',
            'clip-path',
            'mask-image',
            'mask-border-source',
          ].some((property) => !['', 'none'].includes(value(property))))) ||
      ['overflow-x', 'overflow-y'].some((name) => {
        const overflow = value(name)
        return (
          overflow !== 'visible' &&
          !(viewportOverflow && ['auto', 'scroll'].includes(overflow))
        )
      })
    )
      return false
    ancestor = nodeProperty(ancestor, 'parentElement')
  }
  return true
}

/** Measure a paint-only SVG row on the source's device grid. */
export function sourceWebKitSVGShapeGrid(
  root: HTMLElement,
  width: number,
  height: number,
  ratio: number,
): EmbeddedImagePhase | undefined {
  if (
    (ratio !== 2 && ratio !== 3) ||
    readDOMProperty(root, 'namespaceURI') !== 'http://www.w3.org/1999/xhtml' ||
    readDOMProperty(root, 'localName') !== 'div' ||
    nodeRoot(root) !== document ||
    window !== window.top
  )
    return undefined
  const touchCallout = CSS.supports('-webkit-touch-callout', 'none')
  const desktop =
    ratio === 2 && navigator.platform.startsWith('Mac') && !touchCallout
  const iPhone = ratio === 3 && navigator.platform === 'iPhone' && touchCallout
  if (!desktop && !iPhone) return undefined
  try {
    const children = Array.from(readDOMProperty(root, 'children'))
    if (
      !children.length ||
      children.length > 64 ||
      children.some(
        (element) =>
          readDOMProperty(element, 'namespaceURI') !==
            'http://www.w3.org/2000/svg' ||
          readDOMProperty(element, 'localName') !== 'svg' ||
          readDOMMethod(element, 'querySelector')('text,foreignObject'),
      ) ||
      Array.from(readDOMProperty(root, 'childNodes')).some(
        (node) =>
          readDOMProperty(node, 'nodeType') === Node.TEXT_NODE &&
          readDOMProperty(node, 'textContent')?.trim(),
      )
    )
      return undefined

    const viewport = window.visualViewport
    if (
      !viewport ||
      viewport.scale !== 1 ||
      viewport.offsetLeft !== 0 ||
      viewport.offsetTop !== 0 ||
      !hasUntransformedAncestors(root, true)
    )
      return undefined
    const bounds = readDOMMethod(root, 'getBoundingClientRect')()
    const { left, top } = bounds
    const x = (left * ratio) % 1
    const y = (top * ratio) % 1
    const fractional = x !== 0 || y !== 0
    const onLayoutGrid = (offset: number) => Number.isInteger(offset * 64)
    const canUsePrivateViewport =
      desktop &&
      [width, height].every(Number.isInteger) &&
      [left, top].every(onLayoutGrid)
    if (fractional && !canUsePrivateViewport) return undefined
    const onGrid = (offset: number) => Number.isInteger(offset * ratio)
    let childrenNeedPrivateViewport = false
    let shapeTransform: string | undefined
    const valid =
      bounds.width === width &&
      bounds.height === height &&
      bounds.left >= 0 &&
      bounds.top >= 0 &&
      bounds.right <= viewport.width &&
      bounds.bottom <= viewport.height &&
      [bounds.width, bounds.height].every(onGrid) &&
      children.every((element) => {
        const rect = readDOMMethod(element, 'getBoundingClientRect')()
        const svg = element as SVGSVGElement
        const matrix = readDOMMethod(svg, 'getScreenCTM')()
        if (
          !matrix ||
          !(matrix.a > 0 && matrix.d > 0) ||
          matrix.b !== 0 ||
          matrix.c !== 0
        )
          return false
        const geometry = [
          rect.left - left,
          rect.top - top,
          rect.width,
          rect.height,
        ]
        const aligned = geometry.every(onGrid)
        const scaled = matrix.a !== 1 || matrix.d !== 1
        const needsViewBox =
          scaled ||
          !onGrid(matrix.e - rect.left) ||
          !onGrid(matrix.f - rect.top)
        if (needsViewBox) {
          if (!canUsePrivateViewport) return false
          const viewBox = readDOMProperty(
            readDOMProperty(svg, 'viewBox'),
            'baseVal',
          )
          if (
            !(viewBox.width > 0 && viewBox.height > 0) ||
            ![viewBox.x, viewBox.y, viewBox.width, viewBox.height].every(
              onLayoutGrid,
            )
          )
            return false
          const widthScale = rect.width / viewBox.width
          const heightScale = rect.height / viewBox.height
          let scaleX = widthScale
          let scaleY = heightScale
          let offsetX = 0
          let offsetY = 0
          if (widthScale !== heightScale) {
            const aspect = readDOMProperty(
              readDOMProperty(svg, 'preserveAspectRatio'),
              'baseVal',
            )
            const align = readDOMProperty(aspect, 'align')
            const mode = readDOMProperty(aspect, 'meetOrSlice')
            const { SVG_MEETORSLICE_MEET, SVG_MEETORSLICE_SLICE } =
              SVGPreserveAspectRatio
            if (
              align >=
                SVGPreserveAspectRatio.SVG_PRESERVEASPECTRATIO_XMINYMIN &&
              align <=
                SVGPreserveAspectRatio.SVG_PRESERVEASPECTRATIO_XMAXYMAX &&
              (mode === SVG_MEETORSLICE_MEET || mode === SVG_MEETORSLICE_SLICE)
            ) {
              const scale =
                mode === SVG_MEETORSLICE_MEET
                  ? Math.min(widthScale, heightScale)
                  : Math.max(widthScale, heightScale)
              scaleX = scale
              scaleY = scale
              // The DOM alignment constants enumerate xMin through xMax for
              // each of yMin, yMid, and yMax. Resolve the offset in viewBox units.
              const alignment =
                align - SVGPreserveAspectRatio.SVG_PRESERVEASPECTRATIO_XMINYMIN
              if (scale !== widthScale)
                offsetX =
                  ((rect.width / scale - viewBox.width) * (alignment % 3)) / 2
              if (scale !== heightScale)
                offsetY =
                  ((rect.height / scale - viewBox.height) *
                    Math.floor(alignment / 3)) /
                  2
            }
          }
          // Retain only the measured mapping specified by the authored viewBox.
          if (
            matrix.a !== scaleX ||
            matrix.d !== scaleY ||
            matrix.e !== rect.left + (offsetX - viewBox.x) * scaleX ||
            matrix.f !== rect.top + (offsetY - viewBox.y) * scaleY
          )
            return false
          if (scaled || scaleX !== widthScale || scaleY !== heightScale) {
            const style = readDOMMethod(window, 'getComputedStyle')(svg)
            const value = readDOMMethod(style, 'getPropertyValue')
            const transform = value('transform')
            const matrix = transform === 'none' ? '' : transform
            // Keep the authored scale in the dense viewport so WebKit paints
            // the fractional clip edge after applying the CSS transform.
            if (
              readDOMMethod(svg, 'hasAttribute')('transform') ||
              (hasLocalTransform(value) &&
                (fractional ||
                  (matrix !== '' && children.length !== 1) ||
                  !hasUniformSvgViewportScale(value, geometry, ratio, matrix)))
            )
              return false
            if (matrix) shapeTransform = matrix
          }
        }
        childrenNeedPrivateViewport ||= !aligned || needsViewBox
        return (
          rect.left >= bounds.left &&
          rect.top >= bounds.top &&
          rect.right <= bounds.right &&
          rect.bottom <= bounds.bottom &&
          (aligned || (canUsePrivateViewport && geometry.every(onLayoutGrid)))
        )
      })
    if (!valid) return undefined
    // The private viewport preserves fractional child geometry.
    if (!childrenNeedPrivateViewport) return { x, y }
    return {
      x,
      y,
      svgShapeViewport: true,
      ...(shapeTransform && { svgShapeTransform: shapeTransform }),
    }
  } catch {
    return undefined
  }
}

export function alignedPictureBitmapSize(
  picture: HTMLElement,
  rect: DOMRect,
  ratio: number,
) {
  const bitmap = elementProperty(
    picture,
    'lastElementChild',
  ) as HTMLImageElement | null
  if (
    !bitmap ||
    elementProperty(bitmap, 'localName') !== 'img' ||
    !readDOMProperty(bitmap, 'complete') ||
    Array.from(readDOMProperty(picture, 'children')).some(
      (child) =>
        elementProperty(child, 'localName') === 'source' &&
        Array.from(readDOMMethod(child, 'getClientRects')()).some(
          (bounds) => bounds.width !== 0 || bounds.height !== 0,
        ),
    )
  )
    return
  const bitmapRect = readDOMMethod(bitmap, 'getBoundingClientRect')()
  if (
    bitmapRect.left !== rect.left ||
    bitmapRect.top !== rect.top ||
    bitmapRect.width !== rect.width ||
    bitmapRect.height !== rect.height
  )
    return
  if (!hasUntransformedAncestors(picture, true)) return
  return {
    width: readDOMProperty(bitmap, 'naturalWidth') * ratio,
    height: readDOMProperty(bitmap, 'naturalHeight') * ratio,
  }
}

interface WebKitCSSPositionValue {
  length: number
  item(index: number): {
    primitiveType: number
    getFloatValue(unit: number): number
  } | null
}

function webKitAutoObjectPosition(image: HTMLElement) {
  try {
    const style = readDOMMethod(
      window,
      'getComputedStyle',
    )(image) as CSSStyleDeclaration & {
      getPropertyCSSValue(name: string): WebKitCSSPositionValue | null
    }
    if (readDOMProperty(style, 'objectFit') !== 'none') return
    const serialized = readDOMProperty(style, 'objectPosition')
    const parts = serialized.split(' ')
    if (
      parts.length !== 2 ||
      !parts.every((part) => /^-?\d+(?:\.\d+)?(?:px|%)$/.test(part))
    )
      return
    const list = readDOMMethod(style, 'getPropertyCSSValue')('object-position')
    if (!list || readDOMProperty(list, 'length') !== 2) return
    const item = readDOMMethod(list, 'item')
    const readAxis = (index: number) => {
      const primitive = item(index)
      // These are the legacy CSSPrimitiveValue.CSS_PERCENTAGE and CSS_PX.
      const unit = parts[index].endsWith('%') ? 2 : 5
      if (!primitive || readDOMProperty(primitive, 'primitiveType') !== unit)
        return
      const value = readDOMMethod(primitive, 'getFloatValue')(unit)
      return Number.isFinite(value) ? value : undefined
    }
    const x = readAxis(0)
    const y = readAxis(1)
    if (x !== undefined && y !== undefined)
      return { serialized, values: [x, y] } satisfies WebKitAutoObjectPosition
  } catch {
    // Engines without the legacy CSS API keep the serialized position.
  }
  return undefined
}

/** Capture the device-pixel origin of a fully visible, untransformed bitmap. */
export function sourceWebKitImagePhase(
  image: HTMLElement,
  width: number,
  height: number,
  ratio: number,
  observeAutoPosition = true,
): EmbeddedImagePhase | undefined {
  try {
    const name = elementProperty(image, 'localName')
    const picture = name === 'picture'
    const child =
      ratio === 2 &&
      name === 'div' &&
      readDOMProperty(image, 'childElementCount') === 1
        ? (readDOMProperty(image, 'firstElementChild') as HTMLImageElement)
        : undefined
    const autoImage =
      child &&
      elementProperty(child, 'localName') === 'img' &&
      readDOMProperty(child, 'complete') &&
      readDOMProperty(child, 'loading') === 'lazy' &&
      /^\s*auto(?:\s*,|\s*$)/i.test(readDOMProperty(child, 'sizes'))
    const layer =
      ratio === 2 &&
      name === 'div' &&
      readDOMMethod(image, 'querySelector')(':scope > div > picture')
    if (
      (ratio !== 2 && ratio !== 3) ||
      ![width, height].every((size) => size > 0 && Number.isInteger(size)) ||
      (name !== 'img' && !picture && !layer && !autoImage) ||
      !navigator.platform.startsWith('Mac') ||
      CSS.supports('-webkit-touch-callout', 'none') ||
      nodeRoot(image) !== document ||
      window !== window.top ||
      // Scrolling by whole device pixels preserves the viewport phase.
      ![window.scrollX, window.scrollY].every((offset) =>
        Number.isInteger(offset * ratio),
      )
    )
      return

    const viewport = window.visualViewport
    if (
      !viewport ||
      viewport.scale !== 1 ||
      viewport.offsetLeft !== 0 ||
      viewport.offsetTop !== 0
    )
      return

    const rect = Reflect.apply(
      readDOMProperty(Element.prototype, 'getBoundingClientRect'),
      image,
      [],
    ) as DOMRect
    if (
      rect.width !== width ||
      rect.height !== height ||
      rect.left < 0 ||
      rect.top < 0 ||
      rect.right > viewport.width ||
      rect.bottom > viewport.height ||
      // WebKit positions an untransformed element in 1/64 CSS-pixel units.
      ![rect.left, rect.top].every((coordinate) =>
        Number.isInteger(coordinate * 64),
      )
    )
      return
    const x = (rect.left * ratio) % 1
    const y = (rect.top * ratio) % 1
    const aligned = x === 0 && y === 0
    if (picture || layer || autoImage ? !aligned : aligned) return

    if (autoImage && child) {
      const childRect = readDOMMethod(child, 'getBoundingClientRect')()
      if (
        childRect.left === rect.left &&
        childRect.top === rect.top &&
        childRect.right <= rect.right &&
        childRect.bottom <= rect.bottom &&
        hasUntransformedAncestors(image, true)
      ) {
        const autoObjectPosition =
          observeAutoPosition && supportedSafari272()
            ? webKitAutoObjectPosition(child)
            : undefined
        return {
          x,
          y,
          alignedAutoImage: true,
          ...(autoObjectPosition ? { autoObjectPosition } : {}),
        }
      }
      return
    }

    if (layer) {
      if (document.fullscreenElement || !hasUntransformedAncestors(image, true))
        return
      const pictureLayer = observePictureLayer(image, rect, ratio)
      return pictureLayer && { x, y, pictureLayer }
    }
    if (!picture)
      return hasUntransformedAncestors(image, false) ? { x, y } : undefined
    const alignedPicture = alignedPictureBitmapSize(image, rect, ratio)
    return alignedPicture && { x, y, alignedPicture }
  } catch {
    // Geometry observation is optional for a capture.
  }
  return undefined
}

// Module state belongs to the library realm, never the captured source realm.
// Only two primitive outcomes persist. In-flight promises coalesce concurrent
// requests and are removed on settlement; failed observations are not cached.
const outcomes = new Map<number, boolean>()
const pending = new Map<number, Promise<boolean | undefined>>()

function probeSource(ratio: number, dense: boolean) {
  const edge = dense ? 4 * ratio : 4
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${edge}" height="${edge}" viewBox="0 0 ${edge} ${edge}" data-hti-grid-probe="${dense ? 'candidate' : 'baseline'}"><foreignObject width="${edge}" height="${edge}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:4px;height:4px;margin:0;padding:0;border:0;background:white;zoom:${dense ? ratio : 1}"><div style="position:absolute;left:.5px;top:.5px;width:1px;height:1px;background:blue"></div></div></foreignObject></svg>`
}

function probePixels(
  ratio: number,
  dense: boolean,
): Promise<Uint8ClampedArray | undefined> {
  return new Promise((resolve) => {
    const image = new Image()
    const canvas = document.createElement('canvas')
    const edge = 4 * ratio
    canvas.width = canvas.height = edge
    let settled = false
    const finish = (value?: Uint8ClampedArray) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      image.onload = image.onerror = null
      try {
        image.removeAttribute('src')
        canvas.width = canvas.height = 0
      } catch {
        // Cleanup refusal cannot leave a settled observation pending forever.
      }
      resolve(value)
    }
    const timer = setTimeout(() => finish(), 1000)
    image.crossOrigin = 'anonymous'
    image.decoding = 'sync'
    image.onerror = () => finish()
    image.onload = () => {
      Promise.resolve()
        .then(() => image.decode())
        .then(
          () => {
            if (settled) return
            try {
              const context = canvas.getContext('2d', {
                alpha: false,
                willReadFrequently: true,
              })
              if (
                !context ||
                image.naturalWidth !== (dense ? edge : 4) ||
                image.naturalHeight !== (dense ? edge : 4)
              )
                return finish()
              context.drawImage(image, 0, 0, edge, edge)
              finish(context.getImageData(0, 0, edge, edge).data)
            } catch {
              finish()
            }
          },
          () => finish(),
        )
    }
    try {
      image.src =
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(probeSource(ratio, dense))
    } catch {
      finish()
    }
  })
}

function matchesNativeGrid(data: Uint8ClampedArray, ratio: number) {
  // These integer bounds are fixed by independent Safari native screenshots:
  // DPR2 [1,3)^2 and DPR3 [2,5)^2. They are an empirical compatibility oracle,
  // not a claim that every engine must round half pixels the same way.
  const start = ratio === 2 ? 1 : 2
  const edge = 4 * ratio
  if (data.length !== edge * edge * 4) return false
  for (let y = 0; y < edge; y += 1) {
    for (let x = 0; x < edge; x += 1) {
      const blue =
        x >= start && x < start + ratio && y >= start && y < start + ratio
      const i = 4 * (y * edge + x)
      if (
        data[i] !== (blue ? 0 : 255) ||
        data[i + 1] !== (blue ? 0 : 255) ||
        data[i + 2] !== 255 ||
        data[i + 3] !== 255
      )
        return false
    }
  }
  return true
}

/** Probe only the already-routed Safari path, independent of source images. */
export function useWebKitGrid(ratio: number): Promise<boolean | undefined> {
  if (!supportedSafari272() || (ratio !== 2 && ratio !== 3))
    return Promise.resolve(false)
  if (outcomes.has(ratio)) return Promise.resolve(outcomes.get(ratio))
  const active = pending.get(ratio)
  if (active) return active
  const result = (async () => {
    const baseline = await probePixels(ratio, false)
    if (!baseline) return undefined
    // Revoke the private transform if a future engine already paints exactly.
    if (matchesNativeGrid(baseline, ratio)) return false
    const candidate = await probePixels(ratio, true)
    return candidate ? matchesNativeGrid(candidate, ratio) : undefined
  })()
    .catch(() => undefined)
    .then((value) => {
      if (value !== undefined) outcomes.set(ratio, value)
      return value
    })
    .finally(() => pending.delete(ratio))
  pending.set(ratio, result)
  return result
}
