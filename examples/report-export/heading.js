// Keep the same trusted TrueType bytes for layout and the exported SVG.
export async function prepareHeading(bytes) {
  const face = new FontFace('ReportHeading', bytes, { weight: '700' })
  await face.load()
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(new Blob([bytes], { type: 'font/ttf' }))
  })
  const css = `@font-face { font-family: ReportHeading; font-weight: 700; src: url("${url}") format("truetype"); }`
  return { face, css }
}
