export async function checkPosterURLs(
  { createRenderer, toPng },
  cacheBust,
  fragment = '',
) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 16
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'lime'
  ctx.fillRect(0, 0, 16, 16)
  const vector =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="#0000ff"/></svg>'
  const posters = [
    canvas.toDataURL(),
    'data:image/svg+xml;base64,' + btoa(vector),
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(vector),
  ]
  const root = document.createElement('div')
  root.style.cssText = 'display:flex;width:48px;height:16px'
  posters.forEach((poster) => {
    const video = document.createElement('video')
    video.width = video.height = 16
    video.poster = poster + fragment
    if (video.poster !== poster + fragment)
      throw new Error('Unexpected poster URL')
    root.append(video)
  })
  const options = { pixelRatio: 1, skipFonts: true, cacheBust }
  const renderer = createRenderer(options)
  let capture
  try {
    document.body.append(root)
    const original = root.outerHTML
    const png = fragment ? await toPng(root, options) : undefined
    capture = await renderer.capture(root)
    if (root.outerHTML !== original) throw new Error('Capture changed a poster')
    root.remove()
    const { width, height, data } = await capture.toImageData()
    if (width !== 48 || height !== 16) throw new Error('Unexpected poster size')
    if (fragment) {
      if (!png?.startsWith('data:image/png;base64,'))
        throw new Error('Expected PNG output')
      const image = new Image()
      image.src = png
      await image.decode()
      if (image.naturalWidth !== width || image.naturalHeight !== height)
        throw new Error('Unexpected PNG size')
      canvas.width = width
      ctx.drawImage(image, 0, 0)
      const direct = ctx.getImageData(0, 0, width, height).data
      if (!direct.every((value, i) => value === data[i]))
        throw new Error('Direct and frozen poster pixels differ')
    }
    for (let i = 0; i < data.length; i += 4) {
      const green = (i / 4) % width < 16
      if (
        data[i] !== 0 ||
        data[i + 1] !== (green ? 255 : 0) ||
        data[i + 2] !== (green ? 0 : 255) ||
        data[i + 3] !== 255
      )
        throw new Error(
          `Wrong poster at pixel ${i / 4}: ${data.slice(i, i + 4)}`,
        )
    }
    return true
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
}
