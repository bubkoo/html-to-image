import { readDocumentMethod } from './document.js'
import { readDOMMethod, readDOMProperty, writeDOMProperty } from './dom.js'
import type { Options } from './types.js'
import { createImage, uuid } from './util.js'

const scrollbar = '::-webkit-scrollbar'
const partSelector = /^([#.][\w-]+)?::-webkit-scrollbar(-track|-thumb)?$/
const opaqueColor = /^rgb\(\d+, \d+, \d+\)$/
const pixels = /^\d+(?:\.\d+)?px$/
const radiusProperties = [
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-left-radius',
  'border-bottom-right-radius',
]

// Native part states are not exposed through getComputedStyle. Only qualify
// scrollbars whose complete authored rules declare static solid paint.
function hasStaticScrollbarStyles(panel: HTMLElement) {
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
                !(part === '-thumb' && radiusProperties.includes(name))),
          )
        )
          return false
        parts.add(part)
        return true
      }),
    ) && parts.size === 3
  )
}

interface ChromiumThumb {
  width: number
  height: number
  autoTrackHeight?: number
  radius: number
  trackColor: string
  thumbColor: string
}

export function readChromiumThumb(
  root: HTMLElement,
  width: number,
  height: number,
): ChromiumThumb | undefined {
  try {
    if (
      !/Chrome\/156\./.test(navigator.userAgent) ||
      !navigator.platform.startsWith('Mac') ||
      devicePixelRatio !== 1 ||
      window.visualViewport?.scale !== 1 ||
      matchMedia('(forced-colors: active)').matches ||
      root.getRootNode() !== document ||
      root.childElementCount !== 1
    )
      return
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
      !opaqueColor.test(track.backgroundColor) ||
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

export async function rasterWithChromiumThumb(
  source: string,
  thumb: ChromiumThumb,
  options: Options,
) {
  const end = encodeURIComponent('</svg>')
  if (!source.endsWith(end)) return source
  const { width, autoTrackHeight, trackColor, thumbColor } = thumb
  try {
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
    const rule = `:root > foreignObject > :first-child > :first-child${scrollbar}-thumb{border-radius:0!important;background:transparent url("${url}") 0 0/${width}px ${height}px no-repeat!important}`
    return (
      source.slice(0, -end.length) +
      encodeURIComponent(`<style>${rule}</style>`) +
      end
    )
  } catch {
    return source
  }
}
