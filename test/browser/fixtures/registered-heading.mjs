import { prepareHeading } from '../../../examples/report-export/heading.js'

export async function checkRegisteredHeading(api) {
  const base = '/test/browser/fixtures/'
  const response = await fetch(base + 'font-metrics.ttf')
  if (!response.ok) throw new Error('Missing heading font')
  const { face, css } = await prepareHeading(await response.arrayBuffer())
  const style = document.createElement('style')
  style.textContent = `@font-face { font-family: ReportBody; src: url("${base}font-frame-metrics.ttf"); }`
  const report = document.createElement('div')
  report.style.cssText =
    'display:flex;width:40px;height:20px;background:white;color:red'
  const heading = document.createElement('span')
  heading.style.cssText = 'width:20px;font:700 20px/20px ReportHeading'
  heading.textContent = 'A'
  const body = document.createElement('span')
  body.style.cssText = 'width:20px;font:20px/20px ReportBody'
  body.textContent = 'A'
  report.append(heading, body)
  document.head.append(style)
  document.body.append(report)
  document.fonts.add(face)
  let png
  try {
    const loaded = await document.fonts.load('700 20px ReportHeading', 'A')
    if (!loaded.includes(face)) throw new Error('Manual font not active')
    await document.fonts.load('20px ReportBody', 'A')
    const otherFonts = await api.getFontEmbedCSS(report)
    if (
      !otherFonts.includes('ReportBody') ||
      otherFonts.includes('ReportHeading')
    )
      throw new Error('Unexpected font discovery')
    const options = {
      pixelRatio: 1,
      fontEmbedCSS: [otherFonts, css].join('\n'),
      waitForFonts: true,
    }
    png = await api.toPng(report, options)
  } finally {
    document.fonts.delete(face)
    report.remove()
    style.remove()
  }
  const image = new Image()
  image.src = png
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  const pixel = (x) =>
    Array.from(context.getImageData(x, 8, 1, 1).data).join(',')
  const red = '255,0,0,255'
  return (
    canvas.width === 40 &&
    canvas.height === 20 &&
    !document.fonts.has(face) &&
    pixel(2) === red &&
    pixel(12) === red &&
    pixel(22) === '255,255,255,255' &&
    pixel(32) === red
  )
}
