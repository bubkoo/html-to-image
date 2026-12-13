let sequence = 0

async function pixelsFromPNG(base64) {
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

function hasDecodedFrame(video) {
  return (
    video.readyState >= video.HAVE_CURRENT_DATA &&
    video.videoWidth === 80 &&
    video.videoHeight === 40
  )
}

async function waitFor(video, condition, timeout) {
  const deadline = performance.now() + timeout
  while (!condition() && !video.error && performance.now() < deadline) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  return condition()
}

export async function checkLiveVideo(toImageData, group, screenshot) {
  const canvas = document.createElement('canvas')
  canvas.width = 80
  canvas.height = 40
  // A connected generator can submit frames during document painting.
  // Keep it outside the captured video rectangle.
  canvas.style.cssText = 'position:fixed;left:160px;top:0'
  const linuxWebKit =
    navigator.platform.startsWith('Linux') &&
    navigator.vendor === 'Apple Computer, Inc.'
  // GStreamer can consume WebKit's WebGL display buffer directly.
  const gl =
    linuxWebKit && group === 'playback'
      ? canvas.getContext('webgl', {
          alpha: false,
          preserveDrawingBuffer: true,
        })
      : null
  const context = gl ? null : canvas.getContext('2d')
  if (gl) gl.enable(gl.SCISSOR_TEST)
  const video = document.createElement('video')
  video.id = 'capture-live-video-' + ++sequence
  video.playsInline = true
  video.muted = true
  video.style.cssText =
    'display:block;width:120px;height:100px;object-fit:contain;background:blue;border:2px solid red'
  let ticker
  let stream

  const releaseStream = () => {
    clearInterval(ticker)
    video.pause()
    video.srcObject = null
    stream?.getTracks().forEach((track) => track.stop())
  }
  const startStream = () => {
    stream = canvas.captureStream(24)
    const track = stream.getVideoTracks()[0]
    if (!track) throw Error('Canvas capture did not create a video track')
    const paint = () => {
      track.requestFrame?.()
      if (gl) {
        gl.scissor(0, 0, 40, 40)
        gl.clearColor(0, 1, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.scissor(40, 0, 40, 40)
        gl.clearColor(0, 1, 1, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.flush()
      } else {
        context.fillStyle = 'lime'
        context.fillRect(0, 0, 40, 40)
        context.fillStyle = 'cyan'
        context.fillRect(40, 0, 40, 40)
      }
    }
    video.srcObject = stream
    paint()
    ticker = setInterval(paint, 40)
  }
  const checkVisibleFrame = async (mode) => {
    const preroll = mode === 'paused-before-play'
    if (
      video.currentSrc ||
      video.srcObject !== stream ||
      stream.getVideoTracks()[0]?.readyState !== 'live'
    ) {
      throw Error('MediaStream did not expose a decoded frame')
    }
    if (!preroll && !hasDecodedFrame(video)) {
      throw Error('Playback lost the decoded MediaStream frame before capture')
    }
    if (
      video.paused !== (preroll || mode === 'paused-after-play') ||
      (mode === 'paused-after-play' && !video.played.length)
    ) {
      throw Error('Live video playback state did not qualify')
    }
    const decoded = hasDecodedFrame(video)
    const source = video.outerHTML
    const playing = !video.paused
    const native = await pixelsFromPNG(await screenshot(video.id))
    const at = (pixels, x, y) => {
      const i = (y * pixels.width + x) * 4
      return String(pixels.data.subarray(i, i + 4))
    }
    const left = preroll ? '255,255,0,255' : '0,255,0,255'
    const right = preroll ? left : '0,255,255,255'
    if (at(native, 30, 50) !== left || at(native, 90, 50) !== right)
      throw Error('Native video pixels did not qualify for ' + mode)
    const exported = await toImageData(video, {
      pixelRatio: 1,
      skipFonts: true,
      timeout: 5000,
    })
    let differentChannels = 0
    let differentChannelsOutsideInterpolation = 0
    let maxDifference = 0
    for (let i = 0; i < native.data.length; i++) {
      const difference = Math.abs(native.data[i] - exported.data[i])
      if (difference) {
        differentChannels++
        // The CSS contain area is x=2..121, y=22..81. Video and image
        // surface resampling may differ in the blue channel at the
        // split between the two otherwise solid colors.
        const pixel = Math.floor(i / 4)
        const x = pixel % native.width
        const y = Math.floor(pixel / native.width)
        if (
          preroll ||
          i % 4 !== 2 ||
          (x !== 61 && x !== 62) ||
          y < 22 ||
          y >= 82
        )
          differentChannelsOutsideInterpolation++
      }
      maxDifference = Math.max(maxDifference, difference)
    }
    return {
      mode,
      decoded,
      nativeSize: [native.width, native.height],
      exportSize: [exported.width, exported.height],
      sourceUnchanged:
        source === video.outerHTML &&
        video.srcObject === stream &&
        playing === !video.paused &&
        stream.getVideoTracks()[0]?.readyState === 'live',
      differentChannels,
      differentChannelsOutsideInterpolation,
      maxDifference,
    }
  }

  try {
    const poster = document.createElement('canvas')
    poster.width = poster.height = 20
    const painter = poster.getContext('2d')
    painter.fillStyle = 'yellow'
    painter.fillRect(0, 0, 20, 20)
    const posterImage = new Image()
    posterImage.src = poster.toDataURL()
    await posterImage.decode()
    document.body.append(video, canvas)

    if (group === 'preroll') {
      video.poster = posterImage.src
      startStream()
      // GTK can display the native poster before decoding a frame. Elsewhere
      // keep the decoded-but-paused control. This player has never been played.
      await waitFor(
        video,
        () => hasDecodedFrame(video) || !video.paused,
        linuxWebKit ? 400 : 2000,
      )
      if (!video.paused || video.played.length) {
        return {
          nativeUnavailable:
            'The native MediaStream player started before poster capture',
        }
      }
      if (!linuxWebKit && !hasDecodedFrame(video)) {
        throw Error('Native preroll did not expose a decoded MediaStream frame')
      }
      return { frames: [await checkVisibleFrame('paused-before-play')] }
    }

    const attempts = []
    for (let attempt = 0; attempt < 10; attempt += 1) {
      startStream()
      let playError
      void video.play().catch((error) => {
        playError = String(error)
      })
      // Qualify the native test input before exporting anything. A GStreamer
      // startup can leave a live track at HAVE_NOTHING while time advances.
      // eslint-disable-next-line no-await-in-loop
      const ready = await waitFor(
        video,
        () => hasDecodedFrame(video) && !video.paused,
        700,
      )
      if (ready) break
      attempts.push({
        readyState: video.readyState,
        dimensions: [video.videoWidth, video.videoHeight],
        paused: video.paused,
        track: stream.getVideoTracks()[0].readyState,
        error: playError || video.error?.message,
      })
      releaseStream()
    }
    if (attempts.length === 10) {
      return {
        nativeUnavailable:
          'Canvas MediaStream did not deliver a native frame before capture: ' +
          JSON.stringify(attempts),
      }
    }

    const frames = [await checkVisibleFrame('active')]
    video.poster = posterImage.src
    frames.push(await checkVisibleFrame('active-poster'))
    if (!(await waitFor(video, () => video.played.length > 0, 2000))) {
      throw Error('The native stream did not record any playback')
    }
    video.pause()
    frames.push(await checkVisibleFrame('paused-after-play'))
    return { frames }
  } finally {
    releaseStream()
    video.remove()
    canvas.remove()
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
