const width = 52
const height = 47

function bitmap(width, height, color) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.fillStyle = color
  context.fillRect(0, 0, width, height)
  return canvas.toDataURL()
}

export async function createContainedCandidate(
  selected = bitmap(97, 49, 'blue'),
) {
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:0;top:0'
  const image = document.createElement('img')
  image.id = 'responsive-fit-grid-' + crypto.randomUUID()
  image.style.cssText =
    'display:block;width:52px;height:47px;background:white;' +
    'object-fit:contain;object-position:23% 61%'
  const ready = new Promise((resolve, reject) => {
    image.onload = () => {
      if (image.currentSrc === selected) resolve()
    }
    image.onerror = () => reject(new Error('Native candidate did not load'))
  })
  image.loading = 'lazy'
  image.sizes = 'auto, 52px'
  image.srcset = selected + ' 97w'
  image.src = bitmap(13, 30, 'red')
  host.append(image)
  document.body.append(host)
  try {
    await ready
    await image.decode()
    return { host, image, selected, dispose: () => host.remove() }
  } catch (error) {
    host.remove()
    throw error
  }
}

function translucentTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 97
  canvas.height = 49
  const context = canvas.getContext('2d')
  const pixels = context.createImageData(canvas.width, canvas.height)
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const offset = (y * canvas.width + x) * 4
      pixels.data[offset] = (x * 61 + y * 31) % 256
      pixels.data[offset + 1] = (x * 73 + y * 7) % 256
      pixels.data[offset + 2] = (x * 3 + y * 97) % 256
      pixels.data[offset + 3] = ((x + y) % 4) * 63 + 55
    }
  }
  context.putImageData(pixels, 0, 0)
  return canvas.toDataURL()
}

export async function checkWarmedResponsiveFitGrid(
  api,
  ratio,
  { left = 0, top = 0, preservePhase = true, onClone } = {},
) {
  const { host, image, selected, dispose } =
    await createContainedCandidate(translucentTexture())
  host.style.left = `${left}px`
  host.style.top = `${top}px`
  const original = host.outerHTML
  const renderer = api.createRenderer({
    pixelRatio: ratio,
    skipFonts: true,
    onClone,
  })
  let capture
  try {
    const canvas = document.createElement('canvas')
    canvas.width = width * ratio
    canvas.height = height * ratio
    const expected = canvas.getContext('2d', { willReadFrequently: true })
    expected.fillStyle = 'white'
    expected.fillRect(0, 0, canvas.width, canvas.height)
    // Snap the original box and contained image edges independently.
    const sourceTop = preservePhase ? image.getBoundingClientRect().top : 0
    const imageHeight = (width * 49) / 97
    const imageTop = sourceTop + (height - imageHeight) * 0.61
    const snappedTop = Math.round(imageTop * ratio)
    const snappedBottom = Math.round((imageTop + imageHeight) * ratio)
    expected.drawImage(
      image,
      0,
      snappedTop - Math.round(sourceTop * ratio),
      canvas.width,
      snappedBottom - snappedTop,
    )
    const native = expected.getImageData(0, 0, canvas.width, canvas.height)

    capture = await renderer.capture(image)
    const frozen = await capture.toSvg()
    const publicImage = new Image()
    publicImage.src = frozen
    await publicImage.decode()
    const publicCanvas = document.createElement('canvas')
    publicCanvas.width = canvas.width
    publicCanvas.height = canvas.height
    const context = publicCanvas.getContext('2d')
    context.drawImage(publicImage, 0, 0, canvas.width, canvas.height)
    context.getImageData(0, 0, canvas.width, canvas.height)

    const actual = await capture.toImageData()
    if (actual.width !== native.width || actual.height !== native.height)
      throw new Error('Unexpected responsive image raster dimensions')
    return {
      differentChannels: actual.data.reduce(
        (sum, value, index) => sum + Number(value !== native.data[index]),
        0,
      ),
      sourceUnchanged:
        original === host.outerHTML && image.currentSrc === selected,
      frozenUnchanged: (await capture.toSvg()) === frozen,
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    dispose()
  }
}

export async function checkResponsiveFitGrid(api, ratio, readNative) {
  const { image, selected, dispose } = await createContainedCandidate()
  const original = image.outerHTML
  const renderer = api.createRenderer({ pixelRatio: ratio, skipFonts: true })
  const drawImage = CanvasRenderingContext2D.prototype.drawImage
  let capture
  let sourceIsPublic
  try {
    const reference = new Image()
    reference.src = 'data:image/png;base64,' + (await readNative(image.id))
    await reference.decode()
    const canvas = document.createElement('canvas')
    canvas.width = reference.naturalWidth
    canvas.height = reference.naturalHeight
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(reference, 0, 0)
    const native = context.getImageData(0, 0, canvas.width, canvas.height)
    capture = await renderer.capture(image)
    const frozen = await capture.toSvg()
    const originalSVG = decodeURIComponent(
      frozen.slice(frozen.indexOf(',') + 1),
    )
    const node = new DOMParser()
      .parseFromString(originalSVG, 'image/svg+xml')
      .querySelector('img')
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      const input = args[0]
      if (
        input instanceof HTMLImageElement &&
        input.src.startsWith('data:image/svg+xml') &&
        !decodeURIComponent(input.src).includes('data-hti-grid-probe')
      )
        sourceIsPublic = input.src === frozen
      return Reflect.apply(drawImage, this, args)
    }
    const actual = await capture.toImageData()
    if (
      actual.width !== width * ratio ||
      actual.height !== height * ratio ||
      actual.width !== native.width ||
      actual.height !== native.height
    )
      throw new Error('Unexpected responsive image raster dimensions')
    return {
      differentChannels: actual.data.reduce(
        (sum, value, index) => sum + Number(value !== native.data[index]),
        0,
      ),
      selected: node?.getAttribute('src') === selected,
      sourceIsPublic,
      sourceUnchanged:
        original === image.outerHTML && image.currentSrc === selected,
      frozenUnchanged: (await capture.toSvg()) === frozen,
    }
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = drawImage
    capture?.dispose()
    renderer.dispose()
    dispose()
  }
}
