import { splitCssList } from './css-list.js'
import type { WebKitAutoObjectPosition } from './webkit-fractional-grid.js'

const geometry = [
  'width',
  'height',
  'top',
  'right',
  'bottom',
  'left',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
]
const pixels = /^-?\d+(?:\.\d+)?px$/
const radiusPixels = /^(?:\d+(?:\.\d+)?px\s*){1,2}$/
const initial = (value: string, expected: string) =>
  !value || value === expected
const responsive =
  /(?:var|env|attr|calc|min|max|clamp|anchor|anchor-size)\s*\(|(?:\d|\.)(?:[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|r?em|ex|ch|r?lh)\b|\\/i
const pseudoProperties = new Set([
  'all',
  'content',
  'display',
  'float',
  'position',
  'left',
  'top',
  'width',
  'height',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'overflow',
  'overflow-x',
  'overflow-y',
  'scroll-snap-align',
  'scroll-margin-left',
  'scroll-margin-right',
  'scroll-margin-top',
  'scroll-margin-bottom',
])

export function safeDensityRules(
  rules: CSSRuleList,
  root: HTMLElement,
): boolean {
  return Array.from(rules).every((rule) => {
    if (rule.type === CSSRule.STYLE_RULE) {
      const item = rule as CSSStyleRule
      if (
        item.cssRules?.length ||
        !/^\.u[a-z0-9]+::(?:before|after)$/.test(item.selectorText)
      )
        return false
      const origin = item.selectorText.replace(/::(?:before|after)$/, '')
      if (root.querySelectorAll(origin).length !== 1) return false
      // Chromium can enumerate an empty `all` entry after later overrides.
      // Reparse its expanded CSSOM serialization into a detached declaration
      // block, so the same reset proof works across engines.
      const style = (
        root.ownerDocument.createElementNS(
          'http://www.w3.org/1999/xhtml',
          'div',
        ) as HTMLElement
      ).style
      style.cssText = item.cssText.slice(item.cssText.indexOf('{') + 1, -1)
      // Only the empty native-scroll target is understood. Author rules,
      // font faces and animation helpers retain the existing raster path.
      const value = (name: string) => style.getPropertyValue(name)
      // WebKit expands all:initial into individual declarations. Accept that
      // reset only as initial!important; every noninitial box field is fixed.
      return (
        ['""', "''"].includes(value('content')) &&
        ['', 'initial', 'static'].includes(value('position')) &&
        value('display') === 'block' &&
        value('float') === 'left' &&
        value('width') === '100%' &&
        value('height') === '1px' &&
        value('margin-top') === '0px' &&
        value('margin-left') === '0px' &&
        value('margin-right') === '-100%' &&
        value('margin-bottom') === '-1px' &&
        value('overflow-x') === 'hidden' &&
        value('overflow-y') === 'hidden' &&
        ['start', 'start start'].includes(value('scroll-snap-align')) &&
        ['left', 'right', 'top', 'bottom'].every((side) =>
          pixels.test(value('scroll-margin-' + side)),
        ) &&
        Array.from(style).every(
          (name) =>
            (value(name) === 'initial' &&
              style.getPropertyPriority(name) === 'important') ||
            (name === 'all' &&
              value(name) === '' &&
              [
                'position',
                'transform',
                'background-color',
                'font-family',
                'box-shadow',
                'filter',
                'opacity',
                'animation-name',
              ].every(
                (reset) =>
                  value(reset) === 'initial' &&
                  style.getPropertyPriority(reset) === 'important',
              )) ||
            (name !== 'all' &&
              pseudoProperties.has(name) &&
              style.getPropertyPriority(name) === 'important' &&
              !responsive.test(value(name)) &&
              !/[a-z-]+\s*\(/i.test(value(name))),
        )
      )
    }
    const group = rule as CSSGroupingRule
    return (
      /^@layer(?:\s+[\w.-]+)?\s*\{/.test(rule.cssText) &&
      !!group.cssRules &&
      safeDensityRules(group.cssRules, root)
    )
  })
}

const polygonPoint =
  /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|%)\s+-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|%)$/

function isSimplePolygon(value: string) {
  const points = /^polygon\((.*)\)$/.exec(value)?.[1].split(',')
  return (
    !!points &&
    points.length >= 3 &&
    points.every((point) => polygonPoint.test(point.trim()))
  )
}

function hasStableRasterGeometry(
  root: HTMLElement,
  rulesSafe: boolean,
  transparent: boolean,
  requireFractionalGeometry: boolean,
  embeddedImage?: {
    node: HTMLImageElement
    rounded?: boolean
    sizeContainment?: boolean
  },
  allowStaticRoot = false,
  allowPolygonClip = false,
) {
  const bitmap = embeddedImage?.node
  const rootImage = root.localName === 'img'
  if (
    !rulesSafe ||
    (!rootImage &&
      root.style.position !== 'absolute' &&
      !(allowStaticRoot && root.style.position === 'static') &&
      !((transparent || bitmap) && root.style.position === 'relative'))
  )
    return false
  let fractionalGeometry = false
  const nodes = [
    root,
    ...Array.from(root.querySelectorAll('*')),
  ] as HTMLElement[]
  if (nodes.length > 128) return false
  if (
    requireFractionalGeometry &&
    !nodes.some((node) =>
      geometry.some((name) => {
        const text = node.style.getPropertyValue(name)
        return pixels.test(text) && !Number.isInteger(parseFloat(text))
      }),
    )
  )
    return false
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index]
    const image = rootImage && index === 0
    const style = node.style
    const value = (name: string) => style.getPropertyValue(name)
    const background = value('background-image')
    const polygonClip = allowPolygonClip && isSimplePolygon(value('clip-path'))
    const ordinaryGradient =
      transparent &&
      /^linear-gradient\(/i.test(background) &&
      splitCssList(background).length === 1
    if (
      Array.from(style).includes('all') ||
      responsive.test(node.getAttribute('style') || '') ||
      (!image &&
        node !== bitmap &&
        ![
          'div',
          'span',
          'p',
          'section',
          'article',
          'main',
          'aside',
          'header',
          'footer',
        ].includes(node.localName)) ||
      !['block', 'inline-block'].includes(value('display')) ||
      !['static', 'relative', 'absolute'].includes(value('position')) ||
      !pixels.test(value('width')) ||
      !pixels.test(value('height')) ||
      !['', '1', 'normal'].includes(value('zoom')) ||
      !initial(value('opacity'), '1') ||
      !initial(value('float'), 'none') ||
      !initial(value('clear'), 'none') ||
      !initial(value('column-count'), 'auto') ||
      !initial(value('column-width'), 'auto') ||
      !initial(value('animation-name'), 'none') ||
      !initial(value('content-visibility'), 'visible') ||
      !initial(value('writing-mode'), 'horizontal-tb') ||
      !initial(value('direction'), 'ltr') ||
      !initial(value('mix-blend-mode'), 'normal') ||
      !initial(value('clip'), 'auto') ||
      !['', 'normal', 'none'].includes(value('content')) ||
      !['', 'normal', 'auto'].includes(value('position-anchor')) ||
      !initial(value('anchor-name'), 'none') ||
      !initial(value('position-area'), 'none') ||
      !initial(value('will-change'), 'auto') ||
      (!initial(value('contain'), 'none') &&
        !(
          (image || (node === bitmap && embeddedImage?.sizeContainment)) &&
          value('contain') === 'size'
        )) ||
      !initial(value('container-type'), 'normal') ||
      !initial(value('transform-style'), 'flat') ||
      !initial(value('visibility'), 'visible') ||
      !initial(value('z-index'), 'auto') ||
      (!initial(value('isolation'), 'auto') &&
        !(transparent && index === 0 && value('isolation') === 'isolate')) ||
      (!initial(background, 'none') && !ordinaryGradient) ||
      (!initial(value('clip-path'), 'none') && !polygonClip) ||
      (value('display') === 'inline-block' &&
        value('vertical-align') !== 'top') ||
      (['auto', 'scroll'].some(
        (kind) => value('overflow-x') === kind || value('overflow-y') === kind,
      ) &&
        (value('scrollbar-width') !== 'none' ||
          value('overflow-anchor') !== 'none')) ||
      [
        'transform',
        'translate',
        'scale',
        'rotate',
        'perspective',
        'offset-path',
        'filter',
        'backdrop-filter',
        'box-shadow',
        'text-shadow',
        'border-image-source',
        'mask-image',
        'mask-border-source',
        '-webkit-mask-box-image-source',
        '-webkit-box-reflect',
      ].some((name) => !initial(value(name), 'none')) ||
      ['mask-border', '-webkit-mask-box-image'].some(
        (name) => value(name) && !/^none(?:\s|$)/.test(value(name)),
      ) ||
      Array.from(style).some(
        (name) =>
          name.startsWith('--') ||
          (name.includes('radius') &&
            !/^(?:0(?:px|%)?\s*)*$/.test(value(name)) &&
            !(
              transparent &&
              (node !== bitmap || embeddedImage?.rounded) &&
              index > 0 &&
              radiusPixels.test(value(name))
            )) ||
          responsive.test(value(name)) ||
          (!(
            /^corner-.*-shape$/.test(name) && value(name) === 'superellipse(1)'
          ) &&
            (value(name).match(/[a-z-]+\s*\(/gi) || []).some(
              (match) =>
                !/^rgba?\s*\($/i.test(match) &&
                !(
                  polygonClip &&
                  ['clip-path', '-webkit-clip-path'].includes(name)
                ) &&
                !(
                  ordinaryGradient &&
                  name === 'background-image' &&
                  /^linear-gradient\($/i.test(match)
                ),
            )),
      )
    )
      return false
    for (let property = 0; property < geometry.length; property += 1) {
      const name = geometry[property]
      const text = value(name)
      if (text && text !== 'auto' && !pixels.test(text)) return false
      if (
        (name.startsWith('margin-') ||
          name.startsWith('padding-') ||
          name.startsWith('border-')) &&
        text &&
        parseFloat(text) !== 0
      )
        return false
      if (pixels.test(text) && !Number.isInteger(parseFloat(text)))
        fractionalGeometry = true
    }
    // CDATA is not ordinary copied HTML text; never bypass text qualification.
    if (
      Array.from(node.childNodes).some(
        (child) => child.nodeType === Node.CDATA_SECTION_NODE,
      )
    )
      return false
    const directText = Array.from(node.childNodes).some(
      (child) =>
        child.nodeType === Node.TEXT_NODE &&
        (child.textContent || '').length > 0,
    )
    if (
      directText &&
      (Array.from(node.childNodes).some(
        (child) =>
          child.nodeType === Node.TEXT_NODE &&
          /[^\t\n\r\x20-\x7e]/.test(child.textContent || ''),
      ) ||
        value('font-family') !== 'monospace' ||
        value('white-space') !== 'pre' ||
        !['', 'normal', '400'].includes(value('font-weight')) ||
        !initial(value('font-style'), 'normal') ||
        !['', 'normal', '100%'].includes(value('font-stretch')) ||
        !initial(value('font-variant'), 'normal') ||
        !initial(value('text-transform'), 'none') ||
        !initial(value('text-decoration-line'), 'none') ||
        !initial(value('text-indent'), '0px') ||
        !['', 'normal', '0px'].includes(value('word-spacing')) ||
        !initial(value('line-break'), 'auto') ||
        !initial(value('word-break'), 'normal') ||
        !initial(value('overflow-wrap'), 'normal') ||
        !pixels.test(value('font-size')) ||
        !pixels.test(value('line-height')) ||
        !['', 'normal', '0px'].includes(value('letter-spacing')) ||
        !initial(value('font-variation-settings'), 'normal') ||
        !initial(value('font-feature-settings'), 'normal'))
    )
      return false
  }
  return !requireFractionalGeometry || fractionalGeometry
}

/** Synchronous final-snapshot qualification; no nodes leave the caller. */
export function canScaleSnapshot(
  root: HTMLElement,
  rulesSafe: boolean,
  transparent = false,
  videoFrame?: HTMLImageElement,
) {
  return hasStableRasterGeometry(
    root,
    rulesSafe,
    transparent,
    true,
    videoFrame && { node: videoFrame },
  )
}

export function canReframeVideoSnapshot(
  root: HTMLElement,
  videoFrame: HTMLImageElement,
  allowStaticRoot = false,
) {
  return hasStableRasterGeometry(
    root,
    true,
    true,
    false,
    { node: videoFrame, rounded: true },
    allowStaticRoot,
  )
}

function stillPng(encoded: string, color?: 'alpha' | 'opaque') {
  const bytes = atob(encoded)
  if (!bytes.startsWith('\x89PNG\r\n\x1a\n')) return
  if (
    color &&
    (bytes.slice(12, 16) !== 'IHDR' ||
      bytes.charCodeAt(24) !== 8 ||
      !(color === 'opaque' ? [2] : [4, 6]).includes(bytes.charCodeAt(25)))
  )
    return
  // Read all chunks for an opaque size so metadata cannot change the axes.
  let dataSeen = false
  // APNG's animation control chunk precedes the first image data chunk.
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const size = pngInteger(bytes, offset)
    const type = bytes.slice(offset + 4, offset + 8)
    offset += 12 + size
    if (
      offset > bytes.length ||
      type === 'acTL' ||
      (color === 'alpha' && ['iCCP', 'cICP', 'gAMA', 'cHRM'].includes(type)) ||
      (color === 'opaque' && ['tRNS', 'eXIf'].includes(type))
    )
      return
    if (type === 'IDAT') {
      if (color !== 'opaque') return bytes
      dataSeen = true
    }
    if (color === 'opaque' && type === 'IEND')
      return dataSeen ? bytes : undefined
  }
  return undefined
}

function pngInteger(bytes: string, offset: number) {
  return (
    bytes.charCodeAt(offset) * 0x1000000 +
    bytes.charCodeAt(offset + 1) * 0x10000 +
    bytes.charCodeAt(offset + 2) * 0x100 +
    bytes.charCodeAt(offset + 3)
  )
}

export function staticPngSize(
  source: string,
  requirement: boolean | 'alpha' = false,
) {
  const prefix = 'data:image/png;base64,'
  if (!source.startsWith(prefix)) return undefined
  try {
    const bytes = stillPng(
      source.slice(prefix.length),
      requirement === 'alpha' ? 'alpha' : requirement ? 'opaque' : undefined,
    )
    if (!bytes || bytes.slice(12, 16) !== 'IHDR') return undefined
    return { width: pngInteger(bytes, 16), height: pngInteger(bytes, 20) }
  } catch {
    return undefined
  }
}

// A frame header alone cannot prove the crop. EXIF can follow it and
// rotate the decoded image. Accept a plain JFIF header, tables and one
// baseline frame with a single scan. Leave all other JPEGs on the SVG path.
export function bodyPlateSize(source: string) {
  const prefix = 'data:image/jpeg;base64,'
  if (!source.startsWith(prefix)) return staticPngSize(source, true)
  let bytes: string
  try {
    bytes = atob(source.slice(prefix.length))
  } catch {
    return undefined
  }
  // JFIF 1.01, square pixels, no thumbnail.
  if (
    !bytes.startsWith(
      '\xff\xd8\xff\xe0\x00\x10JFIF\0\x01\x01\0\0\x01\0\x01\0\0',
    ) ||
    !bytes.endsWith('\xff\xd9')
  )
    return undefined
  const word = (i: number) =>
    bytes.charCodeAt(i) * 256 + bytes.charCodeAt(i + 1)
  let size: { width: number; height: number } | undefined
  const end = bytes.length - 2
  for (let i = 20; i + 4 <= end;) {
    const marker = word(i)
    const length = word(i + 2)
    const next = i + 2 + length
    if (length < 2 || next > end) return undefined
    if (marker === 0xffc0) {
      if (
        size ||
        length !== 17 ||
        bytes.charCodeAt(i + 4) !== 8 ||
        bytes.charCodeAt(i + 9) !== 3
      )
        return undefined
      size = { width: word(i + 7), height: word(i + 5) }
    } else if (marker === 0xffda) {
      if (length !== 12 || bytes.charCodeAt(i + 4) !== 3 || next === end)
        return undefined
      // A literal FF in the entropy data must be followed by a zero.
      for (
        let j = bytes.indexOf('\xff', next);
        j < end;
        j = bytes.indexOf('\xff', j + 2)
      ) {
        if (bytes.charCodeAt(j + 1) !== 0) return undefined
      }
      return size
    } else if (marker !== 0xffdb && marker !== 0xffc4) return undefined
    i = next
  }
  return undefined
}

// Orientation is only a hint for selecting the candidate geometry. The
// decoder must still confirm the resulting dimensions before drawing.
type JpegOrientation = 'encoded' | 'transposed'

function exifOrientation(tiff: string) {
  const little = tiff.startsWith('II')
  if (!little && !tiff.startsWith('MM')) return false
  const bytes = new DataView(
    Uint8Array.from(tiff, (c) => c.charCodeAt(0)).buffer,
  )
  const short = (i: number) => bytes.getUint16(i, little)
  const long = (i: number) => bytes.getUint32(i, little)
  if (tiff.length < 8 || short(2) !== 42) return false
  const start = long(4)
  if (start < 8 || start % 2 || start + 2 > tiff.length) return false
  const end = start + 2 + 12 * short(start)
  // Keep chained directories (e.g. an embedded thumbnail) on the SVG path.
  if (end + 4 > tiff.length || long(end) !== 0) return false
  let orientation: JpegOrientation | undefined
  for (let i = start + 2; i < end; i += 12) {
    if (short(i) !== 0x112) continue
    if (orientation || short(i + 2) !== 3 || long(i + 4) !== 1) return false
    const value = short(i + 8)
    if (value < 1 || value > 8) return false
    orientation = value >= 5 ? 'transposed' : 'encoded'
  }
  // Canvas JPEGs on macOS can also contain an APP1 without orientation.
  return orientation
}

export function staticBitmapSize(
  source: string,
  inspectOrientation = false,
):
  { width: number; height: number; orientation?: JpegOrientation } | undefined {
  const prefix = 'data:image/jpeg;base64,'
  if (!source.startsWith(prefix))
    return inspectOrientation ? undefined : staticPngSize(source)
  try {
    const bytes = atob(source.slice(prefix.length))
    if (!bytes.startsWith('\xff\xd8')) return undefined
    let orientation: JpegOrientation | undefined
    const readShort = (offset: number) =>
      bytes.charCodeAt(offset) * 0x100 + bytes.charCodeAt(offset + 1)
    for (let offset = 2; offset + 4 <= bytes.length;) {
      if (bytes.charCodeAt(offset) !== 0xff) return undefined
      while (bytes.charCodeAt(offset) === 0xff) offset += 1
      const marker = bytes.charCodeAt(offset)
      offset += 1
      if (marker === 0xd9 || marker === 0xda) return undefined
      if (marker === 0x01) continue
      const size = readShort(offset)
      if (!Number.isInteger(size) || size < 2 || offset + size > bytes.length)
        return undefined
      if (
        inspectOrientation &&
        marker === 0xe1 &&
        bytes.startsWith('Exif\0\0', offset + 2)
      ) {
        const hint = exifOrientation(bytes.slice(offset + 8, offset + size))
        if (hint === false || (orientation && hint)) return undefined
        if (hint) orientation = hint
      }
      // Exclude the table and extension markers in the start-of-frame range.
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        ![0xc4, 0xc8, 0xcc].includes(marker)
      ) {
        if (size < 8) return undefined
        const dimensions = {
          width: readShort(offset + 5),
          height: readShort(offset + 3),
        }
        return inspectOrientation
          ? { ...dimensions, orientation: orientation ?? 'encoded' }
          : dimensions
      }
      offset += size
    }
  } catch {
    // Let the normal image decoder handle malformed data.
  }
  return undefined
}

function isStillBitmap(source: string) {
  const mime = /^data:image\/(png|jpeg);base64,/i.exec(source)
  if (!mime) return false
  const encoded = source.slice(mime[0].length)
  try {
    if (mime[1].toLowerCase() === 'jpeg')
      return atob(encoded.slice(0, 4)) === '\xff\xd8\xff'

    return !!stillPng(encoded)
  } catch {
    // Malformed data retains the original decode path.
  }
  return false
}

function numericObjectOffset(value: string, free: number, ratio: number) {
  const position = parseFloat(value)
  return value.endsWith('%') ? (position / 100) * free : position * ratio
}

export function canReadbackPictureBitmap(
  image: HTMLElement,
  srcset: string,
  width: number,
  height: number,
  ratio: number,
  natural: { width: number; height: number },
  positionStep = 1,
) {
  const { style } = image
  const source =
    /^data:image\/png;base64,([A-Za-z0-9+/=]+) ([\d.eE+-]+)x$/.exec(srcset)
  const position = style.objectPosition.trim().split(/\s+/)
  if (
    !source ||
    Number(source[2]) !== ratio ||
    image.hasAttribute('src') ||
    image.getAttribute('srcset') ||
    image.childNodes.length ||
    style.position !== 'static' ||
    !['none', 'scale-down'].includes(style.objectFit) ||
    position.length !== 2 ||
    !initial(style.getPropertyValue('object-view-box'), 'none') ||
    !initial(style.imageRendering, 'auto') ||
    !initial(style.outlineStyle, 'none') ||
    !hasStableRasterGeometry(image, true, false, false)
  )
    return false

  const png = stillPng(source[1], 'alpha')
  if (!png) return false
  const box = [width * ratio, height * ratio]
  const size = [pngInteger(png, 16), pngInteger(png, 20)]
  if (size[0] !== natural.width || size[1] !== natural.height) return false
  return position.every((value, axis) => {
    const free = box[axis] - size[axis]
    if (size[axis] <= 0 || free < 0) return false
    if (!/^(\d+(?:\.\d+)?)(%|px)$/.test(value)) return false
    const offset = numericObjectOffset(value, free, ratio)
    return Number.isInteger(offset / positionStep) && offset <= free
  })
}

export function denseAutoImage(
  root: HTMLElement,
  image: HTMLImageElement,
  ratio: number,
  sourcePosition?: WebKitAutoObjectPosition,
) {
  const srcset = image.getAttribute('srcset')
  if (!srcset) return
  const png = /^(data:image\/png;base64,[A-Za-z0-9+/=]+) ([\d.eE+-]+)x$/.exec(srcset)
  const density = Number(png?.[2])
  const { style } = image
  if (
    !png ||
    !(density > 0 && Number.isFinite(density)) ||
    root.localName !== 'div' ||
    root.childNodes.length !== 1 ||
    image.localName !== 'img' ||
    image.namespaceURI !== 'http://www.w3.org/1999/xhtml' ||
    image.hasAttribute('src') ||
    image.hasAttribute('hidden') ||
    image.hasAttribute('popover') ||
    image.childNodes.length ||
    style.display !== 'block' ||
    style.position !== 'static' ||
    style.objectFit !== 'none' ||
    !/^-?\d+(?:\.\d+)?(?:px|%) -?\d+(?:\.\d+)?(?:px|%)$/.test(
      style.objectPosition,
    ) ||
    !initial(style.getPropertyValue('object-view-box'), 'none') ||
    !initial(style.imageRendering, 'auto') ||
    !initial(style.outlineStyle, 'none') ||
    !initial(root.style.outlineStyle, 'none') ||
    !initial(root.style.backgroundImage, 'none') ||
    !initial(style.backgroundImage, 'none') ||
    !hasStableRasterGeometry(
      root,
      true,
      true,
      false,
      { node: image, sizeContainment: true },
      true,
    )
  )
    return undefined

  const size = staticPngSize(png[1], true)
  if (!size) return undefined
  const width = size.width / density
  const height = size.height / density
  const downsample = density > ratio
  let rasterPosition: string | undefined
  if (downsample) {
    const position = style.objectPosition.split(' ')
    const precision =
      sourcePosition?.serialized === style.objectPosition
        ? sourcePosition.values
        : undefined
    const box = [style.width, style.height]
    const layoutWidth = Math.round(width * 64)
    const layoutHeight = (size.height * layoutWidth) / size.width
    const exactLayoutSize =
      density === (size.width * 64) / layoutWidth &&
      Number.isInteger(layoutHeight)
    // Avoid treating division roundoff on a proven exact size as clipping.
    const extents = exactLayoutSize
      ? [layoutWidth / 64, layoutHeight / 64]
      : [width, height]
    let resolvedPosition = false
    const visible = extents.every((extent, axis) => {
      if (!pixels.test(box[axis])) return false
      const limit = parseFloat(box[axis])
      const value = position[axis]
      const free = limit - extent
      let offset = numericObjectOffset(value, free, 1)
      const exactClip = exactLayoutSize && Number.isInteger(limit * 64)
      const percentage = value.endsWith('%')
      const serialized = parseFloat(value)
      let resolve = !Number.isInteger(offset * ratio)
      if (
        resolve &&
        (!exactClip ||
          !Number.isInteger((percentage ? serialized / 100 : offset) * 64))
      )
        return false

      const precise = exactClip ? precision?.[axis] : undefined
      if (precise !== undefined && precise !== Math.fround(serialized)) {
        // WebKit applies percentage arithmetic in float before truncating to
        // the unzoomed LayoutUnit grid. The CSSOM string may hide which side
        // of a grid line the source used.
        const sourceOffset = percentage
          ? Math.fround(Math.fround(precise * free) / 100)
          : precise
        if (Math.trunc(sourceOffset * 64) !== Math.trunc(offset * 64)) {
          offset = sourceOffset
          resolve = true
        }
      }
      if (resolve) {
        offset = Math.trunc(offset * 64) / 64
        position[axis] = `${offset}px`
        resolvedPosition = true
      }
      const edge = offset + extent
      return (
        Number.isFinite(limit) &&
        limit > 0 &&
        offset < limit &&
        edge > 0 &&
        ((offset >= 0 && edge <= limit) ||
          Number.isInteger(limit * ratio) ||
          exactClip)
      )
    })
    if (!visible) return undefined
    if (resolvedPosition) rasterPosition = position.join(' ')
  }
  const deviceWidth = Math.ceil(width * ratio)
  const deviceHeight = Math.ceil(height * ratio)
  if (
    deviceWidth > 0 &&
    deviceHeight > 0 &&
    deviceWidth <= 2048 &&
    deviceHeight <= 2048 &&
    deviceWidth * deviceHeight <= 1024 * 1024
  )
    return { srcset, downsample, rasterPosition }
}

export function canScaleEmbeddedImage(root: HTMLElement) {
  const style = root.style
  const position = style.objectPosition.trim().split(/\s+/)
  return (
    root.localName === 'img' &&
    !root.childNodes.length &&
    !root.getAttribute('srcset') &&
    style.position === 'static' &&
    style.objectFit === 'contain' &&
    position.length === 2 &&
    position.every((part) => /^-?\d+(?:\.\d+)?(?:%|px)$/.test(part)) &&
    initial(style.getPropertyValue('object-view-box'), 'none') &&
    initial(style.imageRendering, 'auto') &&
    initial(style.outlineStyle, 'none') &&
    hasStableRasterGeometry(root, true, false, false) &&
    isStillBitmap(root.getAttribute('src') || '')
  )
}

export function hasRoundedSolidFills(root: HTMLElement) {
  if (
    root.childNodes.length !== root.children.length ||
    root.children.length > 127
  )
    return false
  // Only ordinary sRGB boxes participate. Readback can change compositing for
  // image resources, filters or blending even when a corner is also rounded.
  const fills = Array.from(root.children) as HTMLElement[]
  return (
    fills.every((node) => {
      const style = node.style
      const color = /^rgba?\([\d.,\s]+\)$/.test(style.backgroundColor)
      return (
        node.localName === 'div' &&
        !node.childNodes.length &&
        style.position === 'absolute' &&
        initial(style.backgroundImage, 'none') &&
        color &&
        !/^rgba\([^)]*,\s*0(?:\.0+)?\)$/.test(style.backgroundColor)
      )
    }) &&
    fills.some(({ style }) =>
      [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
      ].some(
        (radius) =>
          radiusPixels.test(radius) &&
          radius
            .trim()
            .split(/\s+/)
            .every((value) => parseFloat(value) > 0),
      ),
    ) &&
    hasStableRasterGeometry(root, true, true, false)
  )
}

/** A polygon over only solid CSS boxes has no external paint to resample. */
export function hasSolidPolygonClip(root: HTMLElement) {
  const children = Array.from(root.children) as HTMLElement[]
  const boxes = [root, ...children]
  return (
    root.childNodes.length === children.length &&
    children.length <= 127 &&
    children.every(
      (node) =>
        node.namespaceURI === root.namespaceURI &&
        node.localName === 'div' &&
        !node.childNodes.length,
    ) &&
    boxes.every(
      ({ style }) =>
        /^rgba?\([\d.,\s]+\)$/.test(style.backgroundColor) &&
        initial(style.backgroundImage, 'none') &&
        initial(style.backgroundClip, 'border-box') &&
        initial(style.outlineStyle, 'none'),
    ) &&
    boxes.some(({ style }) => isSimplePolygon(style.clipPath)) &&
    hasStableRasterGeometry(root, true, true, false, undefined, true, true)
  )
}
