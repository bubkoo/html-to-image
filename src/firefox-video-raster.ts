import { readDOMMethod, readDOMProperty } from './dom.js'
import type { CaptureTask } from './task.js'

const htmlNS = 'http://www.w3.org/1999/xhtml'
const pixelBudget = 1024 * 1024
const appUnitsPerPixel = 60
const pixels = /^-?\d+(?:\.\d+)?px$/
const percentages = /^(\d+(?:\.\d+)?)% (\d+(?:\.\d+)?)%$/

interface VideoBox {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly top: number
}

export interface FirefoxVideoFrame {
  readonly box: VideoBox
  readonly source: string
  readonly naturalWidth: number
  readonly naturalHeight: number
}

function pausedFrame(video: HTMLVideoElement) {
  return (
    readDOMProperty(video, 'paused') &&
    !readDOMProperty(video, 'seeking') &&
    !readDOMProperty(video, 'controls') &&
    !readDOMProperty(video, 'poster') &&
    !readDOMProperty(video, 'srcObject') &&
    readDOMProperty(video, 'textTracks').length === 0 &&
    !!readDOMProperty(video, 'currentSrc') &&
    readDOMProperty(video, 'readyState') >=
      readDOMProperty(video, 'HAVE_CURRENT_DATA')
  )
}

function matchesBox(image: HTMLImageElement, box: VideoBox) {
  return (['width', 'height', 'left', 'top'] as const).every((name) => {
    const value = image.style[name]
    return pixels.test(value) && parseFloat(value) === box[name]
  })
}

export function observeFirefoxVideo(
  root: HTMLElement,
  task: CaptureTask,
  width: number,
  height: number,
  pixelRatio: number,
) {
  if (
    ![1, 2, 3].includes(pixelRatio) ||
    ![width, height].every((size) => Number.isInteger(size) && size > 0) ||
    width * pixelRatio > 2048 ||
    height * pixelRatio > 2048 ||
    width * height * pixelRatio * pixelRatio > pixelBudget ||
    task.options.onCloneNode ||
    !/\bGecko\/20100101 Firefox\/157\.0\b/.test(navigator.userAgent) ||
    !navigator.platform.startsWith('Mac') ||
    document.visibilityState !== 'visible' ||
    typeof ResizeObserver === 'undefined'
  )
    return undefined
  const signal = task.context.signal
  let observer: ResizeObserver | undefined
  let gridConfirmed = false
  const stop = () => {
    observer?.disconnect()
    observer = undefined
    gridConfirmed = false
    signal.removeEventListener('abort', stop)
    document.removeEventListener('visibilitychange', stop)
  }
  try {
    if (
      readDOMProperty(root, 'ownerDocument') !== document ||
      readDOMProperty(root, 'localName') !== 'div' ||
      readDOMProperty(root, 'childElementCount') !== 1
    )
      return undefined
    const video = readDOMProperty(root, 'firstElementChild') as HTMLVideoElement
    if (
      readDOMProperty(video, 'namespaceURI') !== htmlNS ||
      readDOMProperty(video, 'localName') !== 'video' ||
      !pausedFrame(video) ||
      readDOMProperty(video, 'offsetParent') !== root
    )
      return undefined
    const viewport = readDOMMethod(root, 'getBoundingClientRect')()
    if (
      viewport.width !== width ||
      viewport.height !== height ||
      ![viewport.left, viewport.top].every((value) =>
        Number.isInteger(value * pixelRatio),
      )
    )
      return undefined
    const rect = readDOMMethod(video, 'getBoundingClientRect')()
    if (!rect.width || !rect.height) return undefined
    const box = {
      width: rect.width,
      height: rect.height,
      left: rect.left - viewport.left,
      top: rect.top - viewport.top,
    }
    const mediaSource = readDOMProperty(video, 'currentSrc')
    const mediaTime = readDOMProperty(video, 'currentTime')
    const copies = new WeakMap<Element, FirefoxVideoFrame>()
    observer = new ResizeObserver(([entry]) => {
      if (!observer) return
      const css = entry?.contentBoxSize?.[0]
      const device = entry?.devicePixelContentBoxSize?.[0]
      gridConfirmed =
        !!css &&
        !!device &&
        css.inlineSize === width &&
        css.blockSize === height &&
        device.inlineSize === width * pixelRatio &&
        device.blockSize === height * pixelRatio
    })
    observer.observe(root, { box: 'device-pixel-content-box' })
    signal.addEventListener('abort', stop, { once: true })
    document.addEventListener('visibilitychange', stop, { once: true })
    return {
      rememberClone(copy: HTMLElement) {
        const image = readDOMProperty(
          copy,
          'firstElementChild',
        ) as HTMLImageElement | null
        if (
          !observer ||
          !image ||
          image.localName !== 'img' ||
          task.getCloneSource(image) !== video ||
          readDOMProperty(video, 'currentSrc') !== mediaSource ||
          readDOMProperty(video, 'currentTime') !== mediaTime ||
          !pausedFrame(video) ||
          !matchesBox(image, box)
        )
          return
        const currentViewport = readDOMMethod(root, 'getBoundingClientRect')()
        if (
          currentViewport.left !== viewport.left ||
          currentViewport.top !== viewport.top
        )
          return
        const source = image.getAttribute('src')
        const naturalWidth = readDOMProperty(image, 'naturalWidth')
        const naturalHeight = readDOMProperty(image, 'naturalHeight')
        if (
          source?.startsWith('data:image/png;base64,') &&
          naturalWidth &&
          naturalHeight &&
          naturalWidth * naturalHeight <= pixelBudget
        )
          copies.set(image, { source, box, naturalWidth, naturalHeight })
      },
      finish(copy: HTMLElement) {
        // Observation has no await. A hidden or throttled tab can complete the
        // same export even if the browser never delivers a layout notification.
        const confirmed =
          gridConfirmed && document.visibilityState === 'visible'
        stop()
        const image = readDOMProperty(copy, 'firstElementChild')
        return confirmed && image ? copies.get(image) : undefined
      },
      stop,
    }
  } catch {
    stop()
    return undefined
  }
}

export function firefoxVideoDestination(
  root: HTMLElement,
  frame: FirefoxVideoFrame,
) {
  const image = root.firstElementChild as HTMLImageElement | null
  if (
    root.childElementCount !== 1 ||
    image?.namespaceURI !== htmlNS ||
    image.localName !== 'img' ||
    image.hasAttribute('hidden') ||
    image.hasAttribute('popover') ||
    image.getAttribute('srcset') ||
    image.getAttribute('src') !== frame.source ||
    !matchesBox(image, frame.box)
  )
    return undefined
  const style = image.style
  const fit = style.objectFit
  const position = percentages.exec(style.objectPosition)
  if (
    !position ||
    Number(position[1]) > 100 ||
    Number(position[2]) > 100 ||
    !['cover', 'contain', 'fill', 'none', 'scale-down'].includes(fit) ||
    !['', 'none'].includes(style.getPropertyValue('object-view-box')) ||
    !['', 'auto'].includes(style.imageRendering) ||
    !['', 'none'].includes(style.outlineStyle) ||
    !['', 'none'].includes(style.backgroundImage)
  )
    return undefined
  // Gecko fits and positions in app units. Contain uses the available
  // dimension when the unused space is less than a CSS pixel.
  const width = Math.round(frame.box.width * appUnitsPerPixel)
  const height = Math.round(frame.box.height * appUnitsPerPixel)
  const naturalWidth = frame.naturalWidth * appUnitsPerPixel
  const naturalHeight = frame.naturalHeight * appUnitsPerPixel
  let paintedWidth = width
  let paintedHeight = height
  if (fit === 'none') {
    paintedWidth = naturalWidth
    paintedHeight = naturalHeight
  } else if (fit !== 'fill') {
    const cover = fit === 'cover'
    const ratio = Math.fround(naturalWidth / naturalHeight)
    const widthAtFullHeight = Math.fround(height * ratio)
    if (width < widthAtFullHeight === cover) {
      paintedWidth = Math.round(widthAtFullHeight)
    } else {
      paintedHeight = Math.round(Math.fround(width * Math.fround(1 / ratio)))
    }
    if (!cover) {
      if (width - paintedWidth < appUnitsPerPixel) paintedWidth = width
      if (height - paintedHeight < appUnitsPerPixel) paintedHeight = height
    }
    if (fit === 'scale-down') {
      paintedWidth = Math.min(paintedWidth, naturalWidth)
      paintedHeight = Math.min(paintedHeight, naturalHeight)
    }
  }
  const offset = (space: number, percentage: string) =>
    Math.round(Math.fround(space * Math.fround(Number(percentage) / 100))) /
    appUnitsPerPixel
  return {
    image,
    width: paintedWidth / appUnitsPerPixel,
    height: paintedHeight / appUnitsPerPixel,
    left: offset(width - paintedWidth, position[1]),
    top: offset(height - paintedHeight, position[2]),
  }
}
