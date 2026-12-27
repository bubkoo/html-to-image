export async function checkAddedImage({ createRenderer }, withHandler) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 16
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'lime'
  ctx.fillRect(0, 0, 16, 16)
  const url = URL.createObjectURL(
    await new Promise((resolve) => canvas.toBlob(resolve)),
  )
  const source = document.createElement('div')
  source.style.cssText = 'width:16px;height:16px'
  const requests = []
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    onClone({ root }) {
      const added = root.ownerDocument.createElement('img')
      added.style.cssText = 'display:block;width:16px;height:16px'
      added.srcset = url + (withHandler ? ' 1x' : '')
      root.append(added)
    },
    resources: {
      resolve({ kind, url: address }) {
        requests.push([kind, address])
      },
    },
    onImageErrorHandler: withHandler
      ? () => {
          throw new Error('Unexpected image error')
        }
      : undefined,
  })
  let capture
  try {
    document.body.append(source)
    capture = await renderer.capture(source)
    if (source.childNodes.length) throw new Error('Source was modified')
    source.remove()
    URL.revokeObjectURL(url)
    const png = await capture.toPng()
    const image = new Image()
    image.src = png
    await image.decode()
    if (image.naturalWidth !== 16 || image.naturalHeight !== 16)
      throw new Error('Unexpected PNG size')
    ctx.clearRect(0, 0, 16, 16)
    ctx.drawImage(image, 0, 0)
    const { data } = ctx.getImageData(0, 0, 16, 16)
    if (data.some((channel, i) => channel !== (i % 2 ? 255 : 0)))
      throw new Error('The first PNG lost the added image')
    if (
      requests.length !== 1 ||
      requests[0][0] !== 'image' ||
      requests[0][1] !== url
    )
      throw new Error('Unexpected image requests')
    const svg = decodeURIComponent(await capture.toSvg())
    if (svg.includes(url)) throw new Error('Object URL was not embedded')
    return true
  } finally {
    URL.revokeObjectURL(url)
    source.remove()
    capture?.dispose()
    renderer.dispose()
  }
}
