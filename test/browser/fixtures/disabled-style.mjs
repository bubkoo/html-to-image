export async function checkDisabledStyle({ createRenderer }, shadow) {
  const root = document.createElement('div')
  root.style.cssText = 'width:16px;height:16px'
  const scope = shadow ? root.attachShadow({ mode: 'open' }) : root
  const guard = document.createElement('style')
  guard.textContent =
    '#inactive[type] + .box, #inactive:empty + .box {background:blue!important}'
  const style = document.createElement('style')
  style.id = 'inactive'
  style.textContent = `
    .box { background: red !important }
    .unused { background-image: url("inactive.png") }
  `
  const box = document.createElement('div')
  box.className = 'box'
  box.style.cssText = 'width:16px;height:16px;background:lime'
  scope.append(guard, style, box)
  document.body.append(root)
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve({ url }) {
        throw new Error(`Unexpected disabled style request: ${url}`)
      },
    },
  })
  let capture
  try {
    style.sheet.disabled = true
    const original = style.outerHTML
    if (getComputedStyle(box).backgroundColor !== 'rgb(0, 255, 0)')
      throw new Error('Unexpected source color')
    capture = await renderer.capture(root)
    if (style.outerHTML !== original || !style.sheet.disabled)
      throw new Error('Disabled source changed')
    style.sheet.disabled = false
    root.remove()
    const { width, height, data } = await capture.toImageData()
    if (width !== 16 || height !== 16) throw new Error('Unexpected image size')
    if (data.some((value, i) => value !== (i % 2 === 1 ? 255 : 0)))
      throw new Error(
        'A disabled sheet or a neighboring selector changed the color',
      )
    return true
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
}
