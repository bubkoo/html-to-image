const dimensions = [240, 170]
const variants = [
  { name: 'horizontal-cover', fit: 'cover', height: 131.5, top: 13 },
  { name: 'vertical-cover', fit: 'cover', height: 93.5, top: 13.5 },
  { name: 'contain', fit: 'contain', height: 131.5, top: 13 },
  { name: 'fill', fit: 'fill', height: 131.5, top: 13 },
  { name: 'transparent', fit: 'cover', height: 131.5, top: 13 },
  { name: 'quarter-pixel-origin', fit: 'cover', height: 131.5, top: 13.25 },
  { name: 'rounded', fit: 'cover', height: 131.5, top: 13, radius: 13 },
  { name: 'ordinary-image', fit: 'cover', height: 131.5, top: 13 },
  { name: 'custom-position', fit: 'cover', height: 131.5, top: 13 },
]

async function readImage(source, readback, width, height) {
  const image = new Image()
  image.decoding = 'sync'
  image.src = source
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = width ?? image.naturalWidth
  canvas.height = height ?? image.naturalHeight
  const context = canvas.getContext('2d', { willReadFrequently: readback })
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

function compare(expected, actual) {
  if (expected.width !== actual.width || expected.height !== actual.height)
    throw new Error('Video comparison must use the native bitmap size')
  return expected.data.reduce(
    (count, channel, index) => count + Number(channel !== actual.data[index]),
    0,
  )
}

export async function checkVideoRasterGrid(api, videoURL, readNative) {
  const root = document.createElement('div')
  root.id = 'video-raster-grid'
  root.style.cssText =
    'position:relative;width:240px;height:170px;overflow:hidden;background:white'
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  root.append(video)
  document.body.append(root)
  const renderer = api.createRenderer()
  try {
    await new Promise((resolve, reject) => {
      video.addEventListener('loadeddata', resolve, { once: true })
      video.addEventListener('error', reject, { once: true })
      const extension = video.canPlayType('video/webm; codecs="vp8"')
        ? 'webm'
        : 'mp4'
      video.src = `${videoURL}.${extension}`
      video.load()
    })
    const intrinsic = document.createElement('canvas')
    intrinsic.width = video.videoWidth
    intrinsic.height = video.videoHeight
    intrinsic.getContext('2d').drawImage(video, 0, 0)
    const frame = intrinsic.toDataURL()
    const image = new Image()
    image.src = frame
    await image.decode()
    const originalSource = video.currentSrc
    const rows = []
    await variants.reduce(
      async (previous, { name, fit, height, top, radius }) => {
        await previous
        root.style.backgroundColor =
          name === 'transparent' ? 'transparent' : 'white'
        const node = name === 'ordinary-image' ? image : video
        root.replaceChildren(node)
        node.style.cssText =
          `display:block;position:absolute;left:17px;top:${top}px;` +
          `width:197.5px;height:${height}px;object-fit:${fit};object-position:83% 19%;` +
          `border-radius:${radius ?? 0}px;background:rgb(255,0,255)`
        const original = root.outerHTML
        const native = await readImage(
          'data:image/png;base64,' + (await readNative(root.id)),
          true,
        )
        const options = { pixelRatio: 2, skipFonts: true }
        if (name === 'custom-position') {
          options.onClone = ({ root }) => {
            root.firstElementChild.style.objectPosition = '20% 25%'
          }
        }
        const capture = await renderer.capture(root, options)
        try {
          const svg = await capture.toSvg()
          const xml = new DOMParser().parseFromString(
            decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
            'image/svg+xml',
          )
          const frozen = xml.querySelector('img')
          const width = dimensions[0] * 2
          const height = dimensions[1] * 2
          const replay = await readImage(svg, false, width, height)
          const liveUnchanged = root.outerHTML === original
          root.replaceChildren()
          const exported = await capture.toImageData()
          rows.push({
            name,
            nativeDifference: compare(native, exported),
            replayDifference: compare(replay, exported),
            nativeReplayDifference: compare(native, replay),
            unchanged: liveUnchanged && (await capture.toSvg()) === svg,
            unchangedMedia:
              video.paused &&
              video.currentTime === 0 &&
              video.currentSrc === originalSource,
            fullFrame: frozen.getAttribute('src') === frame,
            publicGeometry: [
              xml.documentElement.getAttribute('viewBox'),
              frozen.style.height,
              frozen.style.objectPosition,
            ],
          })
        } finally {
          capture.dispose()
        }
      },
      Promise.resolve(),
    )
    return rows
  } finally {
    renderer.dispose()
    video.removeAttribute('src')
    video.load()
    root.remove()
  }
}
