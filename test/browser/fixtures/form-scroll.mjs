export async function checkFormScroll({ createRenderer }, mode) {
  const frame = document.createElement('iframe')
  if (mode === 'frame') document.body.append(frame)
  const doc = mode === 'frame' ? frame.contentDocument : document
  const form = doc.createElement('form')
  const nested = mode === 'snap' || mode === 'owner'
  const panel = nested ? doc.createElement('div') : form
  const field = doc.createElement('input')
  field.type = 'hidden'
  field.name = nested ? 'querySelector' : 'querySelectorAll'
  form.append(field)
  if (mode === 'frame') form.append(field.cloneNode())
  if (nested) form.append(panel)
  form.style.cssText = 'width:64px;height:40px;margin:0;background:lime'
  panel.id = 'form-scroll-panel'
  panel.style.cssText =
    'position:relative;width:64px;height:40px;margin:0;background:lime;overflow:scroll'
  if (mode === 'owner') panel.style.overflowX = 'hidden'
  else panel.style.scrollbarWidth = 'none'
  const sheet = doc.createElement('style')
  if (mode === 'snap') {
    // Both pseudo-elements are occupied. The copy must use an existing child.
    sheet.textContent =
      '#form-scroll-panel::before,#form-scroll-panel::after{content:"";position:absolute;width:1px;height:1px;left:110px;top:80px}'
  }
  if (mode === 'owner')
    sheet.textContent =
      '#form-scroll-panel::-webkit-scrollbar{width:8px;background:lime}' +
      '#form-scroll-panel::-webkit-scrollbar-track,#form-scroll-panel::-webkit-scrollbar-thumb{background:lime}'
  const box = doc.createElement('div')
  box.style.cssText =
    'position:relative;width:128px;height:96px;background:lime'
  const marker = doc.createElement('div')
  marker.style.cssText =
    'position:absolute;left:32px;top:24px;width:12px;height:8px;background:blue'
  box.append(marker)
  panel.append(box)
  doc.body.append(sheet, form)
  const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
  let capture
  try {
    const left = mode === 'owner' ? 0 : 8
    panel.scrollLeft = left
    panel.scrollTop = 16
    const viewport = panel.getBoundingClientRect()
    const rect = marker.getBoundingClientRect()
    const x = rect.left - viewport.left
    const y = rect.top - viewport.top
    if (x !== 32 - left || y !== 8) throw new Error('Unexpected source offset')
    const before = form.outerHTML
    capture = await renderer.capture(form)
    if (
      before !== form.outerHTML ||
      panel.scrollLeft !== left ||
      panel.scrollTop !== 16
    )
      throw new Error('Source form changed')
    form.remove()
    frame.remove()
    const { width, height, data } = await capture.toImageData()
    if (width !== 64 || height !== 40) throw new Error('Unexpected size')
    for (let i = 0; i < width * height; i += 1) {
      const dx = (i % width) - x
      const dy = Math.floor(i / width) - y
      const blue = dx >= 0 && dx < 12 && dy >= 0 && dy < 8
      if (
        data[4 * i] !== 0 ||
        data[4 * i + 1] !== (blue ? 0 : 255) ||
        data[4 * i + 2] !== (blue ? 255 : 0) ||
        data[4 * i + 3] !== 255
      )
        throw new Error('Unexpected scroll pixels')
    }
    const svg = await capture.toSvg()
    const copy = new DOMParser().parseFromString(
      decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
      'image/svg+xml',
    )
    return copy.querySelector('input')?.name === field.name
  } finally {
    capture?.dispose()
    renderer.dispose()
    frame.remove()
    form.remove()
    sheet.remove()
  }
}
