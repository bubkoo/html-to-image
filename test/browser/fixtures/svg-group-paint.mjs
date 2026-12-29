export async function checkSVGGroupPaint(api) {
  const root = document.createElement('div')
  root.style.cssText = 'width:48px;height:16px'
  root.innerHTML =
    '<svg width="48" height="16" style="display:block;fill:gray">' +
    '<g id="paint-group"><rect width="8" height="16"/>' +
    '<rect x="8" width="8" height="16" fill="yellow"/></g>' +
    '<use href="#paint-group" x="16" fill="lime"/>' +
    '<use href="#paint-group" x="32" fill="blue"/></svg>'
  document.body.append(root)
  const before = root.outerHTML
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  let capture
  try {
    capture = await renderer.capture(root)
    if (root.outerHTML !== before) throw new Error('Changed the source group')
    root.remove()
    const { data, width, height } = await capture.toImageData()
    if (width !== 48 || height !== 16) throw new Error('Wrong SVG size')
    const yellow = [255, 255, 0, 255]
    const bands = [
      [128, 128, 128, 255],
      yellow,
      [0, 255, 0, 255],
      yellow,
      [0, 0, 255, 255],
      yellow,
    ]
    return data.every(
      (value, i) => value === bands[Math.floor(((i / 4) % width) / 8)][i % 4],
    )
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
}
