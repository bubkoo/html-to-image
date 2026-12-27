export async function checkImageViews({ createRenderer }, useBlob) {
  const asset = '/test/browser/fixtures/image-views.svg'
  const url = useBlob
    ? URL.createObjectURL(await (await fetch(asset)).blob())
    : asset + '?q=one%20two'
  const root = document.createElement('div')
  root.style.cssText = 'display:flex;width:80px;height:16px'
  root.innerHTML = `
    <img width="16" height="16" src="${url}#left">
    <img width="16" height="16" src="${url}#right">
    <div style="width:16px;height:16px;background-image:url('${url}#svgView(viewBox(16,0,16,16))')"></div>
    <svg width="16" height="16"><image width="16" height="16" href="${url}#right"/></svg>
    <svg width="16" height="16"><image width="16" height="16" xlink:href="${url}#right"/></svg>`
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    cacheBust: true,
  })
  let capture
  try {
    document.body.append(root)
    await Promise.all(
      Array.from(root.querySelectorAll('img'), (image) => image.decode()),
    )
    const original = root.outerHTML
    capture = await renderer.capture(root)
    if (root.outerHTML !== original)
      throw new Error('Capture changed the source')
    root.remove()
    if (useBlob) URL.revokeObjectURL(url)
    const svg = decodeURIComponent(await capture.toSvg())
    if (!svg.includes('#right') || !svg.includes('#left'))
      throw new Error('Missing embedded SVG view')
    if (svg.includes(url)) throw new Error('Unembedded view URL')
    const { width, height, data } = await capture.toImageData()
    if (width !== 80 || height !== 16)
      throw new Error('Unexpected view dimensions')
    for (let i = 0; i < data.length; i += 4) {
      const left = (i / 4) % width < 16
      if (
        data[i] !== (left ? 255 : 0) ||
        data[i + 1] !== 0 ||
        data[i + 2] !== (left ? 0 : 255) ||
        data[i + 3] !== 255
      )
        throw new Error(
          `Wrong SVG view at pixel ${i / 4}: ${data.slice(i, i + 4)}`,
        )
    }
    return true
  } finally {
    capture?.dispose()
    renderer.dispose()
    if (useBlob) URL.revokeObjectURL(url)
    root.remove()
  }
}
