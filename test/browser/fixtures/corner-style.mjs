async function raster(png) {
  const image = new Image()
  image.src = 'data:image/png;base64,' + png
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

function createImage() {
  const canvas = document.createElement('canvas')
  canvas.width = 48
  canvas.height = 48
  const context = canvas.getContext('2d')
  context.fillStyle = 'red'
  context.fillRect(0, 0, 48, 48)
  const image = new Image()
  image.src = canvas.toDataURL()
  return image
}

function setLogicalCorner(style) {
  style.setProperty('--corner-radius', '18px')
  style.setProperty('border-bottom-right-radius', '4px')
  style.setProperty(
    'border-start-start-radius',
    'var(--corner-radius)',
    'important',
  )
  if (CSS.supports('corner-shape', 'notch')) {
    style.setProperty('--corner-shape', 'notch')
    style.setProperty(
      'corner-start-start-shape',
      'var(--corner-shape)',
      'important',
    )
  }
  style.setProperty(
    'mask-image',
    'linear-gradient(black 60%, transparent 60% 80%, black 80%)',
  )
  const maskBorder =
    'linear-gradient(black 60%, transparent 60% 80%, black 80%) 0 fill / 0 / 0 stretch'
  if (CSS.supports('-webkit-mask-box-image', maskBorder))
    style.setProperty('-webkit-mask-box-image', maskBorder)
}

function samples(frame, width, height) {
  const points = [0, 3, 6]
  const covers = (x, y) => frame.data[4 * (y * frame.width + x) + 1] < 128
  return [
    covers(Math.floor(width / 2), Math.floor(height / 2)),
    covers(Math.floor(width / 2), Math.floor(height * 0.7)),
    ...points.flatMap((x) =>
      points.flatMap((y) => [
        covers(x, y),
        covers(width - 1 - x, y),
        covers(x, height - 1 - y),
        covers(width - 1 - x, height - 1 - y),
      ]),
    ),
  ]
}

export async function checkCornerStyle(api, mode, media, readNative) {
  const realVideo = mode === 'video'
  const host = document.createElement('div')
  host.id = 'corner-style-' + mode
  const [width, height] = realVideo ? [198, 132] : [48, 48]
  host.style.cssText =
    'background:white;width:' + width + 'px;height:' + height + 'px'
  const node = realVideo ? document.createElement('video') : createImage()
  node.style.cssText = realVideo
    ? 'display:block;width:198px;height:132px;object-fit:cover;object-position:83% 19%;border-radius:13px;filter:brightness(0)'
    : 'display:block;width:48px;height:48px;border-radius:11px 13px 17px 19px;corner-shape:bevel scoop notch round;writing-mode:vertical-rl;direction:rtl'
  host.append(node)
  document.body.append(host)
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  try {
    if (realVideo) {
      node.preload = 'auto'
      node.muted = true
      const ready = new Promise((resolve, reject) => {
        node.addEventListener('loadeddata', resolve, { once: true })
        node.addEventListener(
          'error',
          () => reject(new Error('The rounded video has no decoded frame')),
          { once: true },
        )
      })
      node.innerHTML =
        '<source src="' +
        media +
        '.webm" type="video/webm">' +
        '<source src="' +
        media +
        '.mp4" type="video/mp4">'
      node.load()
      await ready
      if (!node.paused || !node.videoWidth || !node.videoHeight)
        throw new Error('Expected a paused video with a frame')
    } else {
      await node.decode()
    }
    const before = node.outerHTML
    const options =
      mode === 'logical'
        ? {
            onClone: ({ root }) =>
              setLogicalCorner(root.firstElementChild.style),
          }
        : {}
    const capture = await renderer.capture(host, options)
    try {
      const image = await capture.toImageData()
      const svg = await capture.toSvg()
      const tree = new DOMParser().parseFromString(
        decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
        'image/svg+xml',
      )
      const priority = tree
        .querySelector('img')
        .style.getPropertyPriority('border-start-start-radius')
      const sourceUnchanged = node.outerHTML === before
      if (mode === 'logical') setLogicalCorner(node.style)
      const reference = await raster(await readNative(host.id))
      const native = samples(reference, width, height)
      const exported = samples(image, width, height)
      return {
        sourceUnchanged,
        dimensions: [image.width, image.height],
        nativeDimensions: [reference.width, reference.height],
        nativeCenterCovered: native[0],
        nativeCornerClipped: !native[2],
        centerBandMasked: !native[1],
        differentSamples: native.filter(
          (value, index) => value !== exported[index],
        ).length,
        priority,
      }
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    if (realVideo) {
      node.pause()
      node.replaceChildren()
      node.load()
    }
    host.remove()
  }
}
