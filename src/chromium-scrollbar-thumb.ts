import { splitCssList } from './css-list.js'
import { readDocumentMethod } from './document.js'
import { readDOMMethod, readDOMProperty, writeDOMProperty } from './dom.js'
import type { Options } from './types.js'
import { createImage, uuid } from './util.js'

const scrollbar = '::-webkit-scrollbar'
const scrollportSelector = ':root > foreignObject > :first-child > :first-child'
const partSelector = /^([#.][\w-]+)?::-webkit-scrollbar(-track|-thumb)?$/
const opaqueColor = /^rgb\(\d+, \d+, \d+\)$/
const pixels = /^\d+(?:\.\d+)?px$/
const trackShadow = /^rgba?\([^()]+\)(?: -?\d+(?:\.\d+)?px){4}(?: inset)?$/
const radiusProperties = [
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-left-radius',
  'border-bottom-right-radius',
]

// Native part states are not exposed through getComputedStyle. Only qualify
// scrollbars whose complete authored rules declare supported static paint.
function hasStaticScrollbarStyles(panel: HTMLElement, partCount = 3) {
  const parts = new Set<string>()
  const sheets = Array.from(document.styleSheets).concat(
    document.adoptedStyleSheets,
  )
  return (
    sheets.every((sheet) =>
      Array.from(sheet.cssRules).every((rule) => {
        if (!(rule instanceof CSSStyleRule) || rule.cssRules.length)
          return false
        const { selectorText } = rule
        if (selectorText.includes('::') && selectorText.includes('\\'))
          return false
        if (!selectorText.toLowerCase().includes(scrollbar)) return true
        const match = partSelector.exec(selectorText)
        if (!match) return false
        const [, prefix, part = ''] = match
        if (prefix && !panel.matches(prefix)) return true
        const length = part === '-thumb' ? 'height' : part ? '' : 'width'
        if (
          Array.from(rule.style).some(
            (name) =>
              rule.style.getPropertyPriority(name) ||
              (name !== length &&
                !name.startsWith('background-') &&
                !(
                  (part === '-thumb' || part === '-track') &&
                  radiusProperties.includes(name)
                ) &&
                !(part === '-track' && name === 'box-shadow')),
          )
        )
          return false
        parts.add(part)
        return true
      }),
    ) && parts.size === partCount
  )
}

interface ChromiumThumb {
  kind: 'solid'
  width: number
  height: number
  autoTrackHeight?: number
  radius: number
  trackColor: string
  thumbColor: string
}

interface ChromiumShadowScrollbar {
  kind: 'track-shadow'
  width: number
  frameWidth: number
  height: number
}

interface ChromiumDefaultScrollbar {
  kind: 'default-readback'
  left: number
  top: number
  width: number
  height: number
}

function readDefaultScrollbar(
  root: HTMLElement,
  frameWidth: number,
  frameHeight: number,
): ChromiumDefaultScrollbar | undefined {
  if (!document.hasFocus()) return
  // The verified case uses inline overflow. Inspect that cheap signal before
  // reading layout for a potential scrollport.
  const candidates = [
    root,
    ...Array.from(root.querySelectorAll('[style*="overflow" i]')),
  ]
  const scrollable = ['auto', 'scroll']
  let panel: HTMLElement | undefined
  for (let index = 0; index < candidates.length; index += 1) {
    const element = candidates[index]
    if (
      !(element instanceof HTMLElement) ||
      ![element.style.overflowX, element.style.overflowY].some((value) =>
        scrollable.includes(value),
      )
    )
      continue
    const style = getComputedStyle(element)
    const vertical =
      scrollable.includes(style.overflowY) &&
      element.scrollHeight > element.clientHeight &&
      element.offsetWidth > element.clientWidth
    const horizontal =
      scrollable.includes(style.overflowX) &&
      element.scrollWidth > element.clientWidth &&
      element.offsetHeight > element.clientHeight
    if (!vertical && !horizontal) continue
    if (panel) return
    panel = element
  }
  if (
    !panel ||
    panel.childElementCount ||
    panel.matches(':hover, :active') ||
    panel.assignedSlot ||
    panel.getRootNode() !== document ||
    panel.clientLeft ||
    panel.clientTop ||
    panel.offsetHeight !== panel.clientHeight ||
    panel.scrollWidth !== panel.clientWidth
  )
    return
  const style = getComputedStyle(panel)
  if (
    style.appearance !== 'none' ||
    style.borderWidth !== '0px' ||
    style.direction !== 'ltr' ||
    style.visibility !== 'visible' ||
    style.writingMode !== 'horizontal-tb' ||
    style.resize !== 'none' ||
    style.zoom !== '1' ||
    style.scrollbarWidth !== 'auto' ||
    style.scrollbarColor !== 'auto' ||
    style.scrollbarGutter !== 'auto' ||
    !hasStaticScrollbarStyles(panel, 0)
  )
    return
  for (
    let element: Element | null = panel;
    element;
    element = element.parentElement
  ) {
    const computed = getComputedStyle(element)
    if (
      element.assignedSlot ||
      [
        computed.transform,
        computed.translate,
        computed.rotate,
        computed.scale,
        computed.perspective,
        computed.offsetPath,
      ].some((value) => value !== 'none') ||
      computed.zoom !== '1'
    )
      return
  }
  const rect = panel.getBoundingClientRect()
  const frame = root.getBoundingClientRect()
  const width = panel.offsetWidth - panel.clientWidth
  const { height } = rect
  const left = rect.right - frame.left - width
  const top = rect.top - frame.top
  if (
    ![frame.left, frame.top, rect.left, left, top, width, height].every(
      Number.isInteger,
    ) ||
    left < 0 ||
    top < 0 ||
    left + width > frameWidth ||
    top + height > frameHeight
  )
    return
  return { kind: 'default-readback', left, top, width, height }
}

function canIsolateScrollbar(node: HTMLElement, style: CSSStyleDeclaration) {
  return (
    style.transform === 'none' &&
    style.translate === 'none' &&
    style.rotate === 'none' &&
    style.scale === 'none' &&
    style.filter === 'none' &&
    style.backdropFilter === 'none' &&
    style.mixBlendMode === 'normal' &&
    style.clipPath === 'none' &&
    style.maskImage === 'none' &&
    style.opacity === '1' &&
    style.visibility === 'visible' &&
    style.borderWidth === '0px' &&
    radiusProperties.every((name) => style.getPropertyValue(name) === '0px') &&
    ['::before', '::after'].every((part) =>
      ['none', 'normal'].includes(getComputedStyle(node, part).content),
    ) &&
    Array.from(node.childNodes).every(
      (child) =>
        child.nodeType !== Node.TEXT_NODE || !child.textContent?.trim(),
    )
  )
}

export function readChromiumThumb(
  root: HTMLElement,
  width: number,
  height: number,
):
  | ChromiumThumb
  | ChromiumShadowScrollbar
  | ChromiumDefaultScrollbar
  | undefined {
  try {
    const chrome = /Chrome\/(156|159)\./.exec(navigator.userAgent)
    if (
      !chrome ||
      !navigator.platform.startsWith('Mac') ||
      devicePixelRatio !== 1 ||
      window.visualViewport?.scale !== 1 ||
      matchMedia('(forced-colors: active)').matches ||
      root.getRootNode() !== document
    )
      return
    if (chrome[1] === '159') return readDefaultScrollbar(root, width, height)
    if (root.childElementCount !== 1) return
    const panel = root.firstElementChild
    if (
      !(panel instanceof HTMLDivElement) ||
      panel.childElementCount !== 1 ||
      panel.matches(':hover, :active') ||
      panel.offsetWidth !== width ||
      panel.clientHeight !== height ||
      panel.scrollWidth !== panel.clientWidth ||
      panel.scrollHeight <= height
    )
      return
    const rect = panel.getBoundingClientRect()
    const rootRect = root.getBoundingClientRect()
    const content = panel.firstElementChild!.getBoundingClientRect()
    const style = getComputedStyle(panel)
    if (
      ![rect.x, rect.y, rect.width, rect.height].every(Number.isInteger) ||
      rect.width !== width ||
      rect.height !== height ||
      rect.x !== rootRect.x ||
      rect.y !== rootRect.y ||
      rect.width !== rootRect.width ||
      rect.height !== rootRect.height ||
      content.height !== panel.scrollHeight ||
      content.y + panel.scrollTop !== rect.top ||
      style.transform !== 'none' ||
      style.zoom !== '1' ||
      style.writingMode !== 'horizontal-tb' ||
      style.direction !== 'ltr' ||
      style.scrollbarColor !== 'auto' ||
      style.scrollbarWidth !== 'auto' ||
      style.scrollbarGutter !== 'auto' ||
      style.resize !== 'none' ||
      !['auto', 'scroll'].includes(style.overflowY) ||
      !hasStaticScrollbarStyles(panel)
    )
      return

    const bar = getComputedStyle(panel, scrollbar)
    const track = getComputedStyle(panel, `${scrollbar}-track`)
    const thumb = getComputedStyle(panel, `${scrollbar}-thumb`)
    const gutterWidth = width - panel.clientWidth
    const auto = thumb.height === 'auto'
    if (
      gutterWidth <= 0 ||
      Math.trunc(parseFloat(bar.width)) !== gutterWidth ||
      !opaqueColor.test(thumb.backgroundColor) ||
      track.backgroundImage !== 'none' ||
      thumb.backgroundImage !== 'none' ||
      track.backgroundClip !== 'border-box' ||
      thumb.backgroundClip !== 'border-box' ||
      (!auto && !pixels.test(thumb.height)) ||
      !pixels.test(thumb.borderTopLeftRadius) ||
      !radiusProperties.every(
        (name) => thumb.getPropertyValue(name) === thumb.borderTopLeftRadius,
      )
    )
      return

    if (track.boxShadow !== 'none') {
      if (
        splitCssList(track.boxShadow).some(
          (shadow) => !trackShadow.test(shadow),
        ) ||
        bar.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
        bar.backgroundImage !== 'none' ||
        !canIsolateScrollbar(root, getComputedStyle(root)) ||
        !canIsolateScrollbar(panel, style)
      )
        return
      return {
        kind: 'track-shadow',
        width: gutterWidth,
        frameWidth: width,
        height,
      }
    }
    if (
      !opaqueColor.test(track.backgroundColor) ||
      radiusProperties.some((name) => track.getPropertyValue(name) !== '0px')
    )
      return

    // Use Blink's float arithmetic for the proportional length. The theme
    // minimum for auto is only observable when painting the scrollbar.
    const naturalHeight = Math.round(
      Math.fround(Math.fround(height / panel.scrollHeight) * height),
    )
    const thumbHeight = auto
      ? naturalHeight
      : Math.trunc(parseFloat(thumb.height))
    const radius = Math.min(
      parseFloat(thumb.borderTopLeftRadius),
      gutterWidth / 2,
    )
    if (
      (!auto && thumbHeight <= naturalHeight) ||
      thumbHeight >= height ||
      !radius
    )
      return
    return {
      kind: 'solid',
      width: gutterWidth,
      height: thumbHeight,
      autoTrackHeight: auto ? height : undefined,
      radius,
      trackColor: track.backgroundColor,
      thumbColor: thumb.backgroundColor,
    }
  } catch {
    // Keep the existing raster when the source document or rules are unreadable.
    return undefined
  }
}

async function readAutomaticMinimum(width: number, options: Options) {
  const track = 64
  const imageWidth = width + 1
  const id = uuid()
  // A tall child forces the auto thumb to its minimum in a separate SVG image.
  // This never reads or mutates the source page and avoids a full capture draw.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${imageWidth}" height="${track}" data-hti-scrollbar-minimum=""><foreignObject width="${imageWidth}" height="${track}"><div xmlns="http://www.w3.org/1999/xhtml" id="${id}" style="width:${imageWidth}px;height:${track}px;overflow-y:scroll;overflow-x:hidden;background:white"><style>#${id}${scrollbar}{width:${width}px}#${id}${scrollbar}-track{background:white}#${id}${scrollbar}-thumb{background:red;border-radius:0}</style><div style="height:16384px"/></div></foreignObject></svg>`
  const probe = await createImage(
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    options,
  )
  if (
    readDOMProperty(probe, 'naturalWidth') !== imageWidth ||
    readDOMProperty(probe, 'naturalHeight') !== track
  )
    return 0
  const canvas = readDocumentMethod(document, 'createElement')('canvas')
  writeDOMProperty(canvas, 'width', imageWidth)
  writeDOMProperty(canvas, 'height', track)
  const context = readDOMMethod(canvas, 'getContext')('2d', {
    willReadFrequently: true,
  })
  if (!context) return 0
  readDOMMethod(context, 'drawImage')(probe, 0, 0)
  const { data } = readDOMMethod(context, 'getImageData')(1, 0, width, track)
  const stride = width * 4
  let minimum = 0
  for (let y = 0; y < track; y += 1) {
    const start = y * stride
    const shade = data[start + 1]
    if (shade !== 0 && shade !== 255) return 0
    for (let i = start; i < start + stride; i += 4) {
      if (
        data[i] !== 255 ||
        data[i + 1] !== shade ||
        data[i + 2] !== shade ||
        data[i + 3] !== 255
      )
        return 0
    }
    if (shade === 0) {
      if (minimum !== y) return 0
      minimum += 1
    }
  }
  return minimum < track ? minimum : 0
}

async function rasterShadowScrollbar(
  source: string,
  bar: ChromiumShadowScrollbar,
  options: Options,
) {
  const encoded = source.slice(source.indexOf(',') + 1)
  const doc = new DOMParser().parseFromString(
    decodeURIComponent(encoded),
    'image/svg+xml',
  )
  const svg = doc.documentElement
  const foreign = svg.querySelector('foreignObject')
  const root = foreign?.firstElementChild as HTMLElement | undefined
  const panel = root?.firstElementChild as HTMLElement | undefined
  const content = panel?.firstElementChild as HTMLElement | undefined
  if (!foreign || !root?.style || !panel?.style || !content?.style) return

  const { width, height, frameWidth } = bar
  svg.setAttribute('data-hti-scrollbar-group', '')
  svg.setAttribute('width', String(width))
  svg.setAttribute('height', String(height))
  svg.setAttribute('viewBox', `${frameWidth - width} 0 ${width} ${height}`)
  foreign.setAttribute('width', String(frameWidth))
  foreign.setAttribute('height', String(height))
  // Blink clips track paint to the gutter. Keep layout and the scroll anchor
  // while painting the track and thumb together at that origin. The final SVG
  // then composes the original foreground over the group.
  ;[root, panel].forEach((box) => {
    box.style.setProperty('background', 'none', 'important')
    box.style.setProperty('box-shadow', 'none', 'important')
    box.style.setProperty('outline', 'none', 'important')
  })
  content.style.setProperty('opacity', '0', 'important')
  const image = await createImage(
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`,
    options,
  )
  if (
    readDOMProperty(image, 'naturalWidth') !== width ||
    readDOMProperty(image, 'naturalHeight') !== height
  )
    return
  const canvas = readDocumentMethod(document, 'createElement')('canvas')
  writeDOMProperty(canvas, 'width', width)
  writeDOMProperty(canvas, 'height', height)
  const context = readDOMMethod(canvas, 'getContext')('2d')
  if (!context) return
  readDOMMethod(context, 'drawImage')(image, 0, 0)
  const { data } = readDOMMethod(context, 'getImageData')(0, 0, width, height)
  if (!data.some((channel, index) => index % 4 === 3 && channel !== 0)) return
  const url = readDOMMethod(canvas, 'toDataURL')('image/png')
  if (!url.startsWith('data:image/png;')) return
  const selector = scrollportSelector + scrollbar
  return `${selector}-track{box-shadow:none!important;border-radius:0!important;background:transparent url("${url}") 0 0/${width}px ${height}px no-repeat!important}${selector}-thumb{background:transparent!important}`
}

export async function rasterWithChromiumThumb(
  source: string,
  thumb: ChromiumThumb | ChromiumShadowScrollbar,
  options: Options,
) {
  const end = encodeURIComponent('</svg>')
  if (!source.endsWith(end)) return source
  try {
    if (thumb.kind === 'track-shadow') {
      const rule = await rasterShadowScrollbar(source, thumb, options)
      return rule
        ? source.slice(0, -end.length) +
            encodeURIComponent(`<style>${rule}</style>`) +
            end
        : source
    }
    const { width, autoTrackHeight, trackColor, thumbColor } = thumb
    let { height } = thumb
    if (autoTrackHeight !== undefined) {
      const minimum = await readAutomaticMinimum(width, options)
      if (!minimum) return source
      height = Math.max(height, minimum)
      if (height >= autoTrackHeight) return source
    }
    const radius = Math.min(thumb.radius, height / 2)
    const canvas = readDocumentMethod(document, 'createElement')('canvas')
    writeDOMProperty(canvas, 'width', width)
    writeDOMProperty(canvas, 'height', height)
    const context = readDOMMethod(canvas, 'getContext')('2d')
    if (!context) return source
    writeDOMProperty(context, 'fillStyle', trackColor)
    readDOMMethod(context, 'fillRect')(0, 0, width, height)
    writeDOMProperty(context, 'fillStyle', thumbColor)
    readDOMMethod(context, 'beginPath')()
    readDOMMethod(context, 'roundRect')(0, 0, width, height, radius)
    readDOMMethod(context, 'fill')()
    const url = readDOMMethod(canvas, 'toDataURL')('image/png')
    if (!url.startsWith('data:image/png;')) return source
    // Blend over the track before embedding the image in the native thumb.
    // Nested SVG images sample fractional corner coverage differently.
    const rule = `${scrollportSelector}${scrollbar}-thumb{border-radius:0!important;background:transparent url("${url}") 0 0/${width}px ${height}px no-repeat!important}`
    return (
      source.slice(0, -end.length) +
      encodeURIComponent(`<style>${rule}</style>`) +
      end
    )
  } catch {
    return source
  }
}

export function replaceDefaultScrollbar(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  area: ChromiumDefaultScrollbar,
) {
  try {
    const { left, top, width, height } = area
    const canvas = readDocumentMethod(document, 'createElement')('canvas')
    writeDOMProperty(canvas, 'width', width)
    writeDOMProperty(canvas, 'height', height)
    const reader = readDOMMethod(canvas, 'getContext')('2d', {
      willReadFrequently: true,
    })
    if (!reader) return
    // Read only the gutter from the same image. A readback-oriented canvas
    // changes glyph compositing outside the gutter in Chromium 159.
    readDOMMethod(reader, 'drawImage')(image, -left, -top)
    const pixels = readDOMMethod(reader, 'getImageData')(0, 0, width, height)
    if (
      pixels.data.every((channel, index) => index % 4 !== 3 || channel === 255)
    )
      readDOMMethod(context, 'putImageData')(pixels, left, top)
  } catch {
    // Keep the default-context raster when a gutter readback is unavailable.
  }
}
