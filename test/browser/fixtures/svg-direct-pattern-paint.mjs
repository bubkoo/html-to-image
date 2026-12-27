const namespace = 'http://www.w3.org/2000/svg'
const green = [0, 128, 0, 255],
  purple = [128, 0, 128, 255],
  blue = [0, 0, 255, 255],
  magenta = [255, 0, 255, 255]

const directPatternPaintCases = [
  ['painted', undefined],
  ['missed', undefined],
  ['unqualified', undefined],
  ['missed', 'author'],
  ['missed', 'override'],
  ['missed', 'reject'],
  ['missed', 'request'],
  ['missed', undefined, 'blob'],
  ['painted', undefined, 'blob'],
  ['missed', undefined, 'blob', true],
  ['painted', undefined, 'blob', true],
]

// Only substitute the new hit-test observation. The real resource loader,
// node cloning, SVG serialization and image decoding run on every engine.
function simulateProbe(mode) {
  let matches = 0
  const register = ({ target }) => {
    if (target.localName !== 'iframe') return
    const frame = target.contentDocument
    if (!frame?.querySelector('meta[data-svg-style-policy]')) return
    const hit = frame.elementFromPoint.bind(frame)
    frame.elementFromPoint = (x, y) => {
      const solid = frame.querySelector(
        'svg > use[href^="blob:"][href$="#solid"]',
      )
      if (!solid || y !== 3) return hit(x, y)
      matches++
      const tiles = solid.parentElement.children
      return {
        3: mode === 'painted' ? tiles[1] : null,
        9: tiles[2],
        15: null,
        21: mode === 'unqualified' ? tiles[4] : null,
        27: solid,
      }[x]
    }
  }
  document.addEventListener('load', register, true)
  return () => {
    document.removeEventListener('load', register, true)
    return matches
  }
}

async function checkDirectPatternPaint(
  api,
  mode,
  option,
  transport,
  cacheBust,
) {
  const blob = transport === 'blob' ? patternBlob('paint', 'green') : undefined
  const asset =
    blob ||
    (option === 'request'
      ? `/test/browser/svg-paint-url-tokens/${crypto.randomUUID()}/paint.svg?variant=direct-pattern`
      : '/test/browser/fixtures/svg-relative-paint/assets/sprite.svg')
  const root = document.createElement('div')
  root.style.cssText = 'display:block;width:60px;height:20px;background:white'
  const svg = document.createElementNS(namespace, 'svg')
  svg.setAttribute('width', '60')
  svg.setAttribute('height', '20')
  svg.style.display = 'block'
  const local = `direct-local-${Math.random().toString(36).slice(2)}`
  svg.innerHTML = `<defs><pattern id="${local}" patternUnits="userSpaceOnUse" width="20" height="20"><rect width="20" height="20" fill="blue"/></pattern></defs><rect width="20" height="20" fill="url(${asset}#paint) purple"/><rect x="20" width="20" height="20" style="fill:url(${asset}#paint) purple"/><rect x="40" width="20" height="20" fill="url(#${local}) purple"/>`
  root.append(svg)
  document.body.append(root)

  const sourceBefore = root.outerHTML
  const framesBefore = document.getElementsByTagName('iframe').length
  const requests = []
  const reason = new Error('direct pattern override rejected')
  const stop = simulateProbe(mode)
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    cacheBust,
    resources: {
      resolve({ url }) {
        requests.push(url)
        if (option === 'reject') throw reason
        if (option === 'override')
          return new Blob(
            [
              `<svg xmlns="${namespace}"><defs><pattern id="paint" patternUnits="userSpaceOnUse" width="20" height="20"><rect width="20" height="20" fill="magenta"/></pattern></defs></svg>`,
            ],
            { type: 'image/svg+xml' },
          )
        return undefined
      },
    },
    ...(option === 'request'
      ? {
          fetchRequestInit: {
            headers: { 'X-HTML-To-Image-Test': 'direct-pattern' },
          },
        }
      : {}),
    ...(option === 'author'
      ? {
          onClone({ root: copy }) {
            copy.querySelector('svg > rect').style.fill =
              `url(${asset}#paint) orange`
          },
        }
      : {}),
  })
  let capture
  let differentChannels, dimensions, rejection, measured, sourceUnchanged
  try {
    try {
      capture = await renderer.capture(root)
    } catch (error) {
      if (option !== 'reject') throw error
      rejection =
        error.name === 'ResourceResolverError' && error.cause === reason
    }
    if (capture) {
      const image = await capture.toImageData()
      dimensions = [image.width, image.height]
      const expected =
        option === 'override' || option === 'request'
          ? magenta
          : mode === 'missed' && !option
            ? purple
            : green
      const colors = [expected, expected, blue]
      differentChannels = 0
      for (let y = 0; y < image.height; y += 1) {
        for (let x = 0; x < image.width; x += 1) {
          const color = colors[Math.floor(x / 20)]
          for (let channel = 0; channel < 4; channel += 1)
            differentChannels += Number(
              image.data[4 * (y * image.width + x) + channel] !==
                color[channel],
            )
        }
      }
    }
  } finally {
    measured = stop() > 0
    capture?.dispose()
    renderer.dispose()
    sourceUnchanged = root.outerHTML === sourceBefore
    root.remove()
    if (blob) URL.revokeObjectURL(blob)
  }
  return {
    dimensions,
    differentChannels,
    rejection,
    measured,
    sourceUnchanged,
    measurementReleased:
      document.getElementsByTagName('iframe').length === framesBefore,
    usedRequestedAssetOnce:
      requests.length === 1 &&
      requests[0] === new URL(asset, document.baseURI).href,
  }
}

export async function runDirectPatternPaintCases(api) {
  const results = []
  for (let i = 0; i < directPatternPaintCases.length; i += 1) {
    const [mode, option, transport, cacheBust] = directPatternPaintCases[i]
    // eslint-disable-next-line no-await-in-loop
    const result = await checkDirectPatternPaint(
      api,
      mode,
      option,
      transport,
      cacheBust,
    )
    results.push({ mode, option, transport, cacheBust, ...result })
  }
  return results
}

function patternMarkup(id, color) {
  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="20" height="20"><rect width="20" height="20" fill="${color}"/></pattern>`
}

function svgBlob(content) {
  return URL.createObjectURL(
    new Blob([`<svg xmlns="${namespace}">${content}</svg>`], {
      type: 'image/svg+xml',
    }),
  )
}

function patternBlob(id, color) {
  return svgBlob(`<defs>${patternMarkup(id, color)}</defs>`)
}

async function checkHostedPatternPaint(
  api,
  mode,
  transport,
  cacheBust = false,
) {
  const { readNativeSVGFixturePolicy } = await import('./svg-native-styles.mjs')
  const { page } = await readNativeSVGFixturePolicy()
  const base = '/test/browser/fixtures/svg-relative-paint/'
  const httpPaint = new URL(base + 'sprite.svg', document.baseURI).href
  const blobPaint =
    transport === 'blob' ? patternBlob('paint', 'green') : undefined
  const carrier = blobPaint
    ? svgBlob(
        `<defs>${patternMarkup('local', 'blue')}</defs>
        <g id="blob"><rect width="20" height="20" fill="url(${blobPaint}#paint) purple"/></g>
        <g id="http"><rect width="20" height="20" style="fill:url(${httpPaint}#paint) purple"/></g>
        <g id="fragment"><rect width="20" height="20" fill="url(#local) purple"/></g>`,
      )
    : new URL(base + 'assets/sprite.svg', document.baseURI).href
  const fragments = blobPaint
    ? ['blob', 'http', 'fragment']
    : ['absolute-self', 'inherited-explicit-override', 'flat']
  const root = document.createElement('div')
  root.style.cssText = 'display:block;width:60px;height:20px;background:white'
  const svg = document.createElementNS(namespace, 'svg')
  svg.setAttribute('width', '60')
  svg.setAttribute('height', '20')
  svg.style.display = 'block'
  svg.innerHTML =
    (blobPaint ? `<defs>${patternMarkup('local', 'blue')}</defs>` : '') +
    fragments
      .map(
        (id, i) =>
          `<use x="${i * 20}" href="${carrier}#${id}" width="20" height="20"/>`,
      )
      .join('')
  root.append(svg)
  document.body.append(root)

  const sourceBefore = root.outerHTML
  const framesBefore = document.getElementsByTagName('iframe').length
  const requests = []
  const stop = simulateProbe(mode)
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    cacheBust,
    resources: {
      resolve({ url }) {
        requests.push(url)
      },
    },
  })
  let capture
  let differentChannels
  let dimensions
  let measured
  let sourceUnchanged
  try {
    const uses = [...svg.querySelectorAll('use')]
    const deadline = performance.now() + 3000
    while (uses.some((use) => use.getBBox().width !== 20)) {
      if (performance.now() >= deadline)
        throw new Error(
          'Hosted pattern paint SVG geometry did not become ready',
        )
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    capture = await renderer.capture(root)
    const result = await capture.toImageData()
    dimensions = [result.width, result.height]
    const fallback = mode === 'missed' && !page
    const colors = [
      fallback ? purple : green,
      fallback && !cacheBust ? purple : [255, 0, 0, 255],
      blobPaint ? blue : green,
    ]
    differentChannels = result.data.reduce((count, value, index) => {
      const x = Math.floor(index / 4) % result.width
      return count + Number(value !== colors[Math.floor(x / 20)][index % 4])
    }, 0)
  } finally {
    measured = stop() > 0
    capture?.dispose()
    renderer.dispose()
    sourceUnchanged = root.outerHTML === sourceBefore
    root.remove()
    if (blobPaint) {
      URL.revokeObjectURL(carrier)
      URL.revokeObjectURL(blobPaint)
    }
  }
  return {
    mode,
    transport,
    cacheBust,
    dimensions,
    differentChannels,
    measuredAsExpected: measured === !page,
    sourceUnchanged,
    measurementReleased:
      document.getElementsByTagName('iframe').length === framesBefore,
    usedRequestedAssetsOnce: [
      carrier,
      httpPaint,
      ...(blobPaint ? [blobPaint] : []),
    ].every(
      (url) => requests.filter((requested) => requested === url).length === 1,
    ),
    requests,
  }
}

export async function runHostedPatternPaintCases(api) {
  const results = []
  const modes = ['missed', 'painted', 'unqualified']
  for (let i = 0; i < modes.length; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    results.push(await checkHostedPatternPaint(api, modes[i], 'http'))
    // eslint-disable-next-line no-await-in-loop
    results.push(await checkHostedPatternPaint(api, modes[i], 'blob'))
    // eslint-disable-next-line no-await-in-loop
    results.push(await checkHostedPatternPaint(api, modes[i], 'blob', true))
  }
  return results
}
