export async function checkFormStyle({ createRenderer }, mode) {
  const frame = document.createElement('iframe')
  if (mode === 'frame') document.body.append(frame)
  const doc = mode === 'frame' ? frame.contentDocument : document
  const outer = doc.createElement('div')
  const form = doc.createElement('form')
  const field = doc.createElement('input')
  field.type = 'hidden'
  if (mode === 'id') field.id = 'style'
  else if (mode !== 'clone') field.name = 'style'
  outer.style.cssText = 'width:32px;height:16px;background:red'
  form.style.cssText =
    'width:32px;height:16px;margin:0;background:lime!important'
  form.append(field)
  if (mode === 'frame') {
    form.append(field.cloneNode())
    form.insertAdjacentHTML(
      'beforeend',
      '<input type="hidden" name="elements">',
    )
  }
  outer.append(form)
  doc.body.append(outer)
  const before = outer.outerHTML
  const renderer = createRenderer({
    pixelRatio: 1,
    onClone:
      mode === 'clone'
        ? ({ root }) => {
            root.querySelector('input').name = 'style'
          }
        : undefined,
  })
  let capture
  try {
    capture = await renderer.capture(mode === 'frame' ? outer : form)
    if (outer.outerHTML !== before) throw new Error('Source form changed')
    outer.remove()
    frame.remove()
    const { data, width, height } = await capture.toImageData()
    if (width !== 32 || height !== 16) throw new Error('Unexpected dimensions')
    if (data.some((v, i) => v !== (i % 2 ? 255 : 0)))
      throw new Error('Unexpected pixels')
    const svg = decodeURIComponent(await capture.toSvg())
    const copy = new DOMParser().parseFromString(
      svg.slice(svg.indexOf(',') + 1),
      'image/svg+xml',
    )
    const style = Reflect.get(
      HTMLElement.prototype,
      'style',
      copy.querySelector('form'),
    )
    return (
      style.getPropertyPriority('background-color') === 'important' &&
      copy.querySelectorAll('[name="style"], [id="style"]').length ===
        (mode === 'frame' ? 2 : 1)
    )
  } finally {
    capture?.dispose()
    renderer.dispose()
    frame.remove()
    outer.remove()
  }
}
