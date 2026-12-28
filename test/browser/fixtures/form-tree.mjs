export async function checkFormTree(api, mode) {
  const frame = document.createElement('iframe')
  if (mode === 'frame') document.body.append(frame)
  const doc = frame.contentDocument ?? document
  const outer = doc.createElement('div')
  const form = doc.createElement('form')
  const tile = doc.createElement('div')
  const keys = [
    'tagName',
    'childNodes',
    'shadowRoot',
    'ownerDocument',
    'getAttribute',
    'clientWidth',
    'clientHeight',
    'appendChild',
  ]
  const names = keys.includes(mode) ? [mode] : keys
  form.style.cssText = 'width:16px;height:16px;background:red;margin:0'
  outer.style.cssText = 'width:16px;height:16px'
  tile.style.cssText = 'width:16px;height:16px;background:lime'
  names.forEach((key) => {
    const field = doc.createElement('input')
    field.type = 'hidden'
    if (mode === 'frame') field.id = key
    else field.name = key
    form.append(field)
    if (mode === 'duplicate') form.append(field.cloneNode())
  })
  form.append(tile)
  outer.append(form)
  doc.body.append(outer)
  const before = outer.outerHTML
  const renderer = api.createRenderer({ pixelRatio: 1 })
  let capture
  try {
    capture = await renderer.capture(mode === 'frame' ? outer : form)
    if (outer.outerHTML !== before) throw new Error('Source form changed')
    outer.remove()
    frame.remove()
    const { width, height, data } = await capture.toImageData()
    if (width !== 16 || height !== 16) throw new Error('Unexpected form size')
    if (data.some((v, i) => v !== (i % 2 ? 255 : 0)))
      throw new Error('Missing form content')
    const svg = await capture.toSvg()
    const copy = new DOMParser().parseFromString(
      decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
      'image/svg+xml',
    )
    return (
      copy.querySelectorAll('form input').length ===
      (mode === 'duplicate' ? 2 : 1) * names.length
    )
  } finally {
    capture?.dispose()
    renderer.dispose()
    outer.remove()
    frame.remove()
  }
}

export async function checkFormFont(api) {
  const form = document.createElement('form')
  const sheet = document.createElement('style')
  sheet.textContent =
    '@font-face{font-family:FormTree;src:url(/test/browser/fixtures/font-metrics.ttf)}'
  // A nested field is not a valid insertion point for the form's style.
  form.innerHTML =
    '<input type="hidden" name="children">' +
    '<input type="hidden" name="insertBefore">' +
    '<div style="font-family:FormTree"><input type="hidden" name="firstChild">A</div>'
  document.body.append(sheet, form)
  try {
    const css = await api.getFontEmbedCSS(form)
    const svg = decodeURIComponent(await api.toSvg(form))
    return (
      css.includes('FormTree') &&
      svg.includes('@font-face') &&
      svg.includes('data:font/')
    )
  } finally {
    form.remove()
    sheet.remove()
  }
}
