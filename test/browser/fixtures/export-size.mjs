import { autoScaleDownPng } from './auto-scale-down-png.mjs'
import { createResourceFixture } from './resource-policy.mjs'
import { measureExport } from '../../../examples/report-export/measure.js'

export async function measureReport(api, options) {
  const { base, stats, cleanup } = await createResourceFixture()
  const report = document.createElement('div')
  report.style.cssText = 'display:flex;width:82px;height:73px;background:white'
  report.innerHTML = '<img width="41" height="73"><img width="41" height="73">'
  const renderer = api.createRenderer()
  document.body.append(report)
  try {
    const images = Array.from(report.querySelectorAll('img'))
    await Promise.all(
      images.map((image) => {
        image.src = base + 'auto-scale-down.png'
        return image.decode()
      }),
    )
    // This endpoint sends a fixed, uncompressed PNG with Cache-Control: no-store.
    const bytes = atob(autoScaleDownPng.split(',')[1]).length
    const served = async () => {
      const requests = await stats()
      if (
        !requests.every(
          (r) =>
            r.method === 'GET' &&
            r.action === 'auto-scale-down.png' &&
            r.status === 200,
        )
      )
        throw new Error('Unexpected image response')
      return requests.length * bytes
    }
    const pageBytes = await served()
    const capture = await renderer.capture(report, options)
    const svg = await capture.toSvg()
    const captureBytes = (await served()) - pageBytes
    const jpeg = await capture.toJpeg()
    const canvas = await capture.toCanvas()
    const sizes = await measureExport(svg, jpeg)
    const xml = decodeURIComponent(svg.slice(svg.indexOf(',') + 1))
    const doc = new DOMParser().parseFromString(xml, 'image/svg+xml')
    const copies = Array.from(doc.querySelectorAll('img'))
    if (
      copies.length !== 2 ||
      !copies.every((img) => img.getAttribute('src') === autoScaleDownPng)
    )
      throw new Error('Expected two embedded copies of the original PNG')
    const context = canvas.getContext('2d')
    const center = [0.25, 0.75].map((x) =>
      Array.from(
        context.getImageData(
          Math.floor(x * canvas.width),
          Math.floor(canvas.height / 2),
          1,
          1,
        ).data,
      ),
    )
    capture.dispose()
    const rasterBytes = (await served()) - pageBytes - captureBytes

    // Exercise the one-shot API independently with the same options.
    const direct = await api.toJpeg(report, options)
    const image = new Image()
    image.src = direct
    await image.decode()
    return {
      ...sizes,
      pageBytes,
      captureBytes,
      rasterBytes,
      directBytes: (await served()) - pageBytes - captureBytes - rasterBytes,
      canvas: [canvas.width, canvas.height],
      decoded: [image.naturalWidth, image.naturalHeight],
      directJpegBytes: atob(direct.split(',')[1]).length,
      center,
    }
  } finally {
    renderer.dispose()
    report.remove()
    await cleanup()
  }
}
