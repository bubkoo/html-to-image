async function pixels(source) {
  const image = new Image()
  image.decoding = 'sync'
  image.src = source
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

function differentChannels(expected, actual) {
  if (expected.width !== actual.width || expected.height !== actual.height)
    throw new Error('Video comparison requires matching output dimensions')
  return expected.data.reduce(
    (count, value, index) => count + Number(value !== actual.data[index]),
    0,
  )
}

// Synchronize only the positive fixture, using a second real observer. The
// production observer always remains optional, including in the stalling case.
function nextLayout(root) {
  return new Promise((resolve) => {
    const observer = new ResizeObserver(() => {
      observer.disconnect()
      resolve()
    })
    observer.observe(root)
  })
}

export async function checkFirefoxVideoRaster(api, mediaURL, screenshot) {
  const root = document.createElement('div')
  root.id = 'firefox-video-raster'
  root.style.cssText =
    'position:relative;overflow:hidden;width:240px;height:170px;background:white'
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  root.append(video)
  document.body.append(root)
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  try {
    await new Promise((resolve, reject) => {
      video.addEventListener('loadeddata', resolve, { once: true })
      video.addEventListener('error', reject, { once: true })
      const extension = video.canPlayType('video/webm; codecs="vp8"')
        ? 'webm'
        : 'mp4'
      video.src = `${mediaURL}.${extension}`
      video.load()
    })
    const pixelsAtLoad = document.createElement('canvas')
    pixelsAtLoad.width = video.videoWidth
    pixelsAtLoad.height = video.videoHeight
    pixelsAtLoad.getContext('2d').drawImage(video, 0, 0)
    const fullFrame = pixelsAtLoad.toDataURL()
    const htmlImage = new Image()
    htmlImage.src = fullFrame
    await htmlImage.decode()
    const rows = []
    const modes = [
      'rounded',
      'on-clone-position',
      'near-contain',
      'ordinary-image',
      'on-clone-replacement',
      'observer-stalled',
      'hidden',
      'hidden-after-capture',
    ]
    await modes.reduce(async (previous, mode) => {
      await previous
      const node = mode === 'ordinary-image' ? htmlImage : video
      root.replaceChildren(node)
      const nearContain = mode === 'near-contain'
      node.style.cssText =
        'position:absolute;display:block;left:17.25px;top:13.5px;width:197.5px;' +
        `height:${nearContain ? '111.5px' : '131.5px'};object-fit:${nearContain ? 'contain' : 'cover'};` +
        'object-position:83% 19%;border-radius:13px;background:rgb(255,0,255)'
      const position = mode === 'on-clone-position' ? '20% 25%' : '83% 19%'
      const nativePosition = node.style.objectPosition
      node.style.objectPosition = position
      const native = await pixels(
        'data:image/png;base64,' + (await screenshot(root.id)),
      )
      node.style.objectPosition = nativePosition
      const before = root.outerHTML
      const source = video.currentSrc
      const nativeObserver = window.ResizeObserver
      const requestFrame = window.requestAnimationFrame
      const visibility = Object.getOwnPropertyDescriptor(
        document,
        'visibilityState',
      )
      let observed = 0
      let disconnected = 0
      let animationFrames = 0
      const lateHidden = mode === 'hidden-after-capture'
      const stalled = mode === 'observer-stalled' || mode === 'hidden'
      const failAnimationFrame = () => {
        animationFrames += 1
        throw new Error('Image rendering must not wait for animation frames')
      }
      const hide = () =>
        Object.defineProperty(document, 'visibilityState', {
          configurable: true,
          value: 'hidden',
        })
      if (stalled) {
        window.ResizeObserver = class {
          observe() {
            observed += 1
          }
          disconnect() {
            disconnected += 1
          }
        }
        window.requestAnimationFrame = failAnimationFrame
      }
      if (mode === 'hidden') hide()
      try {
        const capture = await renderer.capture(
          root,
          stalled
            ? {}
            : {
                async onClone({ root: copy }) {
                  if (mode === 'on-clone-position')
                    copy.firstElementChild.style.objectPosition = position
                  if (mode === 'on-clone-replacement') {
                    const original = copy.firstElementChild
                    original.replaceWith(original.cloneNode(false))
                  }
                  await nextLayout(root)
                },
              },
        )
        try {
          const svg = await capture.toSvg()
          if (lateHidden) {
            hide()
            window.requestAnimationFrame = failAnimationFrame
          }
          const image = await capture.toImageData()
          const replay = await pixels(svg)
          const publicImage = new DOMParser()
            .parseFromString(
              decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
              'image/svg+xml',
            )
            .querySelector('img')
          rows.push({
            mode,
            nativeDifference: differentChannels(native, image),
            replayDifference: differentChannels(replay, image),
            nativeReplayDifference: differentChannels(native, replay),
            sourcePreserved:
              before === root.outerHTML &&
              video.paused &&
              video.currentTime === 0 &&
              video.currentSrc === source,
            savedSourcePreserved:
              (await capture.toSvg()) === svg &&
              publicImage.getAttribute('src') === fullFrame &&
              publicImage.style.objectPosition === position,
            observed,
            disconnected,
            animationFrames,
          })
        } finally {
          capture.dispose()
        }
      } finally {
        window.ResizeObserver = nativeObserver
        window.requestAnimationFrame = requestFrame
        if (mode === 'hidden' || lateHidden) {
          if (visibility)
            Object.defineProperty(document, 'visibilityState', visibility)
          else delete document.visibilityState
        }
      }
    }, Promise.resolve())
    return rows
  } finally {
    renderer.dispose()
    video.removeAttribute('src')
    video.load()
    root.remove()
  }
}

export function checkFirefoxVideoRasterRows(rows, compatible) {
  if (rows.length !== 8)
    throw new Error('Firefox video controls are incomplete')
  rows.forEach((row) => {
    const { mode } = row
    const positive = mode === 'rounded' || mode === 'on-clone-position'
    const strict = compatible && (positive || mode === 'near-contain')
    if (
      !row.sourcePreserved ||
      !row.savedSourcePreserved ||
      row.animationFrames ||
      row.observed !== row.disconnected ||
      (mode === 'observer-stalled' && compatible && row.observed !== 1) ||
      (mode === 'hidden' && row.observed !== 0) ||
      (strict
        ? row.nativeDifference !== 0 ||
          (positive && row.nativeReplayDifference === 0)
        : row.replayDifference !== 0)
    )
      throw new Error(JSON.stringify(row))
  })
}
