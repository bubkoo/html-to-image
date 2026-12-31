export async function checkSVGGroupPaint(api) {
  return (
    (await checkInheritedFill(api)) &&
    (await checkCurrentColor(api)) &&
    (await checkSuppressedStroke(api))
  )
}

async function checkInheritedFill(api) {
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

async function checkCurrentColor(api) {
  const frame = document.body.appendChild(document.createElement('iframe'))
  const doc = frame.contentDocument
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:48px;height:16px'
  // The last four columns use a vertical tab, which is not CSS whitespace.
  // XML cleanup strips it, but the invalid fill must keep its computed black.
  root.innerHTML =
    '<svg width="48" height="16" style="display:block">' +
    '<g id="icon"><rect width="6" height="16" fill=" CurrentCoLor\t"/>' +
    '<path d="M6 8H12" stroke-width="16" stroke="\fcurrentColor\n"/>' +
    '<rect x="12" width="4" height="16" fill="\vcurrentColor\v"/></g>' +
    '<use href="#icon" x="16" color="lime"/>' +
    '<use href="#icon" x="32" color="blue"/></svg>'
  const before = root.outerHTML
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  let capture
  try {
    capture = await renderer.capture(root)
    if (root.outerHTML !== before) throw new Error('Changed group attributes')
    frame.remove()
    const { data, width, height } = await capture.toImageData()
    if (width !== 48 || height !== 16) throw new Error('Wrong SVG size')
    const black = [0, 0, 0, 255]
    const colors = [black, [0, 255, 0, 255], [0, 0, 255, 255]]
    return data.every((value, i) => {
      const x = Math.floor(i / 4) % width
      const expected = x % 16 < 12 ? colors[Math.floor(x / 16)] : black
      return value === expected[i % 4]
    })
  } finally {
    capture?.dispose()
    renderer.dispose()
    frame.remove()
  }
}

async function checkSuppressedStroke(api) {
  const frame = document.body.appendChild(document.createElement('iframe'))
  const doc = frame.contentDocument
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:16px;height:16px;color:white;background:white'
  root.innerHTML =
    '<svg width="16" height="16" style="display:block">' +
    '<defs><g id="icon"><path d="M0 8H16" fill="none" ' +
    'stroke=" currentColor " stroke-width="16"/></g></defs>' +
    '<use href="#icon" color="blue" stroke-opacity="0"/></svg>'
  const before = root.outerHTML
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  let capture
  try {
    capture = await renderer.capture(root)
    if (root.outerHTML !== before) throw new Error('Changed the source icon')
    frame.remove()
    const { width, height, data } = await capture.toImageData()
    if (width !== 16 || height !== 16) throw new Error('Wrong icon size')
    return data.every((v) => v === 255)
  } finally {
    capture?.dispose()
    renderer.dispose()
    frame.remove()
  }
}
