export async function checkDisabledSVGStyle({ createRenderer }, useDefault = false) {
  const host = document.createElement('div')
  host.style.cssText = 'width:16px;height:16px'
  host.innerHTML = `
    <svg width="16" height="16" style="display:block">
      <style>#off:empty + rect { fill:blue!important }</style>
      <style id="off" style="display:none">
        #off + rect { fill:red!important }
        .unused { background-image:url("inactive.png") }
      </style>
      <rect width="16" height="16" style="fill:lime"/>
    </svg>`
  document.body.append(host)
  const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
  try {
    const style = host.querySelector('#off')
    const rect = host.querySelector('rect')
    if (useDefault) style.removeAttribute('style')
    const fill = () => getComputedStyle(rect).fill
    if (fill() !== 'rgb(255, 0, 0)') throw new Error('Expected an active rule')
    style.sheet.disabled = true
    if (fill() !== 'rgb(0, 255, 0)') throw new Error('Unexpected source fill')
    const before = style.outerHTML
    const requests = []
    const capture = await renderer.capture(host, {
      resources: {
        resolve({ url }) {
          requests.push(url)
          throw new Error(`Unexpected resource in a disabled sheet: ${url}`)
        },
      },
    })
    if (style.outerHTML !== before || !style.sheet.disabled || requests.length)
      throw new Error('A disabled source was changed or fetched')
    style.sheet.disabled = false
    host.remove()
    const image = await capture.toImageData()
    if (image.width !== 16 || image.height !== 16)
      throw new Error('Unexpected dimensions')
    return image.data.every((channel, i) => channel === (i % 2 ? 255 : 0))
  } finally {
    host.remove()
    renderer.dispose()
  }
}
