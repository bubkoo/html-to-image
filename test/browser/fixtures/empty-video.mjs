let sequence = 0

function silentWave() {
  const sampleRate = 8_000
  const dataSize = sampleRate / 2
  const bytes = new Uint8Array(44 + dataSize)
  const header = new DataView(bytes.buffer)
  const text = new TextEncoder()
  bytes.set(text.encode('RIFF'), 0)
  bytes.set(text.encode('WAVEfmt '), 8)
  bytes.set(text.encode('data'), 36)
  header.setUint32(4, bytes.length - 8, true)
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true)
  header.setUint16(22, 1, true)
  header.setUint32(24, sampleRate, true)
  header.setUint32(28, sampleRate * 2, true)
  header.setUint16(32, 2, true)
  header.setUint16(34, 16, true)
  header.setUint32(40, dataSize, true)
  return new Blob([bytes], { type: 'audio/wav' })
}

async function readScreenshot(base64) {
  const image = new Image()
  image.src = 'data:image/png;base64,' + base64
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

export async function createEmptyVideoFixture(mode) {
  if (!['empty', 'selected', 'play-pause', 'audio-only'].includes(mode))
    throw new Error('Unknown empty video fixture mode')
  const audioOnly = mode === 'audio-only'
  const video = document.createElement('video')
  video.id = `empty-video-${++sequence}`
  video.style.cssText =
    'display:block;box-sizing:content-box;width:60px;height:40px;border:2px solid yellow;background:blue'
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  document.body.append(video)
  let mediaURL
  const dispose = () => {
    video.pause()
    video.removeAttribute('src')
    video.load()
    video.remove()
    if (mediaURL) URL.revokeObjectURL(mediaURL)
  }
  try {
    if (audioOnly) {
      const loaded = new Promise((resolve, reject) => {
        video.addEventListener('loadeddata', resolve, { once: true })
        video.addEventListener(
          'error',
          () => reject(new Error('Audio-only media failed to decode')),
          { once: true },
        )
      })
      mediaURL = URL.createObjectURL(silentWave())
      video.src = mediaURL
      video.load()
      await loaded
    } else if (mode !== 'empty') {
      const selected = new Promise((resolve) => {
        video.addEventListener('loadstart', resolve, { once: true })
      })
      video.src = `/test/browser/fixtures/video-pending.mp4?case=${sequence}`
      video.load()
      await selected
      if (!video.currentSrc)
        throw new Error('Pending video did not select its HTTP source')
    }
    if (mode === 'play-pause') {
      void video.play().catch(() => {})
      video.pause()
    }
    const hasExpectedMediaState = () =>
      audioOnly
        ? video.readyState >= video.HAVE_CURRENT_DATA
        : video.readyState === video.HAVE_NOTHING
    if (
      !hasExpectedMediaState() ||
      video.videoWidth ||
      video.videoHeight ||
      video.poster ||
      video.error
    )
      throw new Error('Empty video native setup control failed')
    return {
      video,
      dispose,
      async run(toImageData, readNative) {
        const markup = video.outerHTML
        const selectedSource = video.currentSrc
        const currentTime = video.currentTime
        const paused = video.paused
        const box = video.getBoundingClientRect()
        const nativeBefore = readNative && (await readNative(video.id))
        const image = await toImageData(video, {
          pixelRatio: 1,
          skipFonts: true,
        })
        if (image.width !== box.width || image.height !== box.height)
          throw new Error('Empty video lost its native border box')
        const points = [
          [0, 0, [255, 255, 0, 255]],
          [1, 20, [255, 255, 0, 255]],
          [30, 20, [0, 0, 255, 255]],
          [63, 20, [255, 255, 0, 255]],
          [30, 43, [255, 255, 0, 255]],
        ]
        points.forEach(([x, y, expected]) => {
          const offset = 4 * (y * image.width + x)
          const actual = Array.from(image.data.slice(offset, offset + 4))
          if (JSON.stringify(actual) !== JSON.stringify(expected))
            throw new Error(`Empty video ${mode} pixel at ${x},${y}: ${actual}`)
        })
        if (nativeBefore) {
          const native = await readScreenshot(nativeBefore)
          if (
            native.width !== image.width ||
            native.height !== image.height ||
            native.data.some((channel, index) => channel !== image.data[index])
          )
            throw new Error(
              `Empty video ${mode} differs from the visible source`,
            )
          const after = await readScreenshot(await readNative(video.id))
          if (
            native.width !== after.width ||
            native.height !== after.height ||
            native.data.some((channel, index) => channel !== after.data[index])
          )
            throw new Error('Empty video capture changed the source pixels')
        }
        if (
          markup !== video.outerHTML ||
          selectedSource !== video.currentSrc ||
          currentTime !== video.currentTime ||
          paused !== video.paused ||
          !hasExpectedMediaState() ||
          video.videoWidth ||
          video.videoHeight
        )
          throw new Error('Empty video capture changed its source')
        return {
          mode,
          width: image.width,
          height: image.height,
          sourceUnchanged: true,
          readyState: video.readyState,
          selectedSource: Boolean(video.currentSrc),
        }
      },
    }
  } catch (error) {
    dispose()
    throw error
  }
}

// An empty poster attribute can reflect the document URL even though the
// browser does not use it as an image. Keep the fixture's pixel checks.
export async function checkEmptyPoster({ toImageData }, mode) {
  const fixture = await createEmptyVideoFixture(mode)
  const requests = []
  try {
    fixture.video.setAttribute('poster', '')
    const result = await fixture.run((node, options) =>
      toImageData(node, {
        ...options,
        resources: {
          resolve({ url }) {
            requests.push(url)
            throw new Error('Unexpected poster request')
          },
        },
      }),
    )
    return { requests, selected: result.selectedSource }
  } finally {
    fixture.dispose()
  }
}
