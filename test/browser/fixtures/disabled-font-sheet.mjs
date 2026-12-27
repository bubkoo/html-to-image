const face =
  '@font-face{font-family:CaptureSheet;src:url("/test/browser/fixtures/font-metrics.ttf") format("truetype")}'

export async function checkDisabledFontSheet({ createRenderer }) {
  const root = document.createElement('div')
  root.style.cssText =
    'width:180px;height:44px;overflow:hidden;background:white;color:red;font:24px/40px CaptureSheet,monospace;white-space:pre'
  root.textContent = 'AAAA BBBB'
  const sheet = document.createElement('style')
  sheet.textContent = face
  const requests = []
  const renderer = createRenderer({
    pixelRatio: 1,
    resources: {
      resolve({ kind }) {
        if (kind === 'font') requests.push(kind)
      },
    },
  })
  document.body.append(root)
  let frozen
  try {
    const control = await renderer.toImageData(root)
    document.head.append(sheet)
    sheet.sheet.disabled = true
    const inactive = await renderer.getFontEmbedCSS(root)
    frozen = await renderer.capture(root)
    if (inactive || requests.length) throw new Error('Embedded a disabled font')
    sheet.sheet.disabled = false
    await document.fonts.load('24px CaptureSheet')
    const active = await renderer.getFontEmbedCSS(root)
    if (!active.includes('data:') || !requests.length)
      throw new Error('Missing enabled font')
    sheet.sheet.disabled = true
    const prior = requests.length
    const next = await renderer.getFontEmbedCSS(root)
    if (next || requests.length !== prior)
      throw new Error('Reused a disabled font')
    root.remove()
    sheet.remove()
    const { data, width, height } = await frozen.toImageData()
    if (width !== 180 || height !== 44 || !control.data.some((v) => v !== 255))
      throw new Error('Invalid text control')
    if (!data.every((v, i) => v === control.data[i]))
      throw new Error('Frozen fallback text changed')
    return true
  } finally {
    frozen?.dispose()
    renderer.dispose()
    root.remove()
    sheet.remove()
  }
}
