// The second slot displays its own fallback. A third identically named slot
// belongs to a nested shadow and must keep its independent background.
export async function checkSlotColors(api) {
  await checkRule(api, 'background-color: red !important;')
  await checkRule(api, 'color: purple !important; background-color: red !important;')
  await checkRule(api, 'background-color: red !important; color: purple')
  await checkSlotGradient(api, 'linear-gradient')
  await checkSlotGradient(api, 'radial-gradient')
  await checkSlotGradient(api, 'repeating-conic-gradient')
  return true
}

export async function checkSlotGradient(api, gradient) {
  await checkRule(api, 'color: red !important;', gradient)
  return true
}

async function checkRule(api, declarations, gradient) {
  const host = document.createElement('div')
  host.style.cssText = 'width:16px;height:48px'
  const shadow = host.attachShadow({ mode: 'open' })
  const css = 'slot[name="title"] > div { ' + declarations + ' }'
  const content = gradient
    ? ';color:transparent;content:' + gradient + '(currentColor,currentColor)'
    : ''
  const slot =
    '<slot name="title"><div style="width:16px;height:16px;background:blue' + content + '"></div></slot>'
  const local = gradient
    ? '<slot name="title"><div style="width:16px;height:16px;color:blue;background:currentColor"></div></slot>'
    : slot
  shadow.innerHTML = '<style>' + css + '</style>' + local + local
  const nested = shadow.appendChild(document.createElement('div'))
  nested.attachShadow({ mode: 'open' }).innerHTML = slot
  const panel = host.appendChild(document.createElement('div'))
  panel.slot = 'title'
  panel.style.cssText = 'width:16px;height:16px;background:lime' + content
  document.body.append(host)
  const options = { pixelRatio: 1, skipFonts: true }
  const renderer = api.createRenderer(options)
  const red = [255, 0, 0, 255]
  const blue = [0, 0, 255, 255]
  const green = [0, 255, 0, 255]
  function check(image, top) {
    if (image.width !== 16 || image.height !== 48)
      throw new Error('Unexpected slot dimensions')
    const bands = [top, red, blue]
    image.data.forEach((value, i) => {
      if (value !== bands[Math.floor(i / 1024)][i % 4])
        throw new Error(`Unexpected slot channel ${i}: ${value}`)
    })
  }
  try {
    const before =
      host.outerHTML + shadow.innerHTML + nested.shadowRoot.innerHTML
    const expected = [
      panel,
      shadow.querySelectorAll('slot > div')[1],
      nested.shadowRoot.querySelector('slot > div'),
    ]
    const colors = expected.map(
      (node) => getComputedStyle(node).backgroundColor,
    )
    if (colors.join('|') !== 'rgb(0, 255, 0)|rgb(255, 0, 0)|rgb(0, 0, 255)')
      throw new Error(`Unexpected source colors: ${colors}`)
    const image = new Image()
    image.src = await api.toPng(host, options)
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    check(context.getImageData(0, 0, canvas.width, canvas.height), green)

    const captured = await renderer.capture(host)
    try {
      if (
        before !==
        host.outerHTML + shadow.innerHTML + nested.shadowRoot.innerHTML
      )
        throw new Error('Capture changed the source')
      panel.remove()
      const svg = decodeURIComponent((await captured.toSvg()).split(',')[1])
      const copy = new DOMParser().parseFromString(svg, 'image/svg+xml')
      if (copy.querySelector('style')?.textContent !== css)
        throw new Error('Slot stylesheet changed')
      check(await captured.toImageData(), green)
      check(await renderer.toImageData(host), red)
    } finally {
      captured.dispose()
    }
  } finally {
    renderer.dispose()
    host.remove()
  }
}
