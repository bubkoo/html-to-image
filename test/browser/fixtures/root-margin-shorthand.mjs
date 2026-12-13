const size = 96
const sides = ['top', 'right', 'bottom', 'left']
const margins = [
  ['24px', [24, 24, 24, 24]],
  ['24px 0', [24, 0, 24, 0]],
  ['24px 8px -6px', [24, 8, -6, 8]],
  ['24px 6px 8px 10px', [24, 6, 8, 10]],
  ['24px 1em', [24, 16, 24, 16]],
]

async function checkCase(api, authored, expected, mode, longhands, layered) {
  const root = document.createElement('div')
  root.className = 'shorthand-root'
  root.style.cssText =
    'position:relative;width:96px;height:96px;margin:0;background:blue;font-size:16px'
  const style = document.createElement('style')
  const value = longhands
    ? sides
        .map((side, i) => `margin-${side}:${expected[i]}px!important`)
        .join(';')
    : `margin:${authored}!important`
  const rules = `.shorthand-root,.shorthand-marker{${value}}.shorthand-root.recolor{background:green!important}`
  const css = layered ? `@layer layout{${rules}}` : rules
  style.textContent = css
  root.append(style)
  const addMarker = (placement, color) => {
    const marker = document.createElement('div')
    marker.className = 'shorthand-marker'
    marker.style.cssText = `position:absolute;${placement};width:8px;height:8px;background:${color}`
    root.append(marker)
  }
  addMarker('left:4px;top:4px', 'red')
  addMarker('right:28px;bottom:28px', 'lime')
  // A positioned flow root keeps all authored margins active on the source.
  const scene = document.createElement('div')
  scene.style.cssText = 'position:fixed;display:flow-root;top:0;left:0'
  scene.append(root)
  document.body.append(scene)

  try {
    const before = root.outerHTML
    const computed = getComputedStyle(root)
    const sourceMargins = sides.map((side) =>
      computed.getPropertyValue('margin-' + side),
    )
    const offset = mode === 'color-only' ? 0 : 16
    const [top, right, bottom, left] = expected
    // Relative units keep the existing fallback for the whole rule.
    const fallback = authored === '24px 1em' && !longhands
    const x = fallback ? left : offset
    const y = fallback ? top : offset
    let rawStyleAtHook = false
    const actual = await api.toImageData(root, {
      pixelRatio: 1,
      skipFonts: true,
      style: mode === 'style-16' ? { margin: '16px' } : undefined,
      onClone({ root: copy }) {
        rawStyleAtHook = copy.querySelector('style').textContent === css
        if (mode === 'color-only') copy.classList.add('recolor')
        if (mode === 'onClone-16') copy.style.margin = '16px'
      },
    })

    // An opaque root, two markers and transparent root offsets give an exact
    // raster oracle. The opposite marker anchors expose all four CSS lengths.
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const context = canvas.getContext('2d')
    context.fillStyle = mode === 'color-only' ? 'green' : 'blue'
    context.fillRect(x, y, size, size)
    context.fillStyle = 'red'
    context.fillRect(x + 4 + left, y + 4 + top, 8, 8)
    context.fillStyle = 'lime'
    context.fillRect(
      x + size - 28 - 8 - right,
      y + size - 28 - 8 - bottom,
      8,
      8,
    )
    const nativeMarginsMatch = sourceMargins.every(
      (margin, i) => margin === `${expected[i]}px`,
    )
    const expectedData = context.getImageData(0, 0, size, size).data
    let differentChannels = 0
    let alphaDifferentPixels = 0
    for (let i = 0; i < expectedData.length; i += 1) {
      if (expectedData[i] === actual.data[i]) continue
      differentChannels += 1
      if (i % 4 === 3) alphaDifferentPixels += 1
    }
    return {
      authored,
      mode,
      longhands,
      sourceMargins,
      nativeMarginsMatch,
      dimensionsMatch: actual.width === size && actual.height === size,
      sourceUnchanged: root.outerHTML === before,
      rawStyleAtHook,
      differentChannels,
      alphaDifferentPixels,
    }
  } finally {
    scene.remove()
  }
}

export async function checkRootMarginShorthand(api, layered = false) {
  const rows = []
  for (let i = 0; i < margins.length; i += 1) {
    const [authored, expected] = margins[i]
    const modes = ['color-only', 'onClone-16', 'style-16']
    for (let j = 0; j < modes.length; j += 1) {
      const mode = modes[j]
      // These scenes share selectors and can only be mounted one at a time.
      // eslint-disable-next-line no-await-in-loop
      const shorthand = await checkCase(
        api,
        authored,
        expected,
        mode,
        false,
        layered,
      )
      // eslint-disable-next-line no-await-in-loop
      const longhands = await checkCase(
        api,
        authored,
        expected,
        mode,
        true,
        layered,
      )
      rows.push(shorthand, longhands)
    }
  }
  return {
    rows,
    sourceUnchanged: rows.every(({ sourceUnchanged }) => sourceUnchanged),
    rawStyleAtHook: rows.every(({ rawStyleAtHook }) => rawStyleAtHook),
    nativeMarginsMatch: rows.every(
      ({ nativeMarginsMatch }) => nativeMarginsMatch,
    ),
    dimensionsMatch: rows.every(({ dimensionsMatch }) => dimensionsMatch),
    differentChannels: rows.reduce(
      (sum, row) => sum + row.differentChannels,
      0,
    ),
    alphaDifferentPixels: rows.reduce(
      (sum, row) => sum + row.alphaDifferentPixels,
      0,
    ),
  }
}
