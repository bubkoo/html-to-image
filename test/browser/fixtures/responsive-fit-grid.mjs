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

export async function createContainedCandidate() {
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:0;top:0'
  const image = document.createElement('img')
  image.id = 'responsive-fit-grid-' + crypto.randomUUID()
  image.style.cssText =
    'display:block;width:52px;height:47px;background:white;' +
    'object-fit:contain;object-position:23% 61%'
  const selected = bitmap(97, 49, 'blue')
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
