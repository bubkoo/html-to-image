export async function checkResponsiveExport(
  api,
  exporter,
  { width, height, nativePng },
) {
  const route = '/test/browser/fixtures/responsive-export-route.html'
  const before = JSON.stringify({
    html: document.body.innerHTML,
    scroll: [scrollX, scrollY],
    dimensions: [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ],
  })
  const state = {}
  const png = await exporter(
    (report, options) =>
      api.toPng(report, {
        ...options,
        onClone() {
          state.fontStatusAtClone = report.ownerDocument.fonts.status
        },
      }),
    {
      url: route,
      width,
      height,
      async ready(doc) {
        state.reportAbsentAtLoad = !doc.querySelector('#report')
        const report = await doc.defaultView.reportReady()
        const rect = report.querySelector('#tile').getBoundingClientRect()
        state.tile = [rect.width, rect.height]
        state.viewport = [
          doc.defaultView.innerWidth,
          doc.defaultView.innerHeight,
        ]
        state.dpr = doc.defaultView.devicePixelRatio
        state.asset = report.querySelector('img').currentSrc
        return report
      },
    },
  )
  async function imageData(src) {
    const img = new Image()
    img.src = src
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    return {
      size: [canvas.width, canvas.height],
      // Sample solid interiors clear of text and antialiased edges.
      pixels: [
        [4, 4],
        [4, height * 0.4],
        [width * 0.8, 4],
        [width * 0.8, height * 0.3],
        [width * 0.25 + 8, height * 0.75 + 8],
      ].map(([x, y]) => [
        ...ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data,
      ]),
    }
  }
  const result = await imageData(png)
  const native = await imageData('data:image/png;base64,' + nativePng)
  // Also ensure a never-resolved readiness barrier cannot keep the frame alive.
  const controller = new AbortController()
  let aborted
  try {
    await exporter(api.toPng, {
      url: route,
      width,
      height,
      signal: controller.signal,
      ready() {
        controller.abort(new Error('stop route readiness'))
        return new Promise(() => {})
      },
    })
  } catch (error) {
    aborted = error.message
  }
  // Reject a readiness timeout and discard the frame even if app code stalls.
  let timedOut
  try {
    await exporter(api.toPng, {
      url: route,
      width,
      height,
      timeout: 2000,
      ready: () => new Promise(() => {}),
    })
  } catch (error) {
    timedOut = error.name
  }
  // Reject a root taken from the host and a URL outside the allowed origin.
  const checkFailure = async (url) => {
    try {
      await exporter(api.toPng, {
        url,
        width,
        height,
        ready: () => document.body,
      })
      return 'unexpected success'
    } catch (error) {
      return error.message
    }
  }
  const wrongDocument = await checkFailure(route)
  const disallowed = await checkFailure('data:text/html,report')
  const after = JSON.stringify({
    html: document.body.innerHTML,
    scroll: [scrollX, scrollY],
    dimensions: [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ],
  })
  return {
    result,
    native,
    state,
    aborted,
    timedOut,
    wrongDocument,
    disallowed,
    hostUnchanged: before === after,
  }
}
