import { splitCssList } from './css-list.js'
import { readDocumentMethod } from './document.js'
import { readDOMMethod, readDOMProperty, writeDOMProperty } from './dom.js'
import { canReadbackPictureBitmap } from './snapshot-density.js'

type Box = { x: number; y: number; width: number; height: number }
type BitmapSize = { width: number; height: number }
type Styles = (element: HTMLElement) => CSSStyleDeclaration
type Offset = { x: number; y: number }
type Backdrop = {
  index: number
  bounds: Box
  clipPath: string
  backgroundOffset?: Offset
}
type BackdropPhase = { aligned: boolean; backgroundOffset?: Offset }

export interface PictureLayerWitness {
  index: number
  backdrops: Backdrop[]
  opacity: string
  box: Box
  readbackBox: Box
  images: { box: Box; bitmap: BitmapSize }[]
}

const html = 'http://www.w3.org/1999/xhtml'
const zero = (value: string) => !value || /^(?:0(?:px|%)?\s*)+$/.test(value)
const initial = (value: string, expected: string) =>
  !value || value === expected
const backgroundLayersMatch = (
  value: string,
  matches: (layer: string) => boolean,
) => splitCssList(value).every(matches)
const isBackdropBox = (value: string) =>
  ['', 'border-box', 'padding-box', 'content-box'].includes(value)
const pixel = (value: string) =>
  /^-?\d+(?:\.\d+)?px$/.test(value) ? parseFloat(value) : NaN
const localBackgroundPosition = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|%)$/
const noRepeat = ['no-repeat', 'no-repeat no-repeat']
const transparent = (value: string) =>
  ['', 'transparent', 'rgba(0, 0, 0, 0)'].includes(value)
const opaqueSRGB =
  /^rgb\(\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*\)$/
const translucentSRGB =
  /^rgba\(\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*0\.\d+\s*\)$/
const visibleGroupOpacity = /^(?:1|0\.\d*[1-9]\d*)$/
const basicBackdropClip =
  /^(?:border-box\s+)?(inset|circle|ellipse|polygon)\(([^()]+)\)(?:\s+border-box)?$/
const containsPaint = (style: CSSStyleDeclaration) =>
  /(?:^|\s)(?:paint|content|strict)(?:\s|$)/.test(style.contain)

function htmlChildren(node: HTMLElement) {
  if (
    Array.from(node.childNodes).some(
      (child) =>
        child.nodeType !== Node.ELEMENT_NODE &&
        child.nodeType !== Node.COMMENT_NODE &&
        !(
          child.nodeType === Node.TEXT_NODE &&
          /^[\t\n\f\r ]*$/.test(child.textContent || '')
        ),
    )
  )
    return
  const children = Array.from(node.children) as HTMLElement[]
  return children.every((element) => element.namespaceURI === html)
    ? children
    : undefined
}

function isLocalRadialGradient(layer: string) {
  const gradient = /^radial-gradient\((.+)\)$/i.exec(layer)
  if (!gradient) return false

  // Resolve each gradient against this box using only local lengths and sRGB.
  return gradient[1]
    .replace(/rgba?\([\d.,%/+\s-]+\)/gi, '')
    .split(/[\s,]+/)
    .every(
      (token) =>
        !token ||
        /^(?:ellipse|circle|at|center|left|right|top|bottom|closest-side|closest-corner|farthest-side|farthest-corner|transparent)$/i.test(
          token,
        ) ||
        /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:%|px)?$/.test(token),
    )
}

function nonRepeatingBackdropOffset(style: CSSStyleDeclaration, ratio: number) {
  const layers = splitCssList(style.backgroundImage)
  const positions = style.backgroundPosition.trim().split(/\s+/)
  if (
    layers.length !== 1 ||
    !isLocalRadialGradient(layers[0]) ||
    !noRepeat.includes(style.backgroundRepeat) ||
    positions.length !== 2
  )
    return

  // An auto-sized gradient fills its positioning box, so percentages
  // contribute zero offset.
  const deviceOffset = (value: string) => {
    if (
      zero(value) ||
      (value.endsWith('%') && localBackgroundPosition.test(value))
    )
      return 0
    // The clipped gradient also needs a whole CSS-pixel offset.
    const cssPixels = pixel(value)
    return Number.isSafeInteger(cssPixels) ? cssPixels * ratio : NaN
  }
  const [x, y] = positions.map(deviceOffset)
  if (![x, y].every(Number.isSafeInteger) || (!x && !y)) return

  const matchesAxis = (axis: string, offset: number) => {
    const value = style.getPropertyValue('background-position-' + axis)
    return !value || deviceOffset(value) === offset
  }
  if (matchesAxis('x', x) && matchesAxis('y', y)) return { x, y }
}

function stableRadialBackdrop(
  style: CSSStyleDeclaration,
  { aligned: allowEquivalentBoxes, backgroundOffset }: BackdropPhase,
) {
  const value = (name: string) => style.getPropertyValue(name)
  const positions = [
    'background-position',
    'background-position-x',
    'background-position-y',
  ]
  const repeatedLayers = splitCssList(value('background-repeat'))
  const repeatModes = ['', 'repeat', 'repeat repeat', ...noRepeat]
  const hasNonRepeatingLayer = repeatedLayers.some((layer) =>
    noRepeat.includes(layer),
  )
  return (
    splitCssList(style.backgroundImage).every(isLocalRadialGradient) &&
    backgroundLayersMatch(value('background-attachment'), (layer) =>
      initial(layer, 'scroll'),
    ) &&
    backgroundLayersMatch(value('background-blend-mode'), (layer) =>
      initial(layer, 'normal'),
    ) &&
    backgroundLayersMatch(
      value('background-origin'),
      allowEquivalentBoxes
        ? isBackdropBox
        : (layer) => initial(layer, 'padding-box'),
    ) &&
    repeatedLayers.every((layer) => repeatModes.includes(layer)) &&
    backgroundLayersMatch(value('background-size'), (layer) =>
      ['', 'auto', 'auto auto'].includes(layer),
    ) &&
    // Auto-sized gradients fill the positioning box. Percentage positions
    // therefore resolve to zero, including in no-repeat layers.
    positions.every((property) =>
      backgroundLayersMatch(value(property), (layer) =>
        layer
          .trim()
          .split(/\s+/)
          .every(
            (axis) =>
              zero(axis) ||
              (localBackgroundPosition.test(axis) &&
                (!hasNonRepeatingLayer ||
                  backgroundOffset !== undefined ||
                  axis.endsWith('%'))),
          ),
      ),
    )
  )
}

function stableBox(
  style: CSSStyleDeclaration,
  opacity = '1',
  clipPath = 'none',
  backdropPhase?: BackdropPhase,
) {
  const value = (name: string) => style.getPropertyValue(name)
  const allowEquivalentBoxes = backdropPhase?.aligned === true
  return (
    ['block', 'flow-root'].includes(style.display) &&
    !value('all') &&
    initial(style.visibility, 'visible') &&
    initial(style.opacity, opacity) &&
    initial(style.direction, 'ltr') &&
    initial(style.writingMode, 'horizontal-tb') &&
    initial(value('float'), 'none') &&
    initial(value('clear'), 'none') &&
    initial(value('column-count'), 'auto') &&
    initial(value('column-width'), 'auto') &&
    initial(value('transform-style'), 'flat') &&
    initial(value('will-change'), 'auto') &&
    ['', 'auto', 'none'].includes(value('appearance')) &&
    ['', 'normal', 'none'].includes(value('content')) &&
    initial(value('animation-name'), 'none') &&
    initial(value('content-visibility'), 'visible') &&
    initial(value('mix-blend-mode'), 'normal') &&
    ['', 'auto', 'normal'].includes(value('position-anchor')) &&
    initial(value('position-area'), 'none') &&
    initial(value('position-try'), 'none') &&
    initial(value('position-visibility'), 'anchors-visible') &&
    // The backdrop check requires zero padding and border widths, so its
    // background boxes have the same edges.
    ['background-clip', '-webkit-background-clip'].every((property) =>
      backgroundLayersMatch(
        value(property),
        allowEquivalentBoxes
          ? isBackdropBox
          : (layer) => initial(layer, 'border-box'),
      ),
    ) &&
    ['', '0px', 'content-box'].includes(value('overflow-clip-margin')) &&
    ['overflow-x', 'overflow-y'].every((property) =>
      ['', 'visible', 'hidden', 'clip'].includes(value(property)),
    ) &&
    initial(value('outline-style'), 'none') &&
    initial(value('clip'), 'auto') &&
    initial(value('clip-path'), clipPath) &&
    initial(value('-webkit-clip-path'), clipPath) &&
    ['', 'normal', '1'].includes(value('zoom')) &&
    (initial(value('background-image'), 'none') ||
      (backdropPhase && stableRadialBackdrop(style, backdropPhase))) &&
    [
      'filter',
      'backdrop-filter',
      'box-shadow',
      'border-image-source',
      'mask-image',
      'mask-border-source',
      '-webkit-mask-box-image-source',
      '-webkit-box-reflect',
      'transform',
      'translate',
      'scale',
      'rotate',
      'perspective',
      'offset-path',
    ].every((property) => initial(value(property), 'none')) &&
    ['mask-border', '-webkit-mask-box-image'].every((property) => {
      const mask = value(property)
      return !mask || /^none(?:\s|$)/.test(mask)
    }) &&
    ['min-width', 'min-height', 'min-inline-size', 'min-block-size'].every(
      (property) => ['', 'auto', '0px'].includes(value(property)),
    ) &&
    ['max-width', 'max-height', 'max-inline-size', 'max-block-size'].every(
      (property) => initial(value(property), 'none'),
    ) &&
    [
      'top',
      'right',
      'bottom',
      'left',
      'inline-start',
      'inline-end',
      'block-start',
      'block-end',
    ].every((side) =>
      ['margin-' + side, 'padding-' + side, 'border-' + side + '-width'].every(
        (property) => zero(value(property)),
      ),
    ) &&
    Array.from(style).every(
      (property) => !property.includes('radius') || zero(value(property)),
    )
  )
}

function positionedBox(
  style: CSSStyleDeclaration,
  ratio: number,
  {
    opacity = '1',
    clipPath = 'none',
    allowFractionalOrigin = false,
    isBackdrop = false,
  } = {},
) {
  const x = pixel(style.left) * ratio
  const y = pixel(style.top) * ratio
  const width = pixel(style.width) * ratio
  const height = pixel(style.height) * ratio
  const origin = [x, y]
  const aligned = origin.every(Number.isInteger)
  const backgroundOffset =
    isBackdrop && aligned ? nonRepeatingBackdropOffset(style, ratio) : undefined
  const backdropPhase = isBackdrop ? { aligned, backgroundOffset } : undefined
  const value = (name: string) => style.getPropertyValue(name)
  if (
    style.position !== 'absolute' ||
    !stableBox(style, opacity, clipPath, backdropPhase) ||
    ![width, height].every(Number.isInteger) ||
    (!aligned &&
      (!allowFractionalOrigin ||
        !origin.every(
          (offset) =>
            Math.abs(offset - Math.round(offset / ratio) * ratio) < 0.5,
        ))) ||
    x < 0 ||
    y < 0 ||
    width <= 0 ||
    height <= 0 ||
    !initial(value('inset-inline-start'), style.left) ||
    !initial(value('inset-block-start'), style.top) ||
    !initial(value('inline-size'), style.width) ||
    !initial(value('block-size'), style.height)
  )
    return
  return { x, y, width, height, ...(backgroundOffset && { backgroundOffset }) }
}

function opaqueBackdropBox(bounds: Box, clipPath: string, ratio: number) {
  if (clipPath === 'none') return bounds
  const match = basicBackdropClip.exec(clipPath)
  if (!match || match[1] !== 'inset') return

  const values = match[2].trim().split(/\s+/)
  if (values.length > 4) return
  const [top, right = top, bottom = top, left = right] = values
  const inset = (value: string, extent: number) => {
    const distance = /^-?\d+(?:\.\d+)?%$/.test(value)
      ? (parseFloat(value) / 100) * extent
      : pixel(value) * ratio
    // Read only pixels fully inside both the inset and the background fill.
    return Math.max(0, Math.ceil(distance))
  }
  const x = inset(left, bounds.width)
  const y = inset(top, bounds.height)
  const width = bounds.width - x - inset(right, bounds.width)
  const height = bounds.height - y - inset(bottom, bounds.height)
  if (width > 0 && height > 0)
    return { x: bounds.x + x, y: bounds.y + y, width, height }
}

function intersectBoxes(one: Box, other: Box) {
  const x = Math.max(one.x, other.x)
  const y = Math.max(one.y, other.y)
  const width = Math.min(one.x + one.width, other.x + other.width) - x
  const height = Math.min(one.y + one.height, other.y + other.height) - y
  if (width > 0 && height > 0) return { x, y, width, height }
}

function layerShape(
  root: HTMLElement,
  styles: Styles,
  width: number,
  height: number,
  ratio: number,
) {
  const rootStyle = styles(root)
  if (
    root.localName !== 'div' ||
    rootStyle.position !== 'relative' ||
    !stableBox(rootStyle) ||
    pixel(rootStyle.width) !== width ||
    pixel(rootStyle.height) !== height ||
    !initial(rootStyle.getPropertyValue('inline-size'), rootStyle.width) ||
    !initial(rootStyle.getPropertyValue('block-size'), rootStyle.height) ||
    [
      'left',
      'right',
      'top',
      'bottom',
      'inset-inline-start',
      'inset-inline-end',
      'inset-block-start',
      'inset-block-end',
    ].some(
      (property) =>
        !['', 'auto', '0px'].includes(rootStyle.getPropertyValue(property)),
    ) ||
    root.querySelector('dialog[open], [popover]')
  )
    return
  const children = htmlChildren(root)
  if (!children || !children.length || children.length > 32) return
  const layers = children.map(styles)
  if (
    layers.some(
      (style) => style.position !== 'absolute' || !/^-?\d+$/.test(style.zIndex),
    )
  )
    return
  const order = layers.map((style) => Number(style.zIndex))
  if (order.some((level) => level < -0x80000000 || level > 0x7fffffff)) return
  const top = Math.max(...order)
  const index = order.indexOf(top)
  if (top <= 0 || index !== order.lastIndexOf(top)) return
  const layer = children[index]
  const style = layers[index]
  const opacity = style.opacity || '1'
  if (!visibleGroupOpacity.test(opacity)) return
  const box = positionedBox(style, ratio, {
    opacity,
    allowFractionalOrigin: true,
  })
  const pictures = htmlChildren(layer)
  if (
    layer.localName !== 'div' ||
    !box ||
    !containsPaint(style) ||
    box.x + box.width > width * ratio ||
    box.y + box.height > height * ratio ||
    !pictures?.length ||
    pictures.length > 32
  )
    return

  const opaqueFill = opaqueSRGB.test(style.backgroundColor)
  if (
    !opaqueFill &&
    !translucentSRGB.test(style.backgroundColor) &&
    !transparent(style.backgroundColor)
  )
    return

  // A translucent group exposes lower painting even if its own fill is solid.
  const fractional = ![box.x, box.y].every(Number.isInteger)
  const x = Math.ceil(box.x)
  const y = Math.ceil(box.y)
  let backdrops: Backdrop[] = []
  let readbackBox = {
    x,
    y,
    width: Math.floor(box.x + box.width) - x,
    height: Math.floor(box.y + box.height) - y,
  }
  if (readbackBox.width <= 0 || readbackBox.height <= 0) return
  if (!opaqueFill || opacity !== '1') {
    const readBackdrop = (
      behind: number,
      rootBacked: boolean,
    ): Backdrop | undefined => {
      const background = layers[behind]
      const clipPath = background.getPropertyValue('clip-path') || 'none'
      const color = background.backgroundColor
      const alpha = background.opacity || '1'
      if (
        order[behind] < 0 ||
        children[behind].localName !== 'div' ||
        htmlChildren(children[behind])?.length !== 0 ||
        !containsPaint(background) ||
        !(
          opaqueSRGB.test(color) ||
          (rootBacked && (translucentSRGB.test(color) || transparent(color)))
        ) ||
        (rootBacked
          ? !visibleGroupOpacity.test(alpha) ||
            (clipPath !== 'none' && !basicBackdropClip.test(clipPath))
          : alpha !== '1')
      )
        return
      const positioned = positionedBox(background, ratio, {
        opacity: alpha,
        clipPath,
        allowFractionalOrigin: fractional,
        isBackdrop: true,
      })
      if (!positioned) return
      const { backgroundOffset, ...bounds } = positioned
      return {
        index: behind,
        bounds,
        clipPath,
        ...(backgroundOffset && { backgroundOffset }),
      }
    }
    const lower = order.flatMap((_, layer) => (layer === index ? [] : [layer]))
    const rootBacked =
      !fractional &&
      [width * ratio, height * ratio].every(Number.isInteger) &&
      opaqueSRGB.test(rootStyle.backgroundColor)
        ? lower.map((layer) => readBackdrop(layer, true))
        : undefined
    if (rootBacked?.every((layer) => layer !== undefined)) {
      // All lower layers are local fills. The solid root covers the complete
      // image, including paint outside the picture group and its clips.
      backdrops = rootBacked
      readbackBox = { x: 0, y: 0, width: width * ratio, height: height * ratio }
    } else {
      const next = Math.max(...lower.map((layer) => order[layer]))
      if (next < 0) return
      const behind = order.indexOf(next)
      if (behind !== order.lastIndexOf(next)) return
      const backdrop = readBackdrop(behind, false)
      if (!backdrop) return
      const { bounds, clipPath } = backdrop
      if (fractional) {
        if (clipPath !== 'none' || !sameBox(box, bounds)) return
      } else {
        const covered = opaqueBackdropBox(bounds, clipPath, ratio)
        const overlap = covered && intersectBoxes(box, covered)
        if (!overlap) return
        readbackBox = overlap
      }
      backdrops = [backdrop]
    }
  }

  // For a fractional group, children must share its native CSS-pixel phase.
  const positionStep = fractional ? ratio : 1
  const images = pictures.map((picture) => {
    const children = htmlChildren(picture)
    const image = children?.[children.length - 1] as
      HTMLImageElement | undefined
    const sources = children?.slice(0, -1)
    const pictureStyle = styles(picture)
    const pictureBox = positionedBox(pictureStyle, ratio)
    if (
      picture.localName !== 'picture' ||
      !transparent(pictureStyle.backgroundColor) ||
      !image ||
      image.localName !== 'img' ||
      !sources?.length ||
      sources.some(
        (source) =>
          source.localName !== 'source' ||
          source.childNodes.length ||
          !['', 'none', 'inline'].includes(styles(source).display) ||
          !initial(styles(source).boxShadow, 'none') ||
          !initial(styles(source).filter, 'none') ||
          !initial(styles(source).outlineStyle, 'none'),
      ) ||
      !pictureBox ||
      pictureBox.x % positionStep !== 0 ||
      pictureBox.y % positionStep !== 0 ||
      pictureBox.x + pictureBox.width > box.width ||
      pictureBox.y + pictureBox.height > box.height
    )
      return
    const imageStyle = styles(image)
    if (
      !stableBox(imageStyle) ||
      !transparent(imageStyle.backgroundColor) ||
      imageStyle.position !== 'static' ||
      pixel(imageStyle.width) * ratio !== pictureBox.width ||
      pixel(imageStyle.height) * ratio !== pictureBox.height
    )
      return
    return { image, sources, box: pictureBox }
  })
  if (!images.every((image) => image !== undefined)) return
  return { index, backdrops, opacity, box, readbackBox, images, positionStep }
}

function sameBox(left: Box, right: Box) {
  return (
    left.x === right.x &&
    left.y === right.y &&
    left.width === right.width &&
    left.height === right.height
  )
}

function deviceBox(bounds: DOMRect, origin: DOMRect, ratio: number) {
  return {
    x: (bounds.left - origin.left) * ratio,
    y: (bounds.top - origin.top) * ratio,
    width: bounds.width * ratio,
    height: bounds.height * ratio,
  }
}

export function observePictureLayer(
  root: HTMLElement,
  rect: DOMRect,
  ratio: number,
) {
  const style = readDOMMethod(window, 'getComputedStyle')
  const layout = layerShape(root, style, rect.width, rect.height, ratio)
  if (!layout) return
  const layer = root.children[layout.index]
  const measured = readDOMMethod(layer, 'getBoundingClientRect')()
  if (!sameBox(layout.box, deviceBox(measured, rect, ratio))) return
  if (
    layout.backdrops.some(({ index, bounds }) => {
      const element = root.children[index]
      const measured = readDOMMethod(element, 'getBoundingClientRect')()
      return !sameBox(bounds, deviceBox(measured, rect, ratio))
    })
  )
    return
  const images = layout.images.map(({ image, sources, box }) => {
    if (
      !readDOMProperty(image, 'complete') ||
      sources.some((source) =>
        Array.from(readDOMMethod(source, 'getClientRects')()).some(
          (bounds) => bounds.width !== 0 || bounds.height !== 0,
        ),
      )
    )
      return
    const actual = readDOMMethod(image, 'getBoundingClientRect')()
    if (!sameBox(box, deviceBox(actual, measured, ratio))) return
    return {
      box,
      bitmap: {
        width: readDOMProperty(image, 'naturalWidth') * ratio,
        height: readDOMProperty(image, 'naturalHeight') * ratio,
      },
    }
  })
  if (!images.every((image) => image !== undefined)) return
  return {
    index: layout.index,
    backdrops: layout.backdrops,
    opacity: layout.opacity,
    box: layout.box,
    readbackBox: layout.readbackBox,
    images,
  }
}

export function frozenPictureLayer(
  root: HTMLElement,
  width: number,
  height: number,
  ratio: number,
  witness: PictureLayerWitness,
) {
  const layout = layerShape(root, (node) => node.style, width, height, ratio)
  if (
    !layout ||
    layout.index !== witness.index ||
    layout.backdrops.length !== witness.backdrops.length ||
    layout.backdrops.some(
      ({ index, bounds, clipPath, backgroundOffset }, position) => {
        const source = witness.backdrops[position]
        return (
          index !== source.index ||
          clipPath !== source.clipPath ||
          backgroundOffset?.x !== source.backgroundOffset?.x ||
          backgroundOffset?.y !== source.backgroundOffset?.y ||
          !sameBox(bounds, source.bounds)
        )
      },
    ) ||
    layout.opacity !== witness.opacity ||
    !sameBox(layout.box, witness.box) ||
    !sameBox(layout.readbackBox, witness.readbackBox) ||
    layout.images.length !== witness.images.length
  )
    return
  const unchanged = layout.images.every(({ image, sources, box }, index) => {
    const original = witness.images[index]
    const active = sources.filter((source) => source.getAttribute('srcset'))
    return (
      sameBox(box, original.box) &&
      active.length === 1 &&
      !active[0].hasAttribute('media') &&
      canReadbackPictureBitmap(
        image,
        active[0].getAttribute('srcset')!,
        box.width / ratio,
        box.height / ratio,
        ratio,
        original.bitmap,
        layout.positionStep,
      )
    )
  })
  return unchanged ? layout.readbackBox : undefined
}

export function replaceOpaquePictureLayer(
  target: CanvasRenderingContext2D,
  image: HTMLImageElement,
  { x, y, width, height }: Box,
) {
  try {
    const crop = readDocumentMethod(document, 'createElement')('canvas')
    writeDOMProperty(crop, 'width', width)
    writeDOMProperty(crop, 'height', height)
    const reader = readDOMMethod(crop, 'getContext')('2d', {
      alpha: true,
      willReadFrequently: true,
    })
    if (!reader) return
    const { width: outputWidth, height: outputHeight } = target.canvas
    reader.drawImage(image, -x, -y, outputWidth, outputHeight)
    const pixels = reader.getImageData(0, 0, width, height)
    // Only fully painted pixels may replace the normal composition.
    for (let index = 3; index < pixels.data.length; index += 4) {
      if (pixels.data[index] !== 255) return
    }
    target.putImageData(pixels, x, y)
  } catch {
    // Keep the regular raster if the optional readback is unavailable.
  }
}
