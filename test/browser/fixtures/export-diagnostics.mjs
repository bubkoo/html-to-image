const missing = 'diagnostic:missing'
const offline = 'diagnostic:offline'
const region = { x: 1.25, y: 0.5, width: 4, height: 3.25 }

async function checkPosterFailure(api) {
  const video = document.createElement('video')
  video.width = 16
  video.height = 16
  video.poster = 'data:image/png;base64,YnJva2Vu'
  document.body.appendChild(video)
  const warnings = []
  try {
    await api.toPng(video, {
      skipFonts: true,
      onEvent(event) {
        if (event.type === 'warning') warnings.push(event.diagnostic)
      },
    })
  } catch (error) {
    const diagnostic = error.diagnostic
    if (
      !diagnostic ||
      warnings.length !== 1 ||
      diagnostic !== warnings[0] ||
      !Object.isFrozen(diagnostic) ||
      diagnostic.code !== 'resource-error' ||
      diagnostic.resource !== 'data:image/png' ||
      diagnostic.kind !== 'image' ||
      diagnostic.reason !== 'decode' ||
      diagnostic.fallback !== 'reject'
    )
      throw new Error('Expected the original poster decode diagnostic', {
        cause: error,
      })
    return
  } finally {
    video.remove()
  }
  throw new Error('Expected the broken video poster to reject')
}

export async function checkExportDiagnostics(api) {
  await checkPosterFailure(api)
  const source = document.createElement('div')
  source.style.cssText =
    'width:16px;height:12px;background:white;background-image:url(' +
    offline +
    ')'
  const image = document.createElement('img')
  image.style.cssText = 'display:block;width:8px;height:8px'
  image.src = missing
  source.append(image)
  document.body.append(source)
  const original = source.outerHTML
  const fetch = window.fetch
  window.fetch = (input, init) => {
    const url = String(input)
    if (url === missing)
      return Promise.resolve(new Response('', { status: 404 }))
    if (url === offline)
      return Promise.reject(new TypeError('Fixture is offline'))
    return fetch.call(window, input, init)
  }
  const warnings = []
  const outputs = []
  const green =
    '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="green"/></svg>'
  const renderer = api.createRenderer({
    pixelRatio: 2,
    skipFonts: true,
    imagePlaceholder: 'data:image/svg+xml,' + encodeURIComponent(green),
    onEvent(event) {
      if (event.type === 'warning') warnings.push(event.diagnostic)
      if (event.type === 'output') outputs.push(event.output)
    },
  })
  let capture
  try {
    capture = await renderer.capture(source, {
      // The background has no configured placeholder. Exercise omission in a
      // separate capture below so this capture can paint the failed image.
      onClone({ root }) {
        root.style.backgroundImage = 'none'
      },
    })
    const plan = capture.regionRequiresFullRaster
    const beforeOutput = outputs.length
    await capture.toSvg()
    const tile = await capture.toCanvas({ region })
    const pixels = await capture.toImageData()
    const diagnostics = capture.diagnostics
    const background = document.createElement('div')
    background.style.cssText = source.style.cssText
    document.body.append(background)
    try {
      await renderer.toSvg(background, { imagePlaceholder: undefined })
    } finally {
      background.remove()
    }
    return {
      plan,
      beforeOutput,
      outputs,
      diagnostics,
      warnings,
      tileSize: [tile.width, tile.height],
      fullSize: [pixels.width, pixels.height],
      placeholder: Array.from(
        tile.getContext('2d').getImageData(0, 0, 1, 1).data,
      ),
      sourceUnchanged: original === source.outerHTML,
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    window.fetch = fetch
    source.remove()
  }
}

export function verifyExportDiagnostics(result) {
  const { diagnostics, warnings, ...output } = result
  const decisions = (entries) =>
    entries.map(({ message, ...decision }) => {
      if (!message) throw new Error('Resource failure message is missing')
      const { code, resource, kind, reason, status, fallback } = decision
      return { code, resource, kind, reason, status, fallback }
    })
  const actual = {
    ...output,
    diagnostics: decisions(diagnostics),
    warnings: decisions(warnings),
  }
  const expected = {
    plan: true,
    beforeOutput: 0,
    outputs: [
      { kind: 'svg', width: 16, height: 12 },
      {
        kind: 'region',
        width: 9,
        height: 7,
        region: { x: 1.25, y: 0.5, width: 4, height: 3.25 },
        requiresFullRaster: true,
      },
      {
        kind: 'raster',
        width: 32,
        height: 24,
        requestedWidth: 32,
        requestedHeight: 24,
      },
      { kind: 'svg', width: 16, height: 12 },
    ],
    diagnostics: [
      {
        code: 'resource-error',
        resource: 'diagnostic:missing',
        kind: 'image',
        reason: 'http',
        status: 404,
        fallback: 'placeholder',
      },
    ],
    warnings: [
      {
        code: 'resource-error',
        resource: 'diagnostic:missing',
        kind: 'image',
        reason: 'http',
        status: 404,
        fallback: 'placeholder',
      },
      {
        code: 'resource-error',
        resource: 'diagnostic:offline',
        kind: 'image',
        reason: 'network',
        fallback: 'omit',
      },
    ],
    tileSize: [9, 7],
    fullSize: [32, 24],
    placeholder: [0, 128, 0, 255],
    sourceUnchanged: true,
  }
  Object.keys(expected).forEach((key) => {
    if (JSON.stringify(actual[key]) !== JSON.stringify(expected[key]))
      throw new Error(
        key +
          ': ' +
          JSON.stringify(actual[key]) +
          ' !== ' +
          JSON.stringify(expected[key]),
      )
  })
}
