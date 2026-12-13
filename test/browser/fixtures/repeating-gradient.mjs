const gradient =
  'repeating-linear-gradient(45deg, rgb(0, 0, 0) 0px, rgb(0, 0, 0) 7.55px, rgb(255, 255, 255) 15.1px, rgb(255, 255, 255) 22.65px)'
const linearGradient =
  'linear-gradient(rgb(0, 59, 112), rgb(221, 188, 80) 60%, rgb(245, 240, 192))'
const stripes =
  'repeating-linear-gradient(to bottom, rgb(255, 0, 0) 0px, rgb(255, 0, 0) 10px, rgb(0, 0, 255) 10px, rgb(0, 0, 255) 20px)'

async function readPNG(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

export async function checkRepeatingGradient(api, kind, screenshot) {
  const root = document.createElement('div')
  root.id = 'capture-repeating-gradient'
  root.style.cssText =
    'position:relative; width:240px; height:120px; margin:0; direction:ltr'
  const layer = document.createElement('div')
  layer.className = 'repeating-gradient-layer'
  const linear = kind.startsWith('linear-')
  const nested = kind !== 'issue' && kind !== 'linear-root'
  if (nested) {
    layer.style.cssText =
      'position:absolute; inset:16px 20px; width:200px; height:88px'
    root.appendChild(layer)
  }
  const selector = nested
    ? '#' + root.id + ' .' + layer.className
    : '#' + root.id
  const stylesheet = document.createElement('style')
  const background = linear
    ? linearGradient
    : kind === 'stripes'
      ? stripes
      : gradient
  stylesheet.textContent = selector + '{background:' + background + '}'
  document.head.appendChild(stylesheet)
  document.body.appendChild(root)
  const source = root.outerHTML
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  let capture
  try {
    const native = await readPNG(
      'data:image/png;base64,' + (await screenshot(root.id)),
    )
    capture = await renderer.capture(root)
    const svg = await capture.toSvg()
    const png = await readPNG(await capture.toPng())
    let differentChannels = 0
    for (let i = 0; i < png.data.length; i += 4) {
      const alpha = png.data[i + 3]
      for (let c = 0; c < 3; c++) {
        const white = Math.round(
          (png.data[i + c] * alpha + 255 * (255 - alpha)) / 255,
        )
        if (white !== native.data[i + c]) differentChannels++
      }
    }
    const canvas = await capture.toCanvas()
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    return {
      dimensions: [png.width, png.height],
      nativeDimensions: [native.width, native.height],
      differentChannels,
      alphaAtCorner: png.data[3],
      alphaAtCenter:
        png.data[
          (Math.floor(png.height / 2) * png.width + Math.floor(png.width / 2)) *
            4 +
            3
        ],
      returnedCanvasCanClear: ctx.getImageData(120, 60, 1, 1).data[3] === 0,
      sourceUnchanged: root.outerHTML === source,
      svgUnchanged: (await capture.toSvg()) === svg,
      svgHasGradient: decodeURIComponent(svg).includes(
        linear ? ': linear-gradient(' : ': repeating-linear-gradient(',
      ),
      sharedRasterUntouched:
        (await capture.toImageData()).data[
          (Math.floor(png.height / 2) * png.width + Math.floor(png.width / 2)) *
            4 +
            3
        ] === 255,
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
    stylesheet.remove()
  }
}
