import { readDocumentMethod } from './document.js'
import { readDOMMethod, writeDOMProperty } from './dom.js'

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
    if (
      gutterWidth <= 0 ||
      Math.trunc(parseFloat(bar.width)) !== gutterWidth ||
      !opaqueColor.test(track.backgroundColor) ||
      !opaqueColor.test(thumb.backgroundColor) ||
      track.backgroundImage !== 'none' ||
      thumb.backgroundImage !== 'none' ||
      track.backgroundClip !== 'border-box' ||
      thumb.backgroundClip !== 'border-box' ||
      !pixels.test(thumb.height) ||
      !pixels.test(thumb.borderTopLeftRadius) ||
      !radiusProperties.every(
        (name) => thumb.getPropertyValue(name) === thumb.borderTopLeftRadius,
      )
    )
      return

    // Use the author's binding minimum, leaving thumb placement to Blink.
    const naturalHeight = Math.round(
      Math.fround(Math.fround(height / panel.scrollHeight) * height),
    )
    const thumbHeight = Math.trunc(parseFloat(thumb.height))
    const radius = Math.min(
      parseFloat(thumb.borderTopLeftRadius),
      thumbHeight / 2,
      gutterWidth / 2,
    )
    if (thumbHeight <= naturalHeight || thumbHeight >= height || !radius) return
    return {
      width: gutterWidth,
      height: thumbHeight,
      radius,
      trackColor: track.backgroundColor,
      thumbColor: thumb.backgroundColor,
    }
  } catch {
    // Keep the existing raster when the source document or rules are unreadable.
    return undefined
  }
}

export function rasterWithChromiumThumb(source: string, thumb: ChromiumThumb) {
  const end = encodeURIComponent('</svg>')
  if (!source.endsWith(end)) return source
  const { width, height, radius, trackColor, thumbColor } = thumb
  try {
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
