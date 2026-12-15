const dimensions = [240, 170]
const variants = [
  { name: 'horizontal-cover', fit: 'cover', height: 131.5, top: 13 },
  { name: 'vertical-cover', fit: 'cover', height: 93.5, top: 13.5 },
  { name: 'contain', fit: 'contain', height: 131.5, top: 13 },
  { name: 'none-large', fit: 'none', height: 131.5, top: 13 },
  { name: 'scale-down-large', fit: 'scale-down', height: 131.5, top: 13 },
  {
    name: 'contain-outside-alignment',
    fit: 'contain',
    height: 131.5,
    top: 13,
    position: '-22% 124%',
  },
  { name: 'fill', fit: 'fill', height: 131.5, top: 13 },
  { name: 'transparent', fit: 'cover', height: 131.5, top: 13 },
  { name: 'quarter-pixel-origin', fit: 'cover', height: 131.5, top: 13.25 },
  { name: 'rounded', fit: 'cover', height: 131.5, top: 13, radius: 13 },
  {
    name: 'fractional-root-origin',
    fit: 'cover',
    height: 131.5,
    top: 13.375,
    left: 17.125,
    origin: [32.375, 24.125],
  },
  {
    name: 'fractional-root-contain',
    fit: 'contain',
    height: 131.5,
    top: 13.125,
    left: 17.375,
    origin: [32.125, 24.375],
  },
  {
    name: 'fractional-absolute-origin',
    fit: 'cover',
    height: 131.5,
    top: 13.25,
    left: 17.75,
    origin: [32.125, 24.375],
  },
  {
    name: 'ordinary-image',
    fit: 'cover',
    height: 131.5,
    top: 13.375,
    left: 17.125,
    origin: [32.375, 24.125],
  },
  {
    name: 'custom-position',
    fit: 'cover',
    height: 131.5,
    top: 13.375,
    left: 17.125,
    origin: [32.375, 24.125],
  },
]

const nativeDpr1Variants = [
  { name: 'right-crop', position: '100% 100%' },
  { name: 'left-crop', position: '0% 0%' },
  { name: 'center-crop', position: '50% 50%' },
  { name: 'integer-origin-crop', position: '12.5% 62.5%' },
  { name: 'fractional-origin-crop', position: '12.25% 62.5%' },
  { name: 'outside-origin-crop', position: '-12.5% 62.5%' },
]

const macDpr1FitVariants = [
  { name: 'fill', fit: 'fill' },
  { name: 'contain', fit: 'contain' },
  { name: 'horizontal-cover', fit: 'cover' },
  { name: 'scale-down', fit: 'scale-down' },
  { name: 'contain-outside-alignment', fit: 'contain', position: '-22% 124%' },
  { name: 'rounded', fit: 'cover', radius: 13 },
]

const streamVariants = [
  { name: 'stream-active', fit: 'cover', height: 131.5, top: 13 },
  { name: 'stream-paused', fit: 'contain', height: 131.5, top: 13 },
  { name: 'stream-none', fit: 'none', height: 131.5, top: 13 },
  { name: 'stream-scale-down', fit: 'scale-down', height: 131.5, top: 13 },
  {
    name: 'stream-fractional-root',
    fit: 'contain',
    height: 131.5,
    top: 13.125,
    left: 17.375,
    origin: [32.125, 24.375],
  },
  { name: 'stream-advance', fit: 'fill', height: 131.5, top: 13 },
]

function createRasterStream(video) {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 54
  canvas.style.cssText = 'position:fixed;left:300px;top:0'
  document.body.append(canvas)
  const context = canvas.getContext('2d')
  const stream = canvas.captureStream(24)
  const [track] = stream.getVideoTracks()
  if (!track) {
    canvas.remove()
    throw Error('Canvas capture did not create a video track')
  }
  let advanced = false
  const paint = () => {
    track.requestFrame?.()
    context.fillStyle = advanced ? '#f60' : '#02f'
    context.fillRect(0, 0, 96, 54)
    context.fillStyle = '#2d1'
    context.fillRect(3, 4, 44, 22)
    context.fillStyle = '#ed1'
    context.fillRect(48, 23, 43, 31)
    context.fillStyle = '#0bb'
    context.fillRect(26, 18, 8, 33)
  }
  video.srcObject = stream
  paint()
  const timer = setInterval(paint, 30)
  const pixel = document.createElement('canvas')
  pixel.width = pixel.height = 1
  const reader = pixel.getContext('2d', { willReadFrequently: true })
  return {
    stream,
    advance() {
      advanced = true
      paint()
    },
    async waitForFrame() {
      const expected = advanced ? '255,102,0,255' : '0,34,255,255'
      const deadline = performance.now() + 4000
      do {
        if (
          video.videoWidth === 96 &&
          video.videoHeight === 54 &&
          video.readyState >= video.HAVE_CURRENT_DATA &&
          video.played.length
        ) {
          reader.drawImage(video, 1, 1, 1, 1, 0, 0, 1, 1)
          if (String(reader.getImageData(0, 0, 1, 1).data) === expected) {
            if (!video.paused && video.requestVideoFrameCallback) {
              // Decode can be ready before the live layer presents a frame.
              return new Promise((resolve, reject) => {
                const callback = video.requestVideoFrameCallback(() => {
                  clearTimeout(timeout)
                  resolve()
                })
                const timeout = setTimeout(() => {
                  video.cancelVideoFrameCallback(callback)
                  reject(Error('The live video did not present a frame'))
                }, 4000)
              })
            }
            return
          }
        }
        // eslint-disable-next-line no-await-in-loop
        await new Promise((resolve) => setTimeout(resolve, 30))
      } while (performance.now() < deadline)
      throw Error('The live video did not present the expected source frame')
    },
    dispose() {
      clearInterval(timer)
      video.pause()
      video.srcObject = null
      track.stop()
      canvas.remove()
    },
  }
}

async function readImage(source, readback, width, height, crop) {
  const image = new Image()
  image.decoding = 'sync'
  image.src = source
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = width ?? image.naturalWidth
  canvas.height = height ?? image.naturalHeight
  const context = canvas.getContext('2d', { willReadFrequently: readback })
  if (crop) context.drawImage(image, -crop.x, -crop.y)
  else context.drawImage(image, 0, 0, canvas.width, canvas.height)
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

async function readStableNativeVideo(readSample, waitForFrame) {
  let previous = await readSample()
  for (let attempt = 0; attempt < 3; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    await waitForFrame()
    // eslint-disable-next-line no-await-in-loop
    const next = await readSample()
    if (compare(previous, next) === 0) return next
    previous = next
  }
  throw new Error('The native video raster did not stabilize across frames')
}

function layoutSample(stage, root, node, spec) {
  const {
    name,
    fit,
    height,
    top,
    radius,
    width = 197.5,
    left = 17,
    origin = [32, 24],
    position = '83% 19%',
  } = spec
  stage.style.left = origin[0] + 'px'
  stage.style.top = origin[1] + 'px'
  root.style.backgroundColor = name === 'transparent' ? 'transparent' : 'white'
  node.style.cssText =
    `display:block;position:absolute;left:${left}px;top:${top}px;` +
    `width:${width}px;height:${height}px;object-fit:${fit};object-position:${position};` +
    `border-radius:${radius ?? 0}px;background:rgb(255,0,255)`
}

export async function checkVideoRasterGrid(
  api,
  videoURL,
  readNative,
  pixelRatio = 2,
  macWebKit = false,
) {
  const stage = document.createElement('div')
  stage.style.position = 'absolute'
  const root = document.createElement('div')
  root.id = 'video-raster-grid'
  root.style.cssText =
    'position:relative;width:240px;height:170px;overflow:hidden;background:white'
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  root.append(video)
  stage.append(root)
  document.body.append(stage)
  const renderer = api.createRenderer()
  let input
  try {
    if (videoURL) {
      await new Promise((resolve, reject) => {
        video.addEventListener('loadeddata', resolve, { once: true })
        video.addEventListener('error', reject, { once: true })
        const extension = video.canPlayType('video/webm; codecs="vp8"')
          ? 'webm'
          : 'mp4'
        video.src = `${videoURL}.${extension}`
        video.load()
      })
    } else {
      // Establish the first box before the live video layer starts painting.
      layoutSample(stage, root, video, streamVariants[0])
      input = createRasterStream(video)
      await video.play()
      await input.waitForFrame()
    }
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
    const staticVariants =
      pixelRatio === 1
        ? [
            ...nativeDpr1Variants,
            ...(macWebKit ? macDpr1FitVariants : []),
          ].map((spec) => ({
            width: 120,
            height: 76,
            top: 13,
            fit: 'none',
            ...spec,
          }))
        : variants
    await (input ? streamVariants : staticVariants).reduce(
      async (previous, spec) => {
        await previous
        const { name } = spec
        const node = name === 'ordinary-image' ? image : video
        if (!input) root.replaceChildren(node)
        if (name !== 'stream-active') layoutSample(stage, root, node, spec)
        if (name === 'stream-advance') await video.play()
        else if (input && name !== 'stream-active') video.pause()
        if (input || pixelRatio === 1) {
          // The video layer can paint the old box while the renderer
          // updates. Wait for the updated layout to reach the native layer.
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          )
        }
        const original = root.outerHTML
        const paused = video.paused
        const time = video.currentTime
        const sourcePosition = getComputedStyle(node)
        const sourceInsets = [sourcePosition.left, sourcePosition.top]
        const outputWidth = dimensions[0] * pixelRatio
        const outputHeight = dimensions[1] * pixelRatio
        const bounds = root.getBoundingClientRect()
        const crop = {
          x: Math.round(bounds.left * pixelRatio),
          y: Math.round(bounds.top * pixelRatio),
        }
        const readSample = async () =>
          readImage(
            'data:image/png;base64,' + (await readNative()),
            true,
            outputWidth,
            outputHeight,
            crop,
          )
        // The native raster can change after the decoded pixels are ready.
        // Establish the reference before capturing with the library.
        const native =
          name === 'stream-active'
            ? await readStableNativeVideo(readSample, input.waitForFrame)
            : await readSample()
        const options = { pixelRatio, skipFonts: true }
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
          const replay = await readImage(svg, false, outputWidth, outputHeight)
          const liveUnchanged = root.outerHTML === original
          const advanced = name === 'stream-advance'
          if (advanced) {
            input.advance()
            await input.waitForFrame()
          }
          if (!input) root.replaceChildren()
          const exported = await capture.toImageData()
          rows.push({
            name,
            nativeDifference: compare(native, exported),
            replayDifference: compare(replay, exported),
            nativeReplayDifference: compare(native, replay),
            unchanged: liveUnchanged && (await capture.toSvg()) === svg,
            unchangedMedia: input
              ? video.paused === paused &&
                (!paused || video.currentTime === time) &&
                video.srcObject === input.stream &&
                input.stream.active &&
                video.currentSrc === ''
              : video.paused &&
                video.currentTime === 0 &&
                video.currentSrc === originalSource,
            advanced,
            fullFrame: frozen.getAttribute('src') === frame,
            insetsPreserved:
              frozen.style.left === sourceInsets[0] &&
              frozen.style.top === sourceInsets[1],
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
    if (input) input.dispose()
    else {
      video.removeAttribute('src')
      video.load()
    }
    stage.remove()
  }
}
