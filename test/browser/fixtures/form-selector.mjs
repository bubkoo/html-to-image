export async function checkFormSelector(api) {
  await checkFormImage(api)
  await checkFormImage(api, 'querySelector')
  await checkFormImage(api, 'querySelectorAll')
  await checkFormImage(api, 'matches')
  return true
}

async function checkFormImage({ createRenderer }, imageName) {
  const root = document.createElement('form')
  root.style.cssText = 'width:16px;height:16px;background:red'
  const image = new Image()
  const field = imageName ? image : document.createElement('input')
  const name = imageName || 'querySelector'
  if (!imageName) field.type = 'hidden'
  field.name = name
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
    if (!imageName) root.append(field)
    root.append(image)
    document.body.append(root)
    image.src = url
    await image.decode()
    if (root[name] !== field) throw new Error('Missing named field')
    capture = await renderer.capture(root)
    if (root[name] !== field || image.src !== url)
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
    const tag = imageName ? 'img' : 'input'
    if (doc.querySelector(tag)?.getAttribute('name') !== name)
      throw new Error('Missing ' + name + ' field')
    if (
      !doc
        .querySelector('img')
        ?.getAttribute('src')
        ?.startsWith('data:image/png')
    )
      throw new Error('Missing embedded image')
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
    URL.revokeObjectURL(url)
  }
}
