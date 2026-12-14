const ns = 'http://www.w3.org/2000/svg'
export const svgPaintURLTokenCases = [
  'plain-attribute',
  'quoted-attribute',
  'quoted-inline',
  'escaped-inline',
  'case-function',
  'variable',
  'fallback',
  'important',
  'query-literal',
  'query-percent-encoded',
  'fragment-bytes',
  'fragment-document-encoding',
]
const fragmentCases = [
  ['mixed-%C3%A9%FF', ['mixed-Ã©ÿ', 'mixed-é�', 'mixed-%C3%A9%FF']],
  ['valid-%C3%A9%25', ['valid-é%', 'valid-%C3%A9%', 'valid-%C3%A9%25']],
  ['truncated-%E2%82%2F', ['truncated-â\u0082/', 'truncated-�/', 'truncated-%E2%82/']],
  ['accent-é%25', ['accent-é%', 'accent-%C3%A9%', 'accent-é%25']],
]
const fragmentColors = ['#2238ca', '#d21872', '#009e22']
function byteFragmentDefinitions() {
  return fragmentCases
    .flatMap(([, ids]) =>
      ids.map(
        (id, index) =>
          `<rect id="shape-${id}" width="20" height="20" fill="${fragmentColors[index]}"/>` +
          `<pattern id="paint-${id}" patternUnits="userSpaceOnUse" width="20" height="20"><rect width="20" height="20" fill="${fragmentColors[index]}"/></pattern>`,
      ),
    )
    .join('')
}
export function byteFragmentSprite() {
  return (
    `<svg xmlns="${ns}"><defs>${byteFragmentDefinitions()}</defs>` +
    fragmentCases
      .map(
        ([fragment], index) =>
          `<rect id="pattern-${index}" width="20" height="20" fill="url(#paint-${fragment})"/>`,
      )
      .join('') +
    '</svg>'
  )
}
const difference = (a, b) => {
  if (a.width !== b.width || a.height !== b.height)
    throw new Error('Native and capture dimensions differ')
  return a.data.reduce(
    (count, value, index) => count + (value !== b.data[index]),
    0,
  )
}
const png = (image) => {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d').putImageData(image, 0, 0)
  return canvas.toDataURL('image/png').split(',')[1]
}
export async function checkSVGPaintURLTokens(api, mode, readNative, record) {
  if (!svgPaintURLTokenCases.includes(mode))
    throw new Error('Unknown token case')
  if (mode === 'fragment-bytes')
    return checkSVGFragmentBytes(api, readNative, record)
  if (mode === 'fragment-document-encoding')
    return checkLegacyFragmentBytes(api, readNative, record)
  const query = mode.startsWith('query-')
  const nonce = crypto.randomUUID()
  const root = document.createElement('div')
  root.id = 'paint-tokens-' + nonce
  root.style.cssText = `display:flex;width:${query ? 60 : 40}px;height:20px;background:white`
  const definitions = document.createElementNS(ns, 'svg')
  definitions.setAttribute('width', '0')
  definitions.setAttribute('height', '0')
  definitions.style.cssText = 'position:absolute;overflow:hidden'
  const id = `paint${['plain-attribute', 'case-function'].includes(mode) ? '' : '(a)'}-${nonce}`
  definitions.innerHTML = `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="20" height="20"><rect width="20" height="20" fill="blue"/></pattern></defs>`
  const uses = [],
    expectedURLs = []
  const addSVG = () => {
    const svg = document.createElementNS(ns, 'svg')
    svg.setAttribute('width', '20')
    svg.setAttribute('height', '20')
    svg.style.flex = 'none'
    root.append(svg)
    return svg
  }
  if (query) {
    const base = new URL(
      `/test/browser/svg-paint-url-tokens/${nonce}/paint.svg`,
      location.href,
    )
    ;['red', 'blue'].forEach((color) => {
      const url =
        base.href +
        '?variant=' +
        (mode === 'query-literal' ? `(${color})` : `%28${color}%29`)
      const use = document.createElementNS(ns, 'use')
      use.setAttribute('href', url + '#icon')
      use.setAttribute('width', '20')
      use.setAttribute('height', '20')
      addSVG().append(use)
      expectedURLs.push(url)
      uses.push(use)
    })
  } else {
    const rect = document.createElementNS(ns, 'rect')
    rect.setAttribute('width', '20')
    rect.setAttribute('height', '20')
    rect.id = 'paint-shape-' + nonce
    const value = `url("#${mode === 'fallback' ? 'missing(a)-' + nonce : id}") purple`
    if (['quoted-inline', 'escaped-inline', 'important'].includes(mode)) {
      const fill =
        mode === 'escaped-inline'
          ? String.raw`url("#paint\28 a\29 -${nonce}") purple`
          : value
      rect.style.setProperty(
        'fill',
        fill,
        mode === 'important' ? 'important' : '',
      )
    } else if (mode === 'variable') {
      root.style.setProperty('--paint', `url("#${id}")`)
      rect.style.fill = 'var(--paint) purple'
    } else
      rect.setAttribute(
        'fill',
        mode === 'case-function' ? value.replace('url(', 'URL(') : value,
      )
    if (mode === 'important') {
      const style = document.createElement('style')
      style.textContent = `#${rect.id}{fill:red!important}`
      root.append(style)
    }
    addSVG().append(rect)
  }
  const control = document.createElement('div')
  control.style.cssText = 'flex:none;width:20px;height:20px;background:yellow'
  root.append(control)
  document.body.append(definitions, root)
  const requests = []
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve: (request) => {
        requests.push(request)
      },
    },
  })
  let capture
  try {
    const deadline = performance.now() + 5000
    while (
      uses.some((use) => use.getBBox().width !== 20) &&
      performance.now() < deadline
    )
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => setTimeout(resolve, 0))
    if (uses.some((use) => use.getBBox().width !== 20))
      throw new Error('Native query use geometry did not become ready')
    // Existing SVG native fixture readiness protocol; not a capture retry.
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    )
    const markup = () => definitions.outerHTML + root.outerHTML
    const sourceBefore = markup()
    const native = await readNative(root.id)
    const expected = new ImageData(query ? 60 : 40, 20)
    for (let y = 0; y < 20; y += 1)
      for (let x = 0; x < expected.width; x += 1) {
        const color =
          x >= expected.width - 20
            ? [255, 255, 0, 255]
            : query && x < 20
              ? [255, 0, 0, 255]
              : mode === 'fallback'
                ? [128, 0, 128, 255]
                : [0, 0, 255, 255]
        expected.data.set(color, (y * expected.width + x) * 4)
      }
    const referenceDifferentChannels = difference(native, expected)
    capture = await renderer.capture(root)
    const actual = await capture.toImageData()
    const svg = decodeURIComponent(await capture.toSvg())
    const after = await readNative(root.id)
    const sourceUnchanged =
      markup() === sourceBefore && difference(native, after) === 0
    const nativeDifferentChannels = difference(native, actual)
    const queryIdentitiesPreserved = expectedURLs.every((url) =>
      requests.some((request) => request.url === url),
    )
    await record?.({
      kind: 'svg-paint-url-tokens-' + mode,
      mode,
      sourceBefore,
      sourceAfter: markup(),
      sourceUnchanged,
      expectedURLs,
      requests,
      queryIdentitiesPreserved,
      referenceDifferentChannels,
      nativeDifferentChannels,
      native: png(native),
      capture: png(actual),
      authored: png(expected),
      frozenSVG: svg,
      diagnostics: capture.diagnostics,
    })
    if (!sourceUnchanged)
      throw new Error('Token capture changed its native source')
    if (referenceDifferentChannels)
      throw new Error(
        'Native token positive/fallback reference differs: ' +
          referenceDifferentChannels,
      )
    if (nativeDifferentChannels)
      throw new Error(
        mode + ' native/capture differs: ' + nativeDifferentChannels,
      )
    if (!queryIdentitiesPreserved)
      throw new Error('Distinct query resource identities were not retained')
    if (mode === 'important' && !/fill:[^;]+!important/.test(svg))
      throw new Error('Paint priority was not retained')
    return { sourceUnchanged, fullPixelMatch: true, queryIdentitiesPreserved }
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
    definitions.remove()
  }
}

async function checkSVGFragmentBytes(api, readNative, record) {
  const nonce = crypto.randomUUID()
  const url = new URL(
    `/test/browser/svg-paint-url-tokens/${nonce}/paint.svg?variant=fragment-bytes`,
    location.href,
  ).href
  const root = document.createElement('div')
  root.id = 'fragment-bytes-' + nonce
  root.style.cssText = 'display:block;width:80px;height:80px;background:white'
  const defs = document.createElementNS(ns, 'svg')
  defs.setAttribute('width', '0')
  defs.setAttribute('height', '0')
  defs.style.position = 'absolute'
  defs.innerHTML = `<defs>${byteFragmentDefinitions()}</defs>`
  const scene = document.createElementNS(ns, 'svg')
  scene.setAttribute('width', '80')
  scene.setAttribute('height', '80')
  scene.style.display = 'block'
  scene.innerHTML = fragmentCases
    .map(
      ([fragment], index) =>
        `<use class="external" href="${url}#shape-${fragment}" x="${index * 20}"/>` +
        `<use href="#shape-${fragment}" x="${index * 20}" y="20"/>` +
        `<rect x="${index * 20}" y="40" width="20" height="20" fill="url(#paint-${fragment})"/>` +
        `<use class="external" href="${url}#pattern-${index}" x="${index * 20}" y="60"/>`,
    )
    .join('')
  root.append(scene)
  document.body.append(defs, root)
  try {
    return await checkByteFragmentRaster(
      api,
      'fragment-bytes',
      root,
      root.id,
      () => defs.outerHTML + root.outerHTML,
      url,
      readNative,
      record,
    )
  } finally {
    root.remove()
    defs.remove()
  }
}

async function checkLegacyFragmentBytes(api, readNative, record) {
  const url = new URL(
    `/test/browser/svg-paint-url-tokens/${crypto.randomUUID()}/paint.svg?variant=fragment-charset-page`,
    location.href,
  )
  const frame = document.createElement('iframe')
  frame.id = 'legacy-fragments-' + crypto.randomUUID()
  frame.style.cssText = 'display:block;width:40px;height:20px;border:0'
  const loaded = new Promise((resolve) =>
    frame.addEventListener('load', resolve, { once: true }),
  )
  frame.src = url.href
  document.body.append(frame)
  try {
    await loaded
    const doc = frame.contentDocument
    const root = doc?.getElementById('legacy-fragment-root')
    if (!root || doc.characterSet !== 'windows-1252')
      throw new Error('Legacy fragment document encoding did not load')
    url.searchParams.set('variant', 'fragment-charset-asset')
    return await checkByteFragmentRaster(
      api,
      'fragment-document-encoding',
      root,
      frame.id,
      () => root.outerHTML,
      url.href,
      readNative,
      record,
    )
  } finally {
    frame.remove()
  }
}

async function checkByteFragmentRaster(
  api,
  mode,
  root,
  screenshotId,
  markup,
  url,
  readNative,
  record,
) {
  const requests = []
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve: (request) => {
        requests.push(request.url)
      },
    },
  })
  try {
    const uses = Array.from(root.querySelectorAll('use.external'))
    const ready = () => uses.every((use) => use.getBBox().width === 20)
    const deadline = performance.now() + 5000
    while (!ready() && performance.now() < deadline) {
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    if (!ready())
      throw new Error('Native byte fragment references did not load')
    const before = markup()
    const native = await readNative(screenshotId)
    const actual = await renderer.toImageData(root)
    const after = await readNative(screenshotId)
    for (let y = 10; y < native.height; y += 20) {
      for (let x = 10; x < native.width; x += 20) {
        const offset = (y * native.width + x) * 4
        if (
          native.data
            .slice(offset, offset + 3)
            .every((channel) => channel === 255)
        )
          throw new Error('Native byte fragment control did not paint')
      }
    }
    const nativeDifferentChannels = difference(native, actual)
    const sourceUnchanged =
      before === markup() && difference(native, after) === 0
    const queryIdentitiesPreserved =
      requests.length === 1 && requests[0] === url
    await record?.({
      mode,
      nativeDifferentChannels,
      sourceUnchanged,
      queryIdentitiesPreserved,
      native: png(native),
      capture: png(actual),
    })
    if (nativeDifferentChannels)
      throw new Error(
        'Byte fragment native/capture differs: ' + nativeDifferentChannels,
      )
    return { sourceUnchanged, fullPixelMatch: true, queryIdentitiesPreserved }
  } finally {
    renderer.dispose()
  }
}
