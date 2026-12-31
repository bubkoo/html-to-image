import { splitCssList } from './css-list.js'
import { readDOMProperty } from './dom.js'
import { frozenPictureLayer } from './picture-layer-readback.js'
import {
  normalizeInsetShadows,
  safeInsetShadowRules,
} from './inset-shadow-snapshot.js'
import {
  bodyPlateSize,
  canReadbackPictureBitmap,
  canReframeVideoSnapshot,
  canScaleEmbeddedImage,
  canScaleSnapshot,
  hasRoundedSolidFills,
  hasSolidPolygonClip,
  safeDensityRules,
  denseAutoImage,
  staticBitmapSize,
  staticPngSize,
} from './snapshot-density.js'
import {
  hasLocalTransform,
  supportedSafari272,
  type EmbeddedImagePhase,
} from './webkit-fractional-grid.js'
import type { FractionalFixedTransform } from './root-fixed-origin.js'
import { matchVideoRaster, type VideoRaster } from './webkit-video-raster.js'
import {
  firefoxVideoDestination,
  type FirefoxVideoFrame,
} from './firefox-video-raster.js'

const htmlNS = 'http://www.w3.org/1999/xhtml'
const svgNS = 'http://www.w3.org/2000/svg'

const zero = (value: string) => !value || /^(?:0(?:px|%)?\s*)+$/.test(value)
const initial = (value: string, expected: string) =>
  !value || value === expected
const onlyAttributes = (element: Element, names: readonly string[]) =>
  Array.from(element.attributes).every(
    (attribute) =>
      attribute.namespaceURI === 'http://www.w3.org/2000/xmlns/' ||
      (!attribute.namespaceURI && names.includes(attribute.name)),
  )

function opaqueColor(value: string) {
  // CSSOM normalizes the ordinary sRGB spellings used by copied styles.
  // Other color syntaxes remain on the transparent surface.
  return (
    /^(?:black|silver|gray|white|maroon|red|purple|fuchsia|green|lime|olive|yellow|navy|blue|teal|aqua|orange)$/.test(
      value,
    ) ||
    /^rgb\(\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*\)$/.test(
      value,
    ) ||
    /^rgba\(\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*1\s*\)$/.test(
      value,
    )
  )
}

export function mayHaveOpaqueBackground(root: HTMLElement) {
  // The detached clone can still use the source iframe's DOM prototypes.
  // Keep their getters out of Firefox's property access caches.
  try {
    return (
      readDOMProperty(root, 'namespaceURI') === htmlNS &&
      readDOMProperty(root, 'localName') === 'div' &&
      opaqueColor(
        readDOMProperty(readDOMProperty(root, 'style'), 'backgroundColor'),
      )
    )
  } catch {
    return true
  }
}

function coversViewport(
  root: HTMLElement,
  viewportWidth: number,
  viewportHeight: number,
  onlyFixedImage = false,
  allowBitmapBackground = false,
  preparation?: 'wrapper' | 'layer',
) {
  const style = root.style
  const value = (name: string) => style.getPropertyValue(name)
  const layer = preparation === 'layer'
  const validClip = (name: string) =>
    initial(value(name), 'border-box') ||
    (layer && ['content-box', 'border-box, border-box'].includes(value(name)))
  // A smaller child can leave a transparent gap. Only the discarded layer
  // may use its own box. Direct pixels must still cover the whole viewport.
  const width = layer ? parseFloat(value('width')) : viewportWidth
  const height = layer ? parseFloat(value('height')) : viewportHeight
  if (
    (layer &&
      (!integralViewport(width, height) ||
        width > viewportWidth ||
        height > viewportHeight)) ||
    value('width') !== `${width}px` ||
    value('height') !== `${height}px` ||
    !['block', 'flow-root'].includes(value('display')) ||
    !initial(value('visibility'), 'visible') ||
    !initial(value('opacity'), '1') ||
    !initial(value('direction'), 'ltr') ||
    !['', 'auto', 'none'].includes(value('appearance')) ||
    !initial(value('writing-mode'), 'horizontal-tb') ||
    !initial(value('zoom'), '1') ||
    !initial(value('float'), 'none') ||
    !initial(value('content'), 'normal') ||
    !['', 'auto', 'normal'].includes(value('position-anchor')) ||
    !initial(value('position-area'), 'none') ||
    !initial(value('position-try'), 'none') ||
    !initial(value('position-visibility'), 'anchors-visible') ||
    !validClip('background-clip') ||
    !validClip('-webkit-background-clip') ||
    (!allowBitmapBackground && !initial(value('background-image'), 'none')) ||
    !initial(value('animation-name'), 'none')
  )
    return false
  const position = value('position')
  if (!['static', 'relative', 'absolute'].includes(position)) return false
  // A child's start margin can collapse through a normal-flow root and move
  // its opaque background below the viewport, despite zero root margins.
  // Only independent formatting contexts prevent that descendant movement.
  const isolated =
    root.localName === 'img' ||
    onlyFixedImage ||
    position === 'absolute' ||
    value('display') === 'flow-root' ||
    ['overflow-x', 'overflow-y'].every((name) =>
      ['hidden', 'scroll', 'auto'].includes(value(name)),
    ) ||
    /(?:^|\s)(?:layout|paint|content|strict)(?:\s|$)/.test(value('contain'))
  if (!isolated) return false
  if (
    position !== 'static' &&
    ![
      ['left', 'inset-inline-start'],
      ['top', 'inset-block-start'],
    ].every(
      (names) =>
        names.every((name) => zero(value(name))) &&
        names.some((name) => value(name)),
    )
  ) {
    // A lone positioned div with no insets starts at the foreignObject's
    // origin. A preceding text node or an authored alignment can move it.
    if (
      position !== 'absolute' ||
      root.localName !== 'div' ||
      root.parentElement?.childNodes.length !== 1 ||
      value('all') ||
      !initial(value('align-self'), 'auto') ||
      !initial(value('justify-self'), 'auto') ||
      [
        'left',
        'right',
        'top',
        'bottom',
        'inset-inline-start',
        'inset-inline-end',
        'inset-block-start',
        'inset-block-end',
      ].some((name) => value(name))
    )
      return false
  }
  const absentOrNone = [
    'transform',
    'translate',
    'rotate',
    'scale',
    'filter',
    'backdrop-filter',
    'clip-path',
    'mask-image',
    'mask-border-source',
    '-webkit-mask-box-image-source',
    'offset-path',
    '-webkit-box-reflect',
  ]
  if (
    absentOrNone.some((name) => {
      const text = value(name)
      if (
        layer &&
        name === 'clip-path' &&
        /^inset\(\d+px(?: \d+px){0,3}\)$/.test(text)
      )
        return false
      return !initial(text, 'none')
    })
  )
    return false
  if (
    ['mask-border', '-webkit-mask-box-image'].some((name) => {
      const mask = value(name)
      return mask && !/^none(?:\s|$)/.test(mask)
    })
  )
    return false
  if (!initial(value('clip'), 'auto')) return false
  if (!initial(value('mix-blend-mode'), 'normal')) return false
  const zeros = [
    'margin-top',
    'margin-right',
    'margin-bottom',
    'margin-left',
    'margin-block-start',
    'margin-block-end',
    'margin-inline-start',
    'margin-inline-end',
    'border-top-width',
    'border-right-width',
    'border-bottom-width',
    'border-left-width',
  ]
  if (zeros.some((name) => !zero(value(name)))) return false
  if (
    Array.from(style).some(
      (name) => name.includes('radius') && !zero(value(name)),
    )
  )
    return false
  const dimensions = [
    ['inline-size', `${width}px`],
    ['block-size', `${height}px`],
    ['max-width', 'none'],
    ['max-height', 'none'],
    ['max-inline-size', 'none'],
    ['max-block-size', 'none'],
  ]
  if (dimensions.some(([name, expected]) => !initial(value(name), expected)))
    return false
  return ['min-width', 'min-height', 'min-inline-size', 'min-block-size'].every(
    (name) =>
      zero(value(name)) ||
      (preparation === 'wrapper' && value(name) === 'auto'),
  )
}

function leavesCoverageUnchanged(
  rules: CSSRuleList,
  protectedElements: Element[],
): boolean {
  return Array.from(rules).every((rule) => {
    if (rule.type === CSSRule.FONT_FACE_RULE) return true
    if (rule.type === CSSRule.STYLE_RULE) {
      const styleRule = rule as CSSStyleRule
      if (styleRule.cssRules?.length) return false
      // Nested selectors and stateful/relational selectors are outside this
      // proof. Library pseudo rules still qualify by their ordinary origin.
      const selector = styleRule.selectorText
      if (/[&]|:(?!:?(?:before|after)\b)/.test(selector)) return false
      const origin = selector.replace(/::(?:before|after)\b/g, '')
      return protectedElements.every((element) => !element.matches(origin))
    }
    const group = rule as CSSGroupingRule
    return (
      !!group.cssRules &&
      leavesCoverageUnchanged(group.cssRules, protectedElements)
    )
  })
}

function parseSnapshot(source: string): Element | undefined {
  try {
    const xml = decodeURIComponent(source.slice(source.indexOf(',') + 1))
    return new DOMParser().parseFromString(xml, 'image/svg+xml').documentElement
  } catch {
    return undefined
  }
}

// The source has a generated body plate and a separate opacity group.
// Only replace the plate in a private copy when cover is an integer crop
// at backing resolution. No author selector may observe the new tag.
function synchronizeBodyPlate(svg: Element, width: number, height: number) {
  if (svg.children.length !== 2 || svg.querySelector('style, link')) return
  const layer = svg.children[0]
  const plate = layer.firstElementChild as HTMLElement | null
  const body = svg.children[1].firstElementChild as HTMLElement | null
  if (
    !plate ||
    !body ||
    layer.childNodes.length !== 1 ||
    plate.localName !== 'div' ||
    plate.hasChildNodes() ||
    body.localName !== 'body' ||
    !(+body.style.opacity > 0 && +body.style.opacity < 1)
  )
    return
  const foreground = body.style
  if (
    foreground.display !== 'block' ||
    foreground.position !== 'static' ||
    foreground.visibility !== 'visible' ||
    foreground.imageRendering !== 'auto' ||
    foreground.mixBlendMode !== 'normal' ||
    foreground.isolation !== 'auto' ||
    [
      'animation-name',
      'filter',
      'backdrop-filter',
      'mask-image',
      'clip-path',
      'transform',
    ].some((name) => foreground.getPropertyValue(name) !== 'none')
  )
    return
  const style = plate.style
  if (
    style.top !== '0px' ||
    style.left !== '0px' ||
    style.width !== `${width}px` ||
    style.height !== `${height}px` ||
    style.padding !== '0px' ||
    style.zIndex ||
    style.imageRendering ||
    style.backgroundPosition !== '50% 50%' ||
    style.backgroundSize !== 'cover' ||
    style.backgroundRepeat !== 'repeat' ||
    style.backgroundBlendMode !== 'normal' ||
    style.backgroundColor !== 'rgba(0, 0, 0, 0)'
  )
    return
  const match =
    /^url\("(data:image\/(?:png|jpeg);base64,[a-zA-Z0-9+/]+=*)"\)$/.exec(
      style.backgroundImage,
    )
  const size = match && bodyPlateSize(match[1])
  if (
    !size ||
    size.width * size.height * 4 <= 500 * 1024 ||
    size.width > 2048 ||
    size.height > 2048 ||
    size.width * size.height > 1024 * 1024
  )
    return
  // A 2:1 reduction needs a different surface. Do not resample foreground
  // text or shapes, or introduce a fractional CSS background offset.
  const half = size.width >= width * 4 && size.height >= height * 4
  const unit = half ? 4 : 2
  const x = size.width - width * unit
  const y = size.height - height * unit
  if (x < 0 || y < 0 || (x && y) || x % (unit * 2) || y % (unit * 2)) return
  if (
    half &&
    (body.hasChildNodes() ||
      foreground.content !== 'normal' ||
      foreground.appearance !== 'none' ||
      foreground.borderImageSource !== 'none' ||
      foreground.boxShadow !== 'none' ||
      foreground.outlineStyle !== 'none' ||
      ['top', 'right', 'bottom', 'left'].some(
        (side) =>
          foreground.getPropertyValue('border-' + side + '-width') !== '0px',
      ))
  )
    return
  // The placeholder is transparent. WebKit consults the host's decoding
  // mode when drawing the CSS background, which remains the only paint.
  const img = svg.ownerDocument.createElementNS(htmlNS, 'img')
  img.setAttribute('decoding', 'sync')
  img.setAttribute(
    'src',
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==',
  )
  img.setAttribute('style', plate.getAttribute('style')!)
  layer.replaceChild(img, plate)
  return half ? 'half' : 'original'
}

function hasLinearGradientBackground(svg: Element, allowNonRepeating: boolean) {
  // Cloned backgrounds are inline declarations. Qualify the actual image
  // layer so text, custom properties and image URLs cannot select this context.
  const gradient = allowNonRepeating
    ? /^(?:repeating-)?linear-gradient\(/i
    : /^repeating-linear-gradient\(/i
  try {
    const candidates = svg.querySelectorAll('[style*="linear-gradient(" i]')
    return Array.from(candidates).some((candidate) => {
      const value = (candidate as HTMLElement).style?.backgroundImage
      return (
        !!value && splitCssList(value).some((layer) => gradient.test(layer))
      )
    })
  } catch {
    return false
  }
}

function integralViewport(width: number, height: number) {
  return (
    width > 0 &&
    height > 0 &&
    Number.isInteger(width) &&
    Number.isInteger(height)
  )
}

const hasDefaultViewport = (svg: Element, width: number, height: number) =>
  svg.namespaceURI === svgNS &&
  svg.localName === 'svg' &&
  svg.getAttribute('width') === `${width}` &&
  svg.getAttribute('height') === `${height}` &&
  svg.getAttribute('viewBox') === `0 0 ${width} ${height}` &&
  onlyAttributes(svg, ['width', 'height', 'viewBox'])

function viewportContents(svg: Element, width: number, height: number) {
  if (!hasDefaultViewport(svg, width, height)) return
  const children = Array.from(svg.children)
  const foreign = children.find((node) => node.localName === 'foreignObject')
  const root = foreign?.firstElementChild as HTMLElement | undefined
  if (
    children.some(
      (child) =>
        child !== foreign &&
        (child.namespaceURI !== svgNS || child.localName !== 'style'),
    ) ||
    !foreign ||
    foreign.namespaceURI !== svgNS ||
    foreign.getAttribute('width') !== '100%' ||
    foreign.getAttribute('height') !== '100%' ||
    foreign.getAttribute('x') !== '0' ||
    foreign.getAttribute('y') !== '0' ||
    !onlyAttributes(foreign, [
      'width',
      'height',
      'x',
      'y',
      'externalResourcesRequired',
    ]) ||
    foreign.children.length !== 1 ||
    !root ||
    root.namespaceURI !== htmlNS ||
    root.hasAttribute('hidden') ||
    root.hasAttribute('popover') ||
    (root.hasAttribute('dir') && root.getAttribute('dir') !== 'ltr')
  )
    return
  return { foreign, root }
}

const fixedBackgroundWidth = /^(\d+)px(?: auto)?$/

// Avoid reparsing the frozen SVG for ordinary backgrounds. This hint never
// replaces the layout and resource checks on the serialized snapshot.
export function mayHaveDownscaledBackground(node: Element) {
  try {
    if (readDOMProperty(node, 'localName') !== 'div') return false
    const style = readDOMProperty(node as HTMLElement, 'style')
    return fixedBackgroundWidth.test(readDOMProperty(style, 'backgroundSize'))
  } catch {
    return false
  }
}

export type BitmapSampling = 'aligned' | 'unaligned'

// A single opaque layer must cover the entire capture. An optional JPEG
// downscale uses the visible source rectangle for WebKit's CSS sampling.
// Not a general CSS background renderer: any other geometry or content keeps
// the normal frozen SVG path. Opacity and natural size are checked at draw time.
export function plainBitmapBackground(
  source: string,
  width: number,
  height: number,
  sampling?: BitmapSampling,
) {
  return isolatedBitmap(source, width, height, sampling ?? 'direct')
}

function isolatedBitmap(
  source: string,
  width: number,
  height: number,
  pass: 'direct' | BitmapSampling | 'discarded' | 'png',
  naturalSecondLayer = false,
) {
  if (
    source.length > 1_000_000 ||
    ![width, height].every(Number.isSafeInteger) ||
    width <= 0 ||
    height <= 0 ||
    width * height > 1024 * 1024
  )
    return undefined
  try {
    const svg = parseSnapshot(source)
    if (!svg || svg.childNodes.length !== 1 || svg.querySelector('style, link'))
      return undefined
    const contents = viewportContents(svg, width, height)
    if (!contents || contents.foreign.childNodes.length !== 1) return undefined
    const { root } = contents
    if (root.childNodes.length > 1) return undefined
    const child = root.firstElementChild as HTMLElement | null
    if (
      (root.childNodes.length && !child) ||
      (child && child.childNodes.length)
    )
      return undefined
    const image = child || root
    const sampled = pass === 'aligned' || pass === 'unaligned'
    const prepareChild = pass === 'discarded' && !!child
    const nodes = child ? [root, child] : [root]
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i]
      const style = node.style
      const value = (name: string) => style.getPropertyValue(name)
      // A flex/grid item can serialize as an independent flow-root with
      // automatic minimums. Only the discarded pass may prepare that resource.
      // Leave the final crop, minimums and layout to the original SVG.
      const layer = prepareChild && node === image
      const contentClip =
        layer &&
        value('background-clip') === 'content-box' &&
        value('box-sizing') === 'border-box'
      const allowedPadding = (side: string) => {
        const text = value('padding-' + side)
        return zero(text) || (contentClip && /^\d+px$/.test(text))
      }
      const discardedFlowRoot =
        pass === 'discarded' &&
        node === root &&
        !!child &&
        value('display') === 'flow-root'
      if (
        node.namespaceURI !== htmlNS ||
        node.localName !== 'div' ||
        !onlyAttributes(node, ['style', 'id', 'class']) ||
        !coversViewport(
          node,
          width,
          height,
          true,
          node === image,
          discardedFlowRoot ? 'wrapper' : layer ? 'layer' : undefined,
        ) ||
        value('position') !== 'static' ||
        (!discardedFlowRoot && value('display') !== 'block') ||
        value('overflow-x') !== 'visible' ||
        value('overflow-y') !== 'visible' ||
        !initial(value('image-orientation'), 'from-image') ||
        !initial(value('image-rendering'), 'auto') ||
        (sampled &&
          (!initial(value('column-count'), 'auto') ||
            !initial(value('column-width'), 'auto'))) ||
        ((layer || sampled) && !initial(value('image-resolution'), '1dppx')) ||
        (!initial(value('background-blend-mode'), 'normal') &&
          !(
            layer &&
            naturalSecondLayer &&
            value('background-blend-mode') === 'normal, normal'
          )) ||
        !initial(value('box-shadow'), 'none') ||
        !initial(value('outline-style'), 'none') ||
        !initial(value('border-image-source'), 'none') ||
        !initial(value('content-visibility'), 'visible') ||
        !['top', 'right', 'bottom', 'left'].every(allowedPadding) ||
        // A clone callback can append logical declarations after the copied
        // physical longhands. Inert CSSOM does not resolve that cascade.
        !['inline-start', 'inline-end', 'block-start', 'block-end'].every(
          (side) =>
            allowedPadding(side) && zero(value('border-' + side + '-width')),
        )
      )
        return undefined
    }
    const style = image.style
    const value = (name: string) => style.getPropertyValue(name)
    let background = value('background-image')
    const layered = prepareChild && naturalSecondLayer
    if (layered) {
      const layers = splitCssList(background)
      if (
        layers.length !== 2 ||
        !/^linear-gradient\(/i.test(layers[0]) ||
        !/^\d+px \d+px, auto(?: auto)?$/.test(value('background-size'))
      )
        return undefined
      background = layers[1]
    }
    const paint = (name: string) => {
      const text = value('background-' + name)
      if (!layered) return text
      const list = splitCssList(text)
      return list[1] ?? list[0]
    }
    const position = paint('position')
    const repeat = paint('repeat')
    // Never prime a scaled bitmap on the discarded pass. Only a single
    // non-repeating, origin-aligned image may be sampled directly.
    const cssSize = paint('size')
    const scaled =
      sampled && repeat === 'no-repeat' && fixedBackgroundWidth.exec(cssSize)
    if (
      (sampled ? !scaled : !['auto', 'auto auto'].includes(cssSize)) ||
      (!['0% 0%', '0px 0px', '0 0'].includes(position) &&
        !(
          prepareChild &&
          repeat === 'no-repeat' &&
          /^\d+px \d+px$/.test(position)
        )) ||
      !['repeat', 'no-repeat'].includes(repeat) ||
      paint('attachment') !== 'scroll' ||
      paint('origin') !== 'padding-box'
    )
      return undefined
    const url =
      /^url\(["']?(data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+)["']?\)$/.exec(
        background,
      )?.[1]
    if (!url) return undefined
    // Preserve the original decode path for color-managed PNGs. Warming a
    // gAMA image can change the final SVG-to-canvas rounding in WebKit.
    const size =
      pass === 'png' ? staticPngSize(url, 'alpha') : staticBitmapSize(url)
    // Bound the decoded input as well as the viewport. A small data URL
    // can still describe an image with a very large backing store.
    if (
      !size ||
      size.width < width ||
      (!scaled && size.height < height) ||
      size.width * size.height > 2048 * 2048
    )
      return undefined
    if (scaled) {
      if (!url.startsWith('data:image/jpeg;base64,')) return undefined
      const tileWidth = Number(scaled[1])
      // WebKit's Image::drawTiled stores the scale in a FloatSize before
      // dividing the visible rect by it. Even a complete tile can sample
      // differently if the result is clamped to the encoded dimensions.
      const sourceRect = (
        imageWidth: number,
        imageHeight: number,
        tileHeight: number,
        visibleHeight = height,
      ) => ({
        width: Math.fround(width / Math.fround(tileWidth / imageWidth)),
        height: Math.fround(
          visibleHeight / Math.fround(tileHeight / imageHeight),
        ),
      })
      const cropFor = (
        imageWidth: number,
        imageHeight: number,
        transposed = false,
      ) => {
        const heightAtScale = (tileWidth * imageHeight) / imageWidth
        if (
          tileWidth * 8 < imageWidth ||
          tileWidth < width ||
          heightAtScale < height
        )
          return undefined

        // Keep the original eligibility test before decoding. Only a confirmed
        // swap at a device-aligned origin can use the wider downscale range.
        const snap = transposed && pass === 'aligned'
        if (
          snap
            ? tileWidth >= imageWidth
            : tileWidth * 2 > imageWidth || !Number.isInteger(heightAtScale)
        )
          return undefined
        // At DPR 2 WebKit snaps the background tile's far edge to the
        // nearest device pixel before computing the visible source rectangle.
        const tileHeight = snap
          ? Math.round(heightAtScale * 2) / 2
          : heightAtScale
        return sourceRect(imageWidth, imageHeight, tileHeight)
      }
      const crop = cropFor(size.width, size.height)
      if (!crop) {
        const backdrop = value('background-color')
        const scaledHeight = (tileWidth * size.height) / size.width
        if (
          pass !== 'aligned' ||
          tileWidth !== width ||
          size.width <= size.height ||
          tileWidth * 8 < size.width ||
          tileWidth * 2 > size.width ||
          tileWidth >= size.height ||
          !Number.isInteger(scaledHeight) ||
          !opaqueColor(backdrop)
        )
          return undefined
        const metadata = staticBitmapSize(url, true)
        if (!metadata) return undefined
        if (metadata.orientation === 'encoded') {
          // The full tile ends on a row boundary. Only its own opaque
          // background color may show through below it.
          if (scaledHeight >= height) return undefined
          return {
            url,
            ...size,
            crop: sourceRect(
              size.width,
              size.height,
              scaledHeight,
              scaledHeight,
            ),
            transposedCrop: undefined,
            drawHeight: scaledHeight,
            backdrop,
          }
        }
        // An oriented JPEG may cover the viewport after all.
        const transposedCrop = cropFor(size.height, size.width, true)
        if (transposedCrop)
          return { url, ...size, crop: undefined, transposedCrop }
        const tileHeight =
          Math.round((2 * tileWidth * size.width) / size.height) / 2
        // A half-covered row can also be followed by empty rows.
        if (tileHeight >= height || Number.isInteger(tileHeight))
          return undefined
        return {
          url,
          ...size,
          crop: undefined,
          transposedCrop: sourceRect(
            size.height,
            size.width,
            tileHeight,
            tileHeight,
          ),
          drawHeight: tileHeight,
          backdrop,
        }
      }
      return {
        url,
        ...size,
        crop,
        transposedCrop: cropFor(size.height, size.width, true),
      }
    }
    return { url, ...size, crop: undefined, transposedCrop: undefined }
  } catch {
    // An unsupported snapshot is still rendered using the original SVG.
    return undefined
  }
}

// On a high-density device exporting at 1x, leave the final SVG untouched.
// WebKit can synchronously decode the same bitmap in a preceding layer
// during the existing first draw. That canvas is always discarded.
export function firstBitmapPass(
  source: string,
  width: number,
  height: number,
  naturalSecondLayer = false,
  format: 'jpeg' | 'png' = 'jpeg',
) {
  // PNG preparation is limited to the simple, unscaled single-layer proof.
  // The extra layout cases supported for JPEG remain separate.
  const bitmap = isolatedBitmap(
    source,
    width,
    height,
    format === 'png' ? 'png' : 'discarded',
    naturalSecondLayer,
  )
  if (!bitmap || !bitmap.url.startsWith(`data:image/${format};base64,`)) return
  const start = source.indexOf('%3CforeignObject%20')
  if (start < 0) return
  const layer = encodeURIComponent(
    `<foreignObject width="${width}" height="${height}">` +
      `<img xmlns="${htmlNS}" decoding="sync" style="display:block;width:${bitmap.width}px;height:${bitmap.height}px" src="${bitmap.url}"/>` +
      '</foreignObject>',
  )
  if (source.length + layer.length > 1_000_000) return
  return source.slice(0, start) + layer + source.slice(start)
}

// Preserve the original deep import and its JPEG-only default.
export { firstBitmapPass as firstJPEGPass }

function reframeUpsampledContain(
  svg: Element,
  contents: NonNullable<ReturnType<typeof viewportContents>>,
  image: HTMLImageElement,
  raster: VideoRaster,
  width: number,
  height: number,
) {
  const { upsampledContain } = raster
  const { foreign, root } = contents
  if (
    !upsampledContain ||
    !coversViewport(root, width, height, true) ||
    Array.from(root.childNodes).some(
      (child) => child.nodeType === Node.TEXT_NODE && child.textContent,
    ) ||
    ![root, image].every(
      ({ style }) =>
        opaqueColor(style.backgroundColor) &&
        initial(style.backgroundImage, 'none') &&
        initial(style.backgroundClip, 'border-box') &&
        initial(style.getPropertyValue('-webkit-background-clip'), 'border-box') &&
        initial(style.outlineStyle, 'none'),
    )
  )
    return false

  const [clipLeft, clipTop, clipRight, clipBottom] = upsampledContain.clip
  const [left, top, right, bottom] = upsampledContain.frame
  const boxLeft = Math.round(clipLeft)
  const boxTop = Math.round(clipTop)
  const clip = root.ownerDocument.createElementNS(htmlNS, 'div') as HTMLElement
  clip.style.cssText =
    `display:block;position:absolute;left:${boxLeft}px;top:${boxTop}px;` +
    `width:${Math.round(clipRight) - boxLeft}px;height:${Math.round(clipBottom) - boxTop}px;` +
    'overflow:hidden'
  clip.style.backgroundColor = image.style.backgroundColor
  image.style.cssText =
    `display:block;position:absolute;left:${left - boxLeft}px;top:${top - boxTop}px;` +
    `width:${right - left}px;height:${bottom - top}px;object-fit:fill`
  // The background uses rounded device edges. Keep the media's authored
  // fractional clip within that box while sampling the fitted integer frame.
  image.style.clipPath = `inset(${clipTop - top}px ${right - clipRight}px ${bottom - clipBottom}px ${clipLeft - left}px)`
  if (!image.style.clipPath) return false
  image.setAttribute(
    'src',
    raster.bitmap.replace(/;base64,/i, ';hti-device-grid=1;base64,'),
  )
  image.replaceWith(clip)
  clip.append(image)

  const deviceWidth = String(width * 3)
  const deviceHeight = String(height * 3)
  svg.setAttribute('width', deviceWidth)
  svg.setAttribute('height', deviceHeight)
  svg.setAttribute('viewBox', `0 0 ${deviceWidth} ${deviceHeight}`)
  svg.setAttribute('preserveAspectRatio', 'none')
  foreign.setAttribute('width', deviceWidth)
  foreign.setAttribute('height', deviceHeight)
  root.style.width = `${deviceWidth}px`
  root.style.height = `${deviceHeight}px`
  root.style.inlineSize = `${deviceWidth}px`
  root.style.blockSize = `${deviceHeight}px`
  return true
}

function patternShapeViewport(
  svg: Element,
  width: number,
  height: number,
  shapeTransform?: string,
) {
  const contents = viewportContents(svg, width, height)
  const root = contents?.root
  if (!root || root.localName !== 'div' || svg.children.length !== 1)
    return undefined
  // External references append a definitions host after the authored SVG.
  const transformed = shapeTransform ? root.firstElementChild : null
  if (shapeTransform && transformed?.localName !== 'svg') return undefined
  const shapes = [
    'rect',
    'circle',
    'ellipse',
    'path',
    'polygon',
    'polyline',
    'svg',
    'use',
    'g',
    'defs',
    'pattern',
    'symbol',
  ]
  const elements = Array.from(root.querySelectorAll('*'))
  if (
    elements.length > 128 ||
    elements.some(
      (element) =>
        element.namespaceURI !== svgNS || !shapes.includes(element.localName),
    ) ||
    Array.from(root.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    )
  )
    return undefined
  const effects = [
    ['opacity', '1'],
    ['fill-opacity', '1'],
    ['stroke', 'none'],
    ['filter', 'none'],
    ['clip', 'auto'],
    ['clip-path', 'none'],
    ['mask-image', 'none'],
    ['background-image', 'none'],
    ['box-shadow', 'none'],
    ['mix-blend-mode', 'normal'],
    ['animation-name', 'none'],
  ]
  const valid = [root, ...elements].every((element) => {
    const { style } = element as HTMLElement | SVGElement
    const cssTransform = style.getPropertyValue('transform')
    if (
      effects.some(
        ([property, expected]) =>
          !initial(style.getPropertyValue(property), expected) ||
          !initial(element.getAttribute(property) || '', expected),
      )
    )
      return false
    if (element === transformed) {
      if (
        cssTransform !== shapeTransform ||
        !['0px 0px', '0px 0px 0px'].includes(style.transformOrigin) ||
        hasLocalTransform((name) =>
          name === 'transform' ? 'none' : style.getPropertyValue(name),
        ) ||
        element.hasAttribute('transform')
      )
        return false
    } else if (!initial(cssTransform, 'none')) return false
    if (element === root)
      return (
        initial(style.backgroundColor, 'rgba(0, 0, 0, 0)') ||
        opaqueColor(style.backgroundColor)
      )
    const name = element.localName
    const transform = element.getAttribute('transform')
    if (transform && !/^translate\(-?\d+(?:[ ,]+-?\d+)?\)$/.test(transform))
      return false
    if (name !== 'pattern') return true
    const tile = element.firstElementChild
    const fill =
      (tile as SVGElement | null)?.style.fill || tile?.getAttribute('fill')
    return (
      element.childElementCount === 1 &&
      element.getAttribute('patternUnits') === 'userSpaceOnUse' &&
      !element.hasAttribute('patternTransform') &&
      onlyAttributes(element, ['id', 'width', 'height', 'patternUnits']) &&
      tile?.localName === 'rect' &&
      zero(tile.getAttribute('x') || '') &&
      zero(tile.getAttribute('y') || '') &&
      !tile.hasAttribute('rx') &&
      !tile.hasAttribute('ry') &&
      tile.getAttribute('width') === element.getAttribute('width') &&
      tile.getAttribute('height') === element.getAttribute('height') &&
      !!fill &&
      opaqueColor(fill)
    )
  })
  return valid ? contents : undefined
}

function canReadbackIsolatedPicture(
  svg: Element,
  width: number,
  height: number,
  ratio: number,
  natural: { width: number; height: number },
) {
  try {
    if (svg.children.length !== 1) return false
    const contents = viewportContents(svg, width, height)
    const root = contents?.root
    if (
      !root ||
      root.localName !== 'picture' ||
      root.style.position !== 'static' ||
      !opaqueColor(root.style.backgroundColor) ||
      !initial(root.style.whiteSpace, 'normal') ||
      !initial(root.style.boxShadow, 'none') ||
      !initial(root.style.outlineStyle, 'none') ||
      ['top', 'right', 'bottom', 'left'].some(
        (side) => !zero(root.style.getPropertyValue('padding-' + side)),
      ) ||
      !coversViewport(root, width, height, true) ||
      Array.from(root.childNodes).some(
        (node) =>
          node.nodeType !== Node.ELEMENT_NODE &&
          node.nodeType !== Node.COMMENT_NODE &&
          !(
            node.nodeType === Node.TEXT_NODE &&
            /^[\t\n\f\r ]*$/.test(node.textContent || '')
          ),
      )
    )
      return false
    const image = root.lastElementChild as HTMLElement | null
    const sources = Array.from(root.children).slice(0, -1) as HTMLElement[]
    if (
      !image ||
      image.localName !== 'img' ||
      image.namespaceURI !== htmlNS ||
      !coversViewport(image, width, height) ||
      sources.some(
        (source) =>
          source.localName !== 'source' ||
          source.namespaceURI !== htmlNS ||
          source.childNodes.length ||
          !['', 'none', 'inline'].includes(source.style.display) ||
          !initial(source.style.boxShadow, 'none') ||
          !initial(source.style.outlineStyle, 'none') ||
          !initial(source.style.filter, 'none'),
      )
    )
      return false
    const active = sources.filter((source) => source.getAttribute('srcset'))
    return (
      active.length === 1 &&
      !active[0].hasAttribute('media') &&
      canReadbackPictureBitmap(
        image,
        active[0].getAttribute('srcset')!,
        width,
        height,
        ratio,
        natural,
      )
    )
  } catch {
    return false
  }
}

/** Prove coverage from the final serialized snapshot; never from the source. */
function inspectOpaqueSnapshot(
  svg: Element | undefined,
  width: number,
  height: number,
  visit?: (
    svg: SVGElement,
    root: HTMLElement,
    rulesSafe: boolean,
    densityRulesSafe: boolean,
    transparent: boolean,
    videoFrame: HTMLImageElement | undefined,
  ) => void,
  checkDensity = false,
  checkTransparent = false,
  videoRaster?: VideoRaster,
) {
  if (!svg) return false
  let parserStyle: HTMLStyleElement | undefined
  try {
    const contents = viewportContents(svg, width, height)
    if (!contents || contents.root.localName !== 'div') return false
    const { root, foreign } = contents
    const color = root.style.backgroundColor
    const opaqueBackground = opaqueColor(color)
    const transparent =
      checkTransparent && ['transparent', 'rgba(0, 0, 0, 0)'].includes(color)
    if (
      (!opaqueBackground && !transparent) ||
      !coversViewport(root, width, height)
    )
      return false
    const videoFrame = videoRaster && matchVideoRaster(root, videoRaster)
    if (
      root.querySelector(
        'canvas,video,audio,iframe,object,embed,link,script',
      ) ||
      (!videoFrame && root.querySelector('img')) ||
      Array.from(root.querySelectorAll('*')).some(
        (node) => node.namespaceURI !== htmlNS,
      )
    )
      return false
    const styles = Array.from(svg.querySelectorAll('style'))
    if (videoFrame && styles.length) return false
    const parserDocument = document.implementation.createHTMLDocument()
    parserStyle = parserDocument.createElement('style')
    parserDocument.head.append(parserStyle)
    let rulesSafe = true
    let densityRulesSafe = true
    const validStyles = styles.every((style) => {
      const text = style.textContent || ''
      // Reject resource-bearing or escaped syntax before inert CSSOM parsing.
      if (/@import\b|@namespace\b|\\/i.test(text)) return false
      parserStyle!.textContent = text
      const rules = parserStyle!.sheet?.cssRules
      if (rules && visit) {
        try {
          // Consume each live sheet before replacing the parser's text.
          rulesSafe = rulesSafe && safeInsetShadowRules(rules, root)
        } catch {
          rulesSafe = false
        }
        if (checkDensity) {
          try {
            densityRulesSafe = densityRulesSafe && safeDensityRules(rules, root)
          } catch {
            densityRulesSafe = false
          }
        }
      }
      return !!rules && leavesCoverageUnchanged(rules, [svg, foreign, root])
    })
    if (validStyles) {
      try {
        visit?.(
          svg as unknown as SVGElement,
          root,
          rulesSafe,
          densityRulesSafe,
          transparent,
          videoFrame,
        )
      } catch {
        // Optional private normalization cannot weaken the coverage proof.
      }
    }
    // If the dense probe fails, an image keeps its ordinary canvas context.
    return validStyles && opaqueBackground && !videoFrame
  } catch {
    return false
  } finally {
    parserStyle?.remove()
  }
}

export function isOpaqueSnapshot(
  source: string,
  width: number,
  height: number,
) {
  const svg = integralViewport(width, height)
    ? parseSnapshot(source)
    : undefined
  return !!svg && inspectOpaqueSnapshot(svg, width, height)
}

function foldFractionalFixed(
  svg: Element,
  fractional: ReadonlyMap<string, FractionalFixedTransform>,
  width: number,
  height: number,
) {
  const contents = viewportContents(svg, width, height)
  if (!contents || svg.querySelector('style, link')) return false
  if (contents.root.localName !== 'div') return false
  const fixed = Array.from(contents.root.children).filter(
    (node) => (node as HTMLElement).style?.position === 'fixed',
  )
  if (!fixed.length || fixed.length !== fractional.size) return false
  const children = Array.from(contents.root.children)
  const changes: { style: CSSStyleDeclaration; left: string; top: string }[] = []
  let changed = false
  for (let index = 0; index < fixed.length; index += 1) {
    const node = fixed[index]
    const path = `${children.indexOf(node)}`
    const transform = fractional.get(path)
    if (!transform) return false
    const style = (node as HTMLElement).style
    if (style.position !== 'fixed') return false
    const matrix = style.transform
    if (matrix === 'none') continue
    const match = /^matrix\(1, 0, 0, 1, ([^,]+), ([^)]+)\)$/.exec(
      matrix,
    )
    if (
      !match ||
      Number(match[1]) !== transform.x ||
      Number(match[2]) !== transform.y
    )
      return false
    const left = parseFloat(style.left)
    const top = parseFloat(style.top)
    if (!Number.isFinite(left) || !Number.isFinite(top)) return false
    changes.push({
      style,
      left: `${left + transform.x}px`,
      top: `${top + transform.y}px`,
    })
    changed = true
  }
  changes.forEach(({ style, left, top }) => {
    style.setProperty('left', left)
    style.setProperty('top', top)
    style.setProperty('transform', 'matrix(1, 0, 0, 1, 0, 0)')
    style.setProperty('transform-origin', '0 0')
  })
  return changed
}

function reframeFirefoxVideo(
  svg: Element,
  frame: FirefoxVideoFrame,
  width: number,
  height: number,
) {
  const contents = viewportContents(svg, width, height)
  if (
    !contents ||
    contents.root.localName !== 'div' ||
    svg.children.length !== 1
  )
    return false
  const { root } = contents
  const dest = firefoxVideoDestination(root, frame)
  if (
    !dest ||
    !coversViewport(root, width, height) ||
    !canReframeVideoSnapshot(root, dest.image)
  )
    return false

  // Gecko's replaced image uses object-position as its sampling anchor. Give
  // the decoded frame the video's explicit destination and clip separately.
  const owner = svg.ownerDocument
  const clip = owner.createElementNS(htmlNS, 'div') as HTMLDivElement
  clip.setAttribute('style', dest.image.getAttribute('style') || '')
  clip.style.setProperty('overflow', 'hidden')
  const image = owner.createElementNS(htmlNS, 'img') as HTMLImageElement
  image.setAttribute('src', frame.source)
  image.setAttribute('decoding', 'sync')
  image.style.cssText =
    `position:absolute;display:block;left:${dest.left}px;top:${dest.top}px;` +
    `width:${dest.width}px;height:${dest.height}px;object-fit:fill;object-position:50% 50%`
  clip.append(image)
  root.replaceChild(clip, dest.image)
  return true
}

/** Reuse the coverage parser; retain only the serialized private image. */
export function prepareRasterSnapshot(
  source: string,
  width: number,
  height: number,
  pixelRatio: number,
  canvasWidth: number,
  canvasHeight: number,
  nativeRatio = 0,
  fillScaledViewport = false,
  videoViewport?: { width: number; height: number },
  videoRaster?: VideoRaster,
  firefoxVideoFrame?: FirefoxVideoFrame,
  embeddedImagePhase?: EmbeddedImagePhase,
  svgShapeReadback?: EmbeddedImagePhase,
  opaqueBackgroundPossible = true,
  fractionalFixed?: ReadonlyMap<string, FractionalFixedTransform>,
  bodyPlate = false,
) {
  let rasterSource = source
  let denseSource: string | undefined
  let denseImageSmoothingQuality: 'high' | undefined
  let denseCrop: EmbeddedImagePhase | undefined
  let appliedVideoViewport: typeof videoViewport
  let normalizeRaster = false
  let videoReadback = false
  const serialize = (svg: Element) =>
    source.slice(0, source.indexOf(',') + 1) +
    encodeURIComponent(new XMLSerializer().serializeToString(svg))
  const sameDimensions = canvasWidth === width && canvasHeight === height
  const eligible =
    source.length <= 1_000_000 &&
    [1, 2, 3].includes(pixelRatio) &&
    sameDimensions
  // The dense video viewport decodes the compact frame, not the original
  // full-resolution PNG. Bound what the private decoder will receive.
  const videoEligible =
    !!videoRaster &&
    sameDimensions &&
    source.length -
      videoRaster.source.length +
      encodeURIComponent(videoRaster.bitmap).length <=
      1_000_000
  const nativeWidth = width * nativeRatio
  const nativeHeight = height * nativeRatio
  const fitsNativeViewport = (w: number, h: number) =>
    w <= 2048 && h <= 2048 && w * h <= 1024 * 1024
  const boundedNativeViewport = fitsNativeViewport(nativeWidth, nativeHeight)
  const densityEligible =
    (eligible || videoEligible) &&
    [2, 3].includes(nativeRatio) &&
    (pixelRatio === 1 || pixelRatio === nativeRatio) &&
    boundedNativeViewport
  const coverageEligible = integralViewport(width, height)
  // Desktop WebKit's default canvas can change the colors of ordinary linear
  // gradients in SVG images. Native DPR3 on iOS needs the default context for
  // repeating gradients.
  const safari = supportedSafari272()
  const macSafari = safari && navigator.platform.startsWith('Mac')
  const safariGradient = safari && /linear-gradient\(/i.test(source)
  const roundedCandidate =
    macSafari &&
    eligible &&
    boundedNativeViewport &&
    [1, 2].includes(nativeRatio) &&
    pixelRatio === nativeRatio &&
    /border-(?:top|bottom)-(?:left|right)-radius/i.test(source)
  const polygonCandidate =
    macSafari &&
    eligible &&
    coverageEligible &&
    boundedNativeViewport &&
    pixelRatio === nativeRatio &&
    /clip-path%3a(?:%20)*polygon\(/i.test(source)
  const touchCallout =
    safari &&
    (safariGradient ||
      densityEligible ||
      roundedCandidate ||
      polygonCandidate) &&
    CSS.supports('-webkit-touch-callout', 'none')
  const desktopSafariGradient = safariGradient && !touchCallout
  const roundedReadback = roundedCandidate && !touchCallout
  // Transparent edges match the native desktop DPR2 grid with a dense
  // viewport. DPR3 still has different sampling with this transform.
  const transparentDensity =
    macSafari &&
    !touchCallout &&
    nativeRatio === 2 &&
    pixelRatio === nativeRatio &&
    densityEligible
  const gradientCandidate =
    safariGradient &&
    (desktopSafariGradient || /repeating-linear-gradient\(/i.test(source)) &&
    !(pixelRatio === 3 && nativeRatio === 3 && touchCallout)
  // A plain transparent snapshot cannot satisfy the opaque canvas proof.
  // The private paint paths still inspect the full image when eligible.
  const needsViewport =
    coverageEligible &&
    (opaqueBackgroundPossible ||
      densityEligible ||
      roundedReadback ||
      videoRaster ||
      firefoxVideoFrame ||
      svgShapeReadback)
  const svg =
    needsViewport || gradientCandidate || fillScaledViewport || videoViewport
      ? parseSnapshot(source)
      : undefined
  const layerContents =
    svg &&
    embeddedImagePhase?.pictureLayer &&
    transparentDensity &&
    svg.children.length === 1 &&
    !svg.querySelector('style, link')
      ? viewportContents(svg, width, height)
      : undefined
  const pictureLayer =
    layerContents &&
    embeddedImagePhase?.pictureLayer &&
    frozenPictureLayer(
      layerContents.root,
      width,
      height,
      nativeRatio,
      embeddedImagePhase.pictureLayer,
    )
  const boundedPhase = (phase?: EmbeddedImagePhase) =>
    phase &&
    fitsNativeViewport(
      nativeWidth + (phase.x ? 2 : 0),
      nativeHeight + (phase.y ? 2 : 0),
    )
  const scaleViewport = (
    svg: Element,
    foreign: Element,
    root: HTMLElement,
    phase?: EmbeddedImagePhase,
  ) => {
    const rasterWidth = nativeWidth + (phase?.x ? 2 : 0)
    const rasterHeight = nativeHeight + (phase?.y ? 2 : 0)
    svg.setAttribute('width', String(rasterWidth))
    svg.setAttribute('height', String(rasterHeight))
    svg.setAttribute('viewBox', `0 0 ${rasterWidth} ${rasterHeight}`)
    svg.setAttribute('preserveAspectRatio', 'none')
    foreign.setAttribute('width', String(rasterWidth))
    foreign.setAttribute('height', String(rasterHeight))
    if (phase) {
      root.style.setProperty('margin-left', `${phase.x / nativeRatio}px`)
      root.style.setProperty('margin-top', `${phase.y / nativeRatio}px`)
    }
    root.style.setProperty('zoom', String(nativeRatio))
    const serialized = serialize(svg)
    if (phase) denseCrop = { x: Math.round(phase.x), y: Math.round(phase.y) }
    return serialized
  }
  const denseShape =
    svgShapeReadback &&
    (svgShapeReadback.svgShapeViewport ||
      svgShapeReadback.x !== 0 ||
      svgShapeReadback.y !== 0)
  const shapeViewport =
    svg &&
    svgShapeReadback &&
    eligible &&
    pixelRatio === nativeRatio &&
    (!denseShape || (nativeRatio === 2 && coverageEligible)) &&
    boundedPhase(svgShapeReadback)
      ? patternShapeViewport(
          svg,
          width,
          height,
          svgShapeReadback.svgShapeTransform,
        )
      : undefined
  let readFrequently =
    !!svg &&
    (!!shapeViewport ||
      (gradientCandidate &&
        hasLinearGradientBackground(svg, desktopSafariGradient)) ||
      (!!embeddedImagePhase?.alignedPicture &&
        macSafari &&
        !touchCallout &&
        densityEligible &&
        pixelRatio === nativeRatio &&
        canReadbackIsolatedPicture(
          svg,
          width,
          height,
          nativeRatio,
          embeddedImagePhase.alignedPicture,
        )))
  if (!readFrequently && polygonCandidate && !touchCallout) {
    // Extra parsing for this readback must not select other raster paths.
    const polygonSVG = svg ?? parseSnapshot(source)
    if (
      polygonSVG?.children.length === 1 &&
      !polygonSVG.querySelector('style, link')
    ) {
      const contents = viewportContents(polygonSVG, width, height)
      // WebKit's readback surface matches the native polygon edge sampling.
      readFrequently = !!contents && hasSolidPolygonClip(contents.root)
    }
  }
  const opaque = inspectOpaqueSnapshot(
    coverageEligible ? svg : undefined,
    width,
    height,
    eligible || videoEligible
      ? (svg, root, rulesSafe, densityRulesSafe, transparent, videoFrame) => {
          if (!eligible && !videoFrame) return
          if (
            transparent &&
            roundedReadback &&
            !readFrequently &&
            !svg.querySelector('style') &&
            hasRoundedSolidFills(root)
          )
            readFrequently = true
          if (
            !videoFrame &&
            !transparent &&
            normalizeInsetShadows(svg, root, rulesSafe)
          ) {
            normalizeRaster = true
            return
          }
          if (
            !densityEligible ||
            (transparent && !transparentDensity) ||
            !canScaleSnapshot(root, densityRulesSafe, transparent, videoFrame)
          )
            return
          const phase = videoFrame && videoRaster?.phase
          if (phase && !boundedPhase(phase)) return
          if (videoFrame && videoRaster) {
            videoFrame.setAttribute('src', videoRaster.bitmap)
            videoFrame.style.setProperty('object-fit', 'fill')
            videoFrame.style.setProperty('object-position', '50% 50%')
          }
          denseSource = scaleViewport(
            svg,
            svg.querySelector('foreignObject')!,
            root,
            phase,
          )
        }
      : undefined,
    densityEligible,
    transparentDensity || roundedReadback,
    transparentDensity && videoEligible ? videoRaster : undefined,
  )
  if (svg && shapeViewport && denseShape && svgShapeReadback) {
    denseSource = scaleViewport(
      svg,
      shapeViewport.foreign,
      shapeViewport.root,
      svgShapeReadback,
    )
    // The source window starts at the preceding device pixel. The private
    // margin already accounts for the remaining subpixel offset.
    denseCrop = {
      x: Math.floor(svgShapeReadback.x),
      y: Math.floor(svgShapeReadback.y),
    }
  }
  if (
    svg &&
    coverageEligible &&
    !denseSource &&
    eligible &&
    densityEligible &&
    pixelRatio === nativeRatio &&
    macSafari &&
    !touchCallout &&
    !fillScaledViewport &&
    !videoViewport &&
    svg.children.length === 1
  ) {
    const contents = viewportContents(svg, width, height)
    const autoImage =
      embeddedImagePhase?.alignedAutoImage && nativeRatio === 2
        ? (contents?.root.firstElementChild as HTMLImageElement | null)
        : null
    const automatic =
      contents &&
      autoImage &&
      coversViewport(contents.root, width, height, true) &&
      denseAutoImage(
        contents.root,
        autoImage,
        nativeRatio,
        embeddedImagePhase?.autoObjectPosition,
      )
    if (contents && autoImage && automatic) {
      // Decode the frozen resource on the source device grid. The dense
      // path reads it through the CPU surface. Downsampling also needs
      // WebKit's higher interpolation quality on that drawing context.
      autoImage.setAttribute(
        'srcset',
        automatic.srcset.replace(/;base64,/i, ';hti-device-grid=1;base64,'),
      )
      if (automatic.rasterPosition)
        autoImage.style.setProperty('object-position', automatic.rasterPosition)
      denseSource = scaleViewport(svg, contents.foreign, contents.root)
      if (automatic.downsample) denseImageSmoothingQuality = 'high'
    } else if (
      contents &&
      canScaleEmbeddedImage(contents.root) &&
      opaqueColor(contents.root.style.backgroundColor) &&
      coversViewport(contents.root, width, height)
    ) {
      // A contained bitmap can have a fractional painted box even when its
      // element dimensions are integral. Decode on the device grid so the
      // decoder snaps those edges before any Canvas resampling.
      // A default Canvas draw of the public SVG can cache a different decode
      // of the embedded bitmap. Give the private SVG its own bitmap URL.
      const bitmapSource = contents.root.getAttribute('src')!
      contents.root.setAttribute(
        'src',
        bitmapSource.replace(/;base64,/i, ';hti-device-grid=1;base64,'),
      )
      // Position the image during layout so WebKit snaps it at the source
      // phase, then crop the private viewport back to the public bitmap size.
      denseSource = scaleViewport(
        svg,
        contents.foreign,
        contents.root,
        boundedPhase(embeddedImagePhase) ? embeddedImagePhase : undefined,
      )
    }
  }
  if (
    svg &&
    (fillScaledViewport || videoViewport) &&
    hasDefaultViewport(svg, width, height)
  ) {
    if (videoViewport) {
      // An integral decoder viewport preserves the video frame's sampling.
      // The saved SVG retains its fractional CSS dimensions.
      svg.setAttribute('width', String(videoViewport.width))
      svg.setAttribute('height', String(videoViewport.height))
      svg.setAttribute(
        'viewBox',
        `0 0 ${videoViewport.width} ${videoViewport.height}`,
      )
      appliedVideoViewport = videoViewport
    }
    if (fillScaledViewport) {
      // Some engines reapply SVG's default meet alignment when drawing to the
      // rounded bitmap. Let this private viewport fill the available pixels.
      svg.setAttribute('preserveAspectRatio', 'none')
    }
    normalizeRaster = true
  }
  if (
    svg &&
    (videoRaster?.nativeCrop || videoRaster?.intrinsicReadback) &&
    pixelRatio === nativeRatio &&
    pixelRatio === (videoRaster.intrinsicReadback ? 3 : 1) &&
    sameDimensions &&
    !normalizeRaster &&
    !fillScaledViewport &&
    !videoViewport &&
    !svg.querySelector('style, link')
  ) {
    const contents = viewportContents(svg, width, height)
    const videoFrame = contents && matchVideoRaster(contents.root, videoRaster)
    if (
      contents &&
      videoFrame &&
      canReframeVideoSnapshot(
        contents.root,
        videoFrame,
        videoRaster.intrinsicReadback,
      )
    ) {
      if (videoRaster.upsampledContain) {
        normalizeRaster = reframeUpsampledContain(
          svg,
          contents,
          videoFrame,
          videoRaster,
          width,
          height,
        )
        videoReadback = normalizeRaster
      } else {
        videoFrame.setAttribute('src', videoRaster.bitmap)
        if (!videoRaster.intrinsicReadback) {
          videoFrame.style.setProperty('object-fit', 'fill')
          videoFrame.style.setProperty('object-position', '50% 50%')
        }
        videoReadback = !!videoRaster.intrinsicReadback
        normalizeRaster = true
      }
    }
  }
  if (
    svg &&
    firefoxVideoFrame &&
    !normalizeRaster &&
    !fillScaledViewport &&
    !videoViewport &&
    document.visibilityState === 'visible' &&
    window.devicePixelRatio === pixelRatio
  ) {
    try {
      normalizeRaster = reframeFirefoxVideo(
        svg,
        firefoxVideoFrame,
        width,
        height,
      )
    } catch {
      // A failed private conversion leaves the captured SVG usable.
    }
  }
  if (
    svg &&
    fractionalFixed?.size &&
    safari &&
    !macSafari &&
    nativeRatio === 3 &&
    pixelRatio === 3 &&
    sameDimensions &&
    boundedNativeViewport
  ) {
    try {
      if (foldFractionalFixed(svg, fractionalFixed, width, height)) {
        normalizeRaster = true
        readFrequently = false
      }
    } catch {
      // Keep the original raster path if the private rewrite is not exact.
    }
  }
  let bodyPlateSource: string | undefined
  let halfSizePlate = false
  if (bodyPlate && eligible && svg && !normalizeRaster && !denseSource) {
    try {
      const sampling = synchronizeBodyPlate(svg, width, height)
      if (sampling) {
        const candidate = serialize(svg)
        if (candidate.length <= 1_000_000) {
          bodyPlateSource = candidate
          halfSizePlate = sampling === 'half'
        }
      }
    } catch {
      // A missing guarantee keeps the original SVG as the raster source.
    }
  }
  if (svg && normalizeRaster) {
    try {
      rasterSource = serialize(svg)
      if (videoReadback) readFrequently = true
    } catch {
      // Keep the saved SVG if private raster preparation fails.
      appliedVideoViewport = undefined
    }
  }
  return {
    source: rasterSource,
    opaque,
    ...(appliedVideoViewport ? { videoViewport: appliedVideoViewport } : {}),
    ...(readFrequently ? { readFrequently } : {}),
    ...(denseSource ? { denseSource } : {}),
    ...(bodyPlateSource ? { bodyPlateSource } : {}),
    ...(halfSizePlate ? { halfSizePlate } : {}),
    ...(denseImageSmoothingQuality ? { denseImageSmoothingQuality } : {}),
    ...(denseCrop ? { denseCrop } : {}),
    ...(pictureLayer ? { pictureLayer } : {}),
  }
}
