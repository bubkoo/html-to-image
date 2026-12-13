function assert(condition, message) {
  if (!condition) throw new Error(message)
}

export async function checkVideoRootSize(api, media) {
  const video = document.createElement('video')
  const host = document.createElement('div')
  video.style.cssText =
    'display:block;width:119.5px;height:89.5px;box-sizing:border-box;' +
    'padding:3px;border:2px solid lime;background:magenta;' +
    'object-fit:contain;object-position:left 3px bottom 7px'
  video.preload = 'auto'
  video.muted = true
  video.innerHTML = `<source src="${media}.webm" type="video/webm"><source src="${media}.mp4" type="video/mp4">`
  host.append(video)
  document.body.append(host)
  const renderer = api.createRenderer({ skipFonts: true })
  const frame = document.createElement('canvas')
  const state = () => {
    assert(
      video.readyState >= video.HAVE_CURRENT_DATA,
      'The source video no longer has its current frame',
    )
    const context = frame.getContext('2d')
    // Discard the previous sample in case the browser cannot draw this frame.
    context.clearRect(0, 0, frame.width, frame.height)
    context.drawImage(video, 0, 0)
    assert(
      context.getImageData(0, 0, 1, 1).data[3] === 255,
      'The source video did not draw the decoded frame',
    )
    return JSON.stringify([
      video.outerHTML,
      video.currentSrc,
      video.currentTime,
      video.paused,
      frame.toDataURL(),
    ])
  }
  async function checkSize(target, options, expected, output, colors) {
    const capture = await renderer.capture(target, options)
    try {
      const url = await capture.toSvg()
      const svg = new DOMParser().parseFromString(
        decodeURIComponent(url.slice(url.indexOf(',') + 1)),
        'image/svg+xml',
      ).documentElement
      const viewport = [svg.getAttribute('width'), svg.getAttribute('height')]
      assert(
        viewport.join() === expected.join() &&
          svg.getAttribute('viewBox') === `0 0 ${expected.join(' ')}`,
        `Expected SVG viewport ${expected}, got ${viewport}`,
      )
      if (!output) return
      const image = await capture.toImageData()
      assert(
        [image.width, image.height].join() === output.join(),
        `Expected bitmap ${output}, got ${image.width},${image.height}`,
      )
      if (!colors) return image
      const pixel = (x, y) => {
        const index = (y * image.width + x) * 4
        return image.data.slice(index, index + 4).join()
      }
      assert(
        pixel(image.width - 2, image.height - 2) === '0,255,0,255',
        'Native edge border was clipped',
      )
      assert(pixel(20, 16) === '255,0,255,255', 'Object-fit letterbox was lost')
      assert(
        pixel(Math.floor(image.width / 2), Math.floor(image.height / 2)) !==
          '255,0,255,255',
        'Decoded frame was lost',
      )
      return image
    } finally {
      capture.dispose()
    }
  }
  try {
    const loaded = new Promise((resolve, reject) => {
      video.addEventListener('loadeddata', resolve, { once: true })
      video.addEventListener(
        'error',
        () => reject(new Error('Video is unavailable')),
        { once: true },
      )
    })
    video.load()
    await loaded
    ;[frame.width, frame.height] = [video.videoWidth, video.videoHeight]
    assert(
      frame.width === 960 &&
        frame.height === 540 &&
        video.paused &&
        video.currentTime === 0,
      'The native video fixture must have its decoded first frame',
    )
    const before = state()
    const image = await checkSize(
      video,
      { pixelRatio: 2 },
      [119.5, 89.5],
      [239, 179],
      true,
    )
    host.style.cssText = 'width:120px;height:90px'
    const reference = await renderer.toImageData(host, { pixelRatio: 2 })
    const stride = image.width * 4
    assert(
      reference.width === 240 &&
        reference.height === 180 &&
        image.data.every(
          (channel, index) =>
            channel === reference.data[index + Math.floor(index / stride) * 4],
        ),
      'The fractional video changed the frame sampling in the shared viewport',
    )
    await checkSize(
      video,
      {
        width: 70,
        height: 50,
        canvasWidth: 34.5,
        canvasHeight: 20.5,
        pixelRatio: 2,
      },
      [70, 50],
      [69, 41],
    )
    await checkSize(
      video,
      { height: 70, pixelRatio: 2 },
      [119.5, 70],
      [239, 140],
    )
    assert(
      state() === before,
      'Capture changed the authored video or decoded frame',
    )

    video.style.boxSizing = 'content-box'
    video.style.width = '119.25px'
    video.style.height = '89.75px'
    const content = state()
    await checkSize(video, { pixelRatio: 4 }, [129.25, 99.75], [517, 399], true)
    assert(state() === content, 'Capture changed the content-box video')

    video.style.transform = 'scale(1.25)'
    await checkSize(video, { pixelRatio: 4 }, [129.25, 99.75], [517, 399])
    host.style.display = 'none'
    await checkSize(video, {}, [4, 4])

    const ordinary = document.createElement('div')
    ordinary.style.cssText = 'width:119.5px;height:89.5px'
    host.style.display = ''
    host.append(ordinary)
    await checkSize(ordinary, { pixelRatio: 2 }, [120, 90], [240, 180])

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('width', '119.5')
    svg.setAttribute('height', '89.5')
    host.append(svg)
    await checkSize(svg, {}, [svg.clientWidth, svg.clientHeight])

    video.style.cssText =
      'display:block;width:20000.25px;height:1px;object-fit:fill;filter:brightness(0)'
    const wide = state()
    const preciseWidth = parseFloat(getComputedStyle(video).width)
    const scaled = await checkSize(
      video,
      { pixelRatio: 1 },
      [preciseWidth, 1],
      [16384, 1],
    )
    assert(
      scaled.data.every(
        (channel, index) => channel === (index % 4 === 3 ? 255 : 0),
      ),
      'Implicit auto-scaling changed the final video edge',
    )
    await checkSize(
      video,
      { pixelRatio: 1, skipAutoScale: true },
      [preciseWidth, 1],
      [20000, 1],
    )
    assert(
      state() === wide,
      'Auto-scaling changed the authored video or decoded frame',
    )
  } finally {
    renderer.dispose()
    host.remove()
    video.removeAttribute('src')
    video.replaceChildren()
    video.load()
  }
}
