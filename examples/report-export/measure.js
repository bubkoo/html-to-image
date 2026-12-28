// Diagnostic for data URLs returned by a single capture of a trusted report.
export async function measureExport(svg, jpeg) {
  const comma = svg.indexOf(',')
  if (!svg.startsWith('data:image/svg+xml;') || comma < 0)
    throw new Error('Expected a percent-encoded SVG')
  const xml = decodeURIComponent(svg.slice(comma + 1))
  const doc = new DOMParser().parseFromString(xml, 'image/svg+xml')
  if (doc.querySelector('parsererror')) throw new Error('Invalid SVG')

  let imageBytes = 0
  doc.querySelectorAll('img[src]').forEach((img) => {
    const src = img.getAttribute('src')
    if (/^data:image\/[^,]*;base64,/i.test(src))
      imageBytes += atob(src.slice(src.indexOf(',') + 1)).length
  })

  const prefix = 'data:image/jpeg;base64,'
  if (!jpeg.startsWith(prefix)) throw new Error('Expected a JPEG')
  const image = new Image()
  image.src = jpeg
  await image.decode()
  return {
    svgURLBytes: new Blob([svg]).size,
    svgBytes: new Blob([xml]).size,
    imageBytes,
    jpegBytes: atob(jpeg.slice(prefix.length)).length,
    jpegWidth: image.naturalWidth,
    jpegHeight: image.naturalHeight,
  }
}
