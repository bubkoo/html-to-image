import { readDocumentMethod } from './document.js'
import { readDOMMethod, readDOMProperty, writeDOMProperty } from './dom.js'
import { canReadbackPictureBitmap } from './snapshot-density.js'

type Box = { x: number; y: number; width: number; height: number }
type BitmapSize = { width: number; height: number }
type Styles = (element: HTMLElement) => CSSStyleDeclaration

export interface PictureLayerWitness {
  index: number
  backdropIndex?: number
  opacity: string
  box: Box
  images: { box: Box; bitmap: BitmapSize }[]
}

const html = 'http://www.w3.org/1999/xhtml'
const zero = (value: string) => !value || /^(?:0(?:px|%)?\s*)+$/.test(value)
const initial = (value: string, expected: string) =>
  !value || value === expected
const pixel = (value: string) =>
  /^-?\d+(?:\.\d+)?px$/.test(value) ? parseFloat(value) : NaN
const transparent = (value: string) =>
  ['', 'transparent', 'rgba(0, 0, 0, 0)'].includes(value)
const opaqueSRGB =
  /^rgb\(\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*\)$/
const translucentSRGB =
  /^rgba\(\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?\s*,\s*0\.\d+\s*\)$/
const visibleGroupOpacity = /^(?:1|0\.\d*[1-9]\d*)$/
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

function stableBox(style: CSSStyleDeclaration, opacity = '1') {
  const value = (name: string) => style.getPropertyValue(name)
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
    initial(value('background-clip'), 'border-box') &&
    initial(value('-webkit-background-clip'), 'border-box') &&
    ['', '0px', 'content-box'].includes(value('overflow-clip-margin')) &&
    ['overflow-x', 'overflow-y'].every((property) =>
      ['', 'visible', 'hidden', 'clip'].includes(value(property)),
    ) &&
    initial(value('outline-style'), 'none') &&
    initial(value('clip'), 'auto') &&
    ['', 'normal', '1'].includes(value('zoom')) &&
    [
      'background-image',
      'filter',
      'backdrop-filter',
      'box-shadow',
      'border-image-source',
      'clip-path',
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
  opacity = '1',
) {
  const x = pixel(style.left) * ratio
  const y = pixel(style.top) * ratio
  const width = pixel(style.width) * ratio
  const height = pixel(style.height) * ratio
  const value = (name: string) => style.getPropertyValue(name)
  if (
    style.position !== 'absolute' ||
    !stableBox(style, opacity) ||
    ![x, y, width, height].every(Number.isInteger) ||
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
  return { x, y, width, height }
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
  if (!children || children.length < 2 || children.length > 32) return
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
  const box = positionedBox(style, ratio, opacity)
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
  let backdropIndex: number | undefined
  if (!opaqueFill || opacity !== '1') {
    const next = Math.max(
      ...order.filter((_, candidate) => candidate !== index),
    )
    const behind = order.indexOf(next)
    const backdrop = children[behind]
    const background = layers[behind]
    const bounds = positionedBox(background, ratio)
    if (
      next < 0 ||
      behind !== order.lastIndexOf(next) ||
      backdrop.localName !== 'div' ||
      htmlChildren(backdrop)?.length !== 0 ||
      !containsPaint(background) ||
      !opaqueSRGB.test(background.backgroundColor) ||
      !bounds ||
      !sameBox(box, bounds)
    )
      return
    backdropIndex = behind
  }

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
  return { index, backdropIndex, opacity, box, images }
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
  if (layout.backdropIndex !== undefined) {
    const backdrop = root.children[layout.backdropIndex]
    const bounds = readDOMMethod(backdrop, 'getBoundingClientRect')()
    if (!sameBox(layout.box, deviceBox(bounds, rect, ratio))) return
  }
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
    ...(layout.backdropIndex !== undefined
      ? { backdropIndex: layout.backdropIndex }
      : {}),
    opacity: layout.opacity,
    box: layout.box,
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
    layout.backdropIndex !== witness.backdropIndex ||
    layout.opacity !== witness.opacity ||
    !sameBox(layout.box, witness.box) ||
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
      )
    )
  })
  return unchanged ? layout.box : undefined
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
