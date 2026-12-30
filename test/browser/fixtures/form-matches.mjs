export async function checkFormMatches({ createRenderer }, mode) {
  const frame = document.createElement('iframe')
  if (mode === 'frame') document.body.append(frame)
  const doc = mode === 'frame' ? frame.contentDocument : document
  const form = doc.createElement('form')
  const outer = doc.createElement('div')
  const field = doc.createElement('input')
  field.type = 'hidden'
  if (mode !== 'clone') field.name = 'matches'
  outer.style.cssText = 'width:64px;height:40px;background:blue'
  form.style.cssText = 'width:64px;height:40px;margin:0;background:lime'
  form.append(field)
  if (mode === 'frame') form.append(field.cloneNode())
  if (mode === 'svg')
    form.insertAdjacentHTML('beforeend', '<svg width="0" height="0"></svg>')
  outer.append(form)
  doc.body.append(outer)
  const nested = mode === 'keep' || mode === 'drop'
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    exclude: nested ? [mode === 'keep' ? '.unused' : 'form'] : undefined,
    onClone:
      mode === 'clone'
        ? ({ root }) => {
            root.querySelector('input').name = 'matches'
          }
        : undefined,
  })
  let capture
  try {
    const before = outer.outerHTML
    capture = await renderer.capture(nested ? outer : form)
    if (outer.outerHTML !== before) throw new Error('Source form changed')
    outer.remove()
    frame.remove()
    const { width, height, data } = await capture.toImageData()
    if (width !== 64 || height !== 40) throw new Error('Unexpected size')
    const rgba = mode === 'drop' ? [0, 0, 255, 255] : [0, 255, 0, 255]
    if (data.some((value, i) => value !== rgba[i % 4]))
      throw new Error('Unexpected form pixels')
    const svg = decodeURIComponent(await capture.toSvg())
    const copy = new DOMParser().parseFromString(
      svg.slice(svg.indexOf(',') + 1),
      'image/svg+xml',
    )
    return !!copy.querySelector('input[name="matches"]') === (mode !== 'drop')
  } finally {
    capture?.dispose()
    renderer.dispose()
    outer.remove()
    frame.remove()
  }
}

export async function checkFormExclusion({ createRenderer }, mode) {
  const outer = document.createElement('div')
  outer.style.cssText = 'width:16px;height:16px;background:lime'
  const form = document.createElement('form')
  form.style.cssText = 'width:16px;height:16px;background:red;margin:0'
  form.innerHTML =
    '<input type="hidden" name="matches">' +
    '<input type="hidden" name="nodeType">' +
    '<img style="display:none" src="/test/browser/fixtures/responsive-export-route.png">'
  if (mode === 'duplicate') form.append(form.children[1].cloneNode())
  if (mode === 'image') {
    form.children[1].remove()
    form.querySelector('img').name = 'nodeType'
  }
  outer.append(form)
  document.body.append(outer)
  let requests = 0
  let visits = 0
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    exclude: [mode === 'keep' ? '.unused' : 'form'],
    filter(node) {
      if (node === form) visits += 1
      return true
    },
    resources: {
      resolve() {
        requests += 1
        return undefined
      },
    },
  })
  let capture
  try {
    const before = outer.outerHTML
    capture = await renderer.capture(mode === 'root' ? form : outer)
    if (before !== outer.outerHTML) throw new Error('Source form changed')
    outer.remove()
    const { width, height, data } = await capture.toImageData()
    const keep = mode === 'keep' || mode === 'root'
    const pixel = keep ? [255, 0, 0, 255] : [0, 255, 0, 255]
    if (width !== 16 || height !== 16) throw new Error('Unexpected size')
    if (data.some((v, i) => v !== pixel[i % 4]))
      throw new Error('Unexpected exclusion pixels')
    const svg = decodeURIComponent(await capture.toSvg())
    return {
      included: svg.includes('<form'),
      requests,
      visits,
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    outer.remove()
  }
}
