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

export async function checkFormPseudos(api, mode, screenshot) {
  const sheet = document.createElement('style')
  sheet.textContent =
    '#form-pair form::before,#form-pair form::after{' +
    'content:"";display:block;width:16px;height:8px;background:lime}' +
    '#form-pair form::after{background:red}'
  const root = document.createElement('div')
  root.id = 'form-pair'
  root.style.cssText = 'width:32px;height:16px;font-size:0'
  const name = mode === 'ordinary' ? 'other' : 'className'
  const field = '<input type="hidden" name="' + name + '">'
  const content =
    '<form class="base" style="display:inline-block;width:16px;height:16px;vertical-align:top;margin:0;background:cyan">' +
    field +
    (mode === 'duplicate' ? field : '') +
    '</form><div style="display:inline-block;width:16px;height:16px;background:blue"></div>'
  root.innerHTML =
    mode === 'foreign'
      ? '<svg width="32" height="16"><foreignObject width="32" height="16">' +
        content +
        '</foreignObject></svg>'
      : content
  const options = { pixelRatio: 1 }
  const single = mode === 'media' || mode === 'hook'
  if (single) sheet.textContent += '#form-pair form::after{content:none}'
  if (mode === 'media') {
    const style = document.createElement('style')
    style.textContent =
      '@media(max-width:64px){.base + div{background:red!important}}'
    root.append(style)
  }
  if (mode === 'hook')
    options.onClone = ({ root: copy }) => {
      if (copy.querySelector('.base'))
        copy.querySelector('div').style.background = 'red'
    }
  document.head.append(sheet)
  document.body.append(root)
  const before = root.outerHTML
  const renderer = api.createRenderer(options)
  let capture
  async function check(url, stage) {
    const image = new Image()
    image.src = url
    await image.decode()
    if (image.naturalWidth !== 32 || image.naturalHeight !== 16)
      throw new Error('Unexpected form size')
    const context = document.createElement('canvas').getContext('2d')
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, 32, 16)
    for (let i = 0; i < data.length; i += 4) {
      const x = (i / 4) % 32
      const y = Math.floor(i / 128)
      const color =
        x >= 16
          ? [0, 0, 255]
          : y < 8
            ? [0, 255, 0]
            : single
              ? [0, 255, 255]
              : [255, 0, 0]
      if ([...color, 255].some((v, c) => v !== data[i + c]))
        throw new Error([mode, stage, x, y, ...data.slice(i, i + 4)].join(' '))
    }
  }
  try {
    if (screenshot)
      await check('data:image/png;base64,' + (await screenshot()), 'native')
    await check(await api.toPng(root, options), 'first')
    capture = await renderer.capture(root)
    if (root.outerHTML !== before) throw new Error('Source form changed')
    root.remove()
    sheet.remove()
    await check(await capture.toPng(), 'frozen')
    return true
  } finally {
    capture?.dispose()
    renderer.dispose()
    sheet.remove()
    root.remove()
  }
}
