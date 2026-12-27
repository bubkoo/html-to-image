export async function checkAutoScaleDimensions(
  api,
  kind,
  skipAutoScale,
  shortSide,
  longSide,
) {
  const wide = kind === 'wide'
  const width = wide ? (longSide ?? 17000) : (shortSide ?? 40)
  const height = wide ? (shortSide ?? 20) : (longSide ?? 20000)
  const node = document.createElement('div')
  node.style.cssText = `position:relative;width:${width}px;height:${height}px;background:${kind === 'transparent' ? 'transparent' : 'green'}`
  if (!wide || shortSide !== undefined) {
    const start = wide ? 'left' : 'top'
    const end = wide ? 'right' : 'bottom'
    ;[
      [start, 'red'],
      [end, 'blue'],
    ].forEach(([edge, color]) => {
      const marker = document.createElement('div')
      marker.style.cssText = `position:absolute;${edge}:0;width:${wide ? 20 : width}px;height:${wide ? height : 20}px;background:${color}`
      node.append(marker)
    })
  }
  document.body.append(node)
  const before = node.outerHTML
  const warnings = []
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    onEvent(event) {
      if (event.type === 'warning') warnings.push(event.diagnostic)
    },
  })
  try {
    const capture = await renderer.capture(node, { skipAutoScale })
    const beforeRender = capture.diagnostics.length
    const svgURL = await capture.toSvg()
    const canvas = await capture.toCanvas()
    const image = await capture.toImageData()
    const context = canvas.getContext('2d')
    const size = [canvas.width, canvas.height]
    const center = size.map((value) => Math.floor(value / 2))
    const coords = wide
      ? [[0, center[1]], center, [size[0] - 1, center[1]]]
      : [[center[0], 0], center, [center[0], size[1] - 1]]
    const pixels = coords.map(([x, y]) =>
      Array.from(context.getImageData(x, y, 1, 1).data),
    )
    const imageMatchesCanvas = coords.every(([x, y], index) => {
      const offset = (y * image.width + x) * 4
      return pixels[index].every(
        (channel, component) => channel === image.data[offset + component],
      )
    })
    const svg = new DOMParser().parseFromString(
      decodeURIComponent(svgURL.slice(svgURL.indexOf(',') + 1)),
      'image/svg+xml',
    ).documentElement
    return {
      size,
      imageSize: [image.width, image.height],
      imageMatchesCanvas,
      cssSize: [canvas.style.width, canvas.style.height],
      pixels,
      sourceUnchanged: node.outerHTML === before,
      svgUnchanged: (await capture.toSvg()) === svgURL,
      svgViewport: svg.getAttribute('viewBox'),
      svgAspectRatio: svg.getAttribute('preserveAspectRatio'),
      diagnosticsBeforeRender: beforeRender,
      warnings: warnings.filter(
        (warning) => warning.code === 'canvas-auto-scaled',
      ),
      diagnostics: capture.diagnostics,
    }
  } finally {
    renderer.dispose()
    node.remove()
  }
}
