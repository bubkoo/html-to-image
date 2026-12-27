export async function checkXMLCharacters({ toSvg, toPng }) {
  const root = document.createElement('div')
  root.style.cssText = 'width:16px;height:8px;background:lime'
  const label = document.createElement('span')
  label.style.display = 'none'
  const pair = '😀'
  const split = pair.slice(0, 1) + 'x' + pair.slice(1)
  const value = `A${split}B\uFFFE\uFFFFC\u0001${pair}中文\uFFFD`
  const expected = `A\uFFFDx\uFFFDB\uFFFD\uFFFDC${pair}中文\uFFFD`
  label.textContent = value
  root.setAttribute('data-label', value)
  root.append(label)
  document.body.append(root)

  try {
    const options = { skipFonts: true, pixelRatio: 1 }
    const url = await toSvg(root, options)
    const xml = decodeURIComponent(url.slice(url.indexOf(',') + 1))
    const doc = new DOMParser().parseFromString(xml, 'image/svg+xml')
    if (doc.querySelector('parsererror')) throw new Error('Invalid SVG')
    if (doc.querySelector('span')?.textContent !== expected)
      throw new Error('Unexpected XML text')
    if (
      doc.querySelector('[data-label]')?.getAttribute('data-label') !== expected
    )
      throw new Error('Unexpected XML attribute')
    if (
      root.getAttribute('data-label') !== value ||
      label.textContent !== value
    )
      throw new Error('The source was mutated')

    const image = new Image()
    image.src = await toPng(root, options)
    await image.decode()
    if (image.naturalWidth !== 16 || image.naturalHeight !== 8)
      throw new Error('Unexpected PNG dimensions')
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const pixels = ctx.getImageData(0, 0, 16, 8).data
    return pixels.every((channel, i) => channel === (i % 2 ? 255 : 0))
  } finally {
    root.remove()
  }
}
