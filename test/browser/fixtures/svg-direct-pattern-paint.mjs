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

async function checkDirectPatternPaint(api, mode, option) {
  const asset =
    option === 'request'
      ? `/test/browser/svg-paint-url-tokens/${crypto.randomUUID()}/paint.svg?variant=direct-pattern`
      : '/test/browser/fixtures/svg-relative-paint/assets/sprite.svg'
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
    const [mode, option] = directPatternPaintCases[i]
    // eslint-disable-next-line no-await-in-loop
    const result = await checkDirectPatternPaint(api, mode, option)
    results.push({ mode, option, ...result })
  }
  return results
}
