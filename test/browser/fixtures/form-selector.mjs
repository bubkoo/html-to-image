export async function checkFormSelector({ createRenderer }) {
  const root = document.createElement('form')
  root.style.cssText = 'width:16px;height:16px;background:red'
  const field = document.createElement('input')
  field.type = 'hidden'
  field.name = 'querySelector'
  const image = new Image()
  image.style.cssText = 'display:block;width:16px;height:16px'
  const tile = document.createElement('canvas')
  tile.width = tile.height = 16
  const ctx = tile.getContext('2d')
  ctx.fillStyle = 'lime'
  ctx.fillRect(0, 0, 16, 16)
  const blob = await new Promise((resolve) => tile.toBlob(resolve))
  const url = URL.createObjectURL(blob)
  const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
  let capture
  try {
    root.append(field, image)
    document.body.append(root)
    image.src = url
    await image.decode()
    if (root.querySelector !== field) throw new Error('Missing named field')
    capture = await renderer.capture(root)
    if (root.querySelector !== field || image.src !== url)
      throw new Error('Source form changed')
    root.remove()
    URL.revokeObjectURL(url)
    const { width, height, data } = await capture.toImageData()
    if (width !== 16 || height !== 16) throw new Error('Unexpected form size')
    if (data.some((value, i) => value !== (i % 2 ? 255 : 0)))
      throw new Error('Missing form image')
    const svg = await capture.toSvg()
    const doc = new DOMParser().parseFromString(
      decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
      'image/svg+xml',
    )
    return doc.querySelector('input')?.getAttribute('name') === 'querySelector'
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
    URL.revokeObjectURL(url)
  }
}
