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

function event(video, name) {
  return new Promise((resolve) =>
    video.addEventListener(name, resolve, { once: true }),
  )
}

export async function checkLiveVideo(toImageData, mode, screenshot) {
  const canvas = document.createElement('canvas')
  canvas.width = 80
  canvas.height = 40
  const context = canvas.getContext('2d')
  const paint = () => {
    context.fillStyle = 'lime'
    context.fillRect(0, 0, 40, 40)
    context.fillStyle = 'cyan'
    context.fillRect(40, 0, 40, 40)
  }
  paint()
  const stream = canvas.captureStream(24)
  const track = stream.getVideoTracks()[0]
  const ticker = setInterval(paint, 40)
  const video = document.createElement('video')
  video.id = 'capture-live-video'
  video.playsInline = true
  video.muted = true
  video.style.cssText =
    'display:block;width:120px;height:100px;object-fit:contain;background:blue;border:2px solid red'
  const preroll = mode === 'paused-before-play'
  try {
    if (mode !== 'active') {
      const poster = document.createElement('canvas')
      poster.width = poster.height = 20
      const posterContext = poster.getContext('2d')
      posterContext.fillStyle = 'yellow'
      posterContext.fillRect(0, 0, 20, 20)
      const image = new Image()
      image.src = poster.toDataURL()
      await image.decode()
      video.poster = image.src
    }
    document.body.append(video)
    const loaded = event(video, 'loadeddata')
    video.srcObject = stream
    if (!preroll) await video.play()
    await loaded
    if (mode === 'paused-after-play') {
      await event(video, 'timeupdate')
      video.pause()
    }
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    )
    if (
      video.currentSrc ||
      video.srcObject !== stream ||
      video.videoWidth !== 80 ||
      video.videoHeight !== 40 ||
      video.readyState < video.HAVE_CURRENT_DATA ||
      track.readyState !== 'live'
    ) {
      throw Error('MediaStream did not expose a decoded frame')
    }
    if (
      video.paused !== (preroll || mode === 'paused-after-play') ||
      (mode === 'paused-after-play' && !video.played.length)
    ) {
      throw Error('Live video playback state did not qualify')
    }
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
      nativeSize: [native.width, native.height],
      exportSize: [exported.width, exported.height],
      sourceUnchanged:
        source === video.outerHTML &&
        video.srcObject === stream &&
        playing === !video.paused &&
        track.readyState === 'live',
      differentChannels,
      differentChannelsOutsideInterpolation,
      maxDifference,
    }
  } finally {
    clearInterval(ticker)
    video.pause()
    video.srcObject = null
    track.stop()
    video.remove()
  }
}
