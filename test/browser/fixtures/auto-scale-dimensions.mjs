export async function checkAutoScaleDimensions(api, kind, skipAutoScale) {
  const wide = kind === 'wide'
  const width = wide ? 17000 : 40
  const height = wide ? 20 : 20000
  const node = document.createElement('div')
  node.style.cssText = `position:relative;width:${width}px;height:${height}px;background:${kind === 'transparent' ? 'transparent' : 'green'}`
  if (!wide) {
    node.innerHTML =
      '<div style="position:absolute;top:0;width:40px;height:20px;background:red"></div><div style="position:absolute;bottom:0;width:40px;height:20px;background:blue"></div>'
  }
  document.body.append(node)
  const before = node.outerHTML
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  try {
    const capture = await renderer.capture(node, { skipAutoScale })
    const svgURL = await capture.toSvg()
    const canvas = await capture.toCanvas()
    const context = canvas.getContext('2d')
    const size = [canvas.width, canvas.height]
    const center = size.map((value) => Math.floor(value / 2))
    const coords = wide
      ? [[0, center[1]], center, [size[0] - 1, center[1]]]
      : [[center[0], 0], center, [center[0], size[1] - 1]]
    const pixels = coords.map(([x, y]) =>
      Array.from(context.getImageData(x, y, 1, 1).data),
    )
    const svg = new DOMParser().parseFromString(
      decodeURIComponent(svgURL.slice(svgURL.indexOf(',') + 1)),
      'image/svg+xml',
    ).documentElement
    return {
      size,
      cssSize: [canvas.style.width, canvas.style.height],
      pixels,
      sourceUnchanged: node.outerHTML === before,
      svgUnchanged: (await capture.toSvg()) === svgURL,
      svgViewport: svg.getAttribute('viewBox'),
      svgAspectRatio: svg.getAttribute('preserveAspectRatio'),
    }
  } finally {
    renderer.dispose()
    node.remove()
  }
}
