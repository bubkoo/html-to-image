import { createResourceFixture } from './resource-policy.mjs'
import { autoScaleDownPng } from './auto-scale-down-png.mjs'

export const responsiveImageModes = [
  'density',
  'srcset-only',
  'sizes',
  'sizes-auto',
  'sizes-auto-contain',
  'sizes-auto-cover',
  'picture',
  'picture-image-root',
  'picture-fallback',
  'onCloneNode',
  'onClone',
  'picture-filtered',
  'picture-source-change',
  'selected-resource',
  'selected-error',
  'cors',
  'cors-denied',
  'density-none',
  'density-scale-down',
  'clone-fit-none',
  'clone-rule-fit-none',
  'clone-error-fit-none',
]

const pixels = {
  red: [255, 0, 0, 255],
  blue: [0, 0, 255, 255],
  lime: [0, 255, 0, 255],
  green: [0, 128, 0, 255],
  white: [255, 255, 255, 255],
}

function makeColor(color, width, height = width) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.fillStyle = color
  context.fillRect(0, 0, width, height)
  return canvas.toDataURL()
}

function autoPattern(width, height, transparentTail, opaque) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { alpha: !opaque })
  const pixels = context.createImageData(width, height)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4
      pixels.data[index] = (71 * x + 23 * y) % 256
      pixels.data[index + 1] = (29 * x + y * y) % 256
      pixels.data[index + 2] = (x * x + 31 * y) % 256
      pixels.data[index + 3] =
        opaque || (x >= 4 && (!transparentTail || y < 16)) ? 255 : 0
    }
  }
  context.putImageData(pixels, 0, 0)
  return canvas.toDataURL()
}

export async function checkAutoScaleDown(
  { createRenderer },
  mode,
  readNative,
  { resources, signal } = {},
) {
  const small = mode === 'small'
  const http = mode.startsWith('http-')
  const wide = mode === 'wide' || http
  const width = small ? 12 : 41
  const chosen = http
    ? autoScaleDownPng
    : autoPattern(width, small ? 24 : 73, mode === 'transparent-tail', small)
  const session = http ? await createResourceFixture() : undefined
  const cors =
    mode === 'http-cors'
      ? 'allow'
      : mode === 'http-cors-denied'
        ? 'deny'
        : mode === 'http-cors-revoked'
          ? 'revoke'
          : undefined
  let selected = chosen
  if (session) {
    const url = new URL(session.base + 'auto-scale-down.png', location.href)
    if (cors) {
      url.port = String(Number(url.port) + 1)
      url.searchParams.set('cors', cors)
    }
    if (mode === 'http-small' || mode === 'http-missing')
      url.searchParams.set('capture', mode.slice(5))
    selected = url.href
  }
  const fallback = makeColor('red', 4)
  const authored = makeColor('lime', 4)
  const root = document.createElement('div')
  root.id = `auto-scale-down-${mode}`
  root.style.cssText =
    'position:relative;width:48px;height:64px;background-color:white'
  const image = document.createElement('img')
  image.style.cssText =
    'display:block;height:30px;object-fit:scale-down;object-position:0 0;' +
    (wide ? 'width:20.875px' : 'width:20px')
  if (mode === 'padded') image.style.paddingBottom = '1px'
  image.loading = 'lazy'
  image.sizes = 'auto, 1px'
  if (cors === 'allow' || cors === 'revoke') image.crossOrigin = 'anonymous'
  image.srcset = `${selected} ${width}w`
  image.src = fallback
  const loaded = new Promise((resolve, reject) => {
    image.onload = () => {
      if (image.currentSrc === selected) resolve()
    }
    image.onerror = () => reject(new Error('Native auto image did not load'))
  })
  root.append(image)
  document.body.append(root)

  const renderer = createRenderer({
    skipFonts: true,
    pixelRatio: 2,
    resources,
    signal,
    fetchRequestInit: session
      ? { cache: 'no-store', headers: { 'X-HTML-To-Image-Test': 'capture' } }
      : undefined,
    imagePlaceholder: mode === 'http-missing' ? chosen : undefined,
    onClone:
      mode === 'author'
        ? ({ root: copy }) => {
            copy.querySelector('img').src = authored
          }
        : undefined,
  })
  const plainRenderer = createRenderer({ skipFonts: true, pixelRatio: 2 })
  try {
    await loaded
    await image.decode()
    const original = root.outerHTML
    const native = readNative && (await readNative(root.id))
    const capture = await renderer.capture(root)
    let actual, selectedSrc, canCompare, diagnostics
    try {
      actual = await capture.toImageData()
      const svg = await capture.toSvg()
      selectedSrc = new DOMParser()
        .parseFromString(
          decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
          'image/svg+xml',
        )
        .querySelector('img')
        .getAttribute('src')
      canCompare = svg === (await capture.toSvg())
      diagnostics = capture.diagnostics.length
    } finally {
      capture.dispose()
    }
    const unchanged =
      canCompare && image.currentSrc === selected && root.outerHTML === original
    const plain = new Image()
    plain.style.cssText = image.style.cssText
    plain.src = chosen
    image.replaceWith(plain)
    await plain.decode()
    if (readNative) {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      )
    }
    const plainNative = readNative && (await readNative(root.id))
    const control = await plainRenderer.capture(root)
    try {
      const ordinary = await control.toImageData()
      const requests =
        session &&
        (await session.stats()).filter(
          (entry) =>
            entry.action === 'auto-scale-down.png' && entry.method === 'GET',
        )
      return {
        selected:
          selectedSrc === chosen
            ? 'chosen'
            : selectedSrc === authored
              ? 'author'
              : selectedSrc === fallback
                ? 'fallback'
                : 'unknown',
        equalCanvas:
          actual.width === ordinary.width &&
          actual.height === ordinary.height &&
          actual.data.every((value, index) => value === ordinary.data[index]),
        equalNative: native && native === plainNative,
        unchanged,
        ...(requests && {
          diagnostics,
          nativeRequests: requests.filter(({ marker }) => !marker).length,
          captureRequests: requests
            .filter(({ marker }) => marker === 'capture')
            .map(({ variant, status, corsAllowed }) => [
              variant,
              status,
              corsAllowed,
            ]),
        }),
      }
    } finally {
      control.dispose()
    }
  } finally {
    renderer.dispose()
    plainRenderer.dispose()
    root.remove()
    await session?.cleanup()
  }
}

export async function checkResponsiveImage({ createRenderer }, mode) {
  const preserveDensity =
    mode.startsWith('density-') || mode.startsWith('clone-')
  const autoSizes = mode.startsWith('sizes-auto')
  const fit = mode.startsWith('sizes-auto-') ? mode.slice(11) : ''
  const size = preserveDensity ? 60 : 20
  const root = document.createElement('div')
  root.style.cssText = `width:${size}px;height:${size}px`
  const image = document.createElement('img')
  image.style.cssText = `width:${size}px;height:${size}px;display:block;background:white`
  if (mode.startsWith('density-')) image.style.objectFit = mode.slice(8)
  if (fit) image.style.objectFit = fit
  const red = preserveDensity ? makeColor('blue', 20) : makeColor('red', 4)
  const blue = makeColor('blue', preserveDensity ? 40 : 16, fit ? 8 : undefined)
  const lime = makeColor('lime', 16)
  const urls = new Map()
  if (mode.startsWith('selected-')) {
    await Promise.all(
      [red, blue].map(async (src) => {
        const blob = await (await fetch(src)).blob()
        urls.set(src, { url: URL.createObjectURL(blob), blob })
      }),
    )
  }
  const session = mode.startsWith('cors') ? await createResourceFixture() : null
  const src = urls.get(red)?.url || red
  const origin = new URL(location.href)
  origin.port = String(Number(origin.port) + 1)
  const selected = session
    ? new URL(
        session.base + (mode === 'cors' ? 'public-image' : 'image'),
        origin,
      ).href
    : urls.get(blue)?.url || blue
  const choice = mode === 'picture-fallback' ? src : selected
  const loaded = new Promise((resolve, reject) => {
    image.onload = () => {
      if (image.currentSrc === choice) resolve()
    }
    image.onerror = () => reject(new Error('Native image could not be loaded'))
  })
  if (mode !== 'srcset-only') image.src = src
  const picture =
    mode.startsWith('picture') || mode === 'onClone' || preserveDensity
  if (picture) {
    const source = document.createElement('source')
    source.media =
      mode === 'picture-fallback'
        ? '(max-width: 30px)'
        : `(min-width: ${Math.floor(innerWidth / 2)}px)`
    source.srcset = preserveDensity ? `${selected} 2x` : selected
    const container = document.createElement('picture')
    container.append(source, image)
    root.append(container)
  } else {
    if (mode.startsWith('sizes')) {
      image.srcset = `${red} 4w, ${blue} 16w`
      image.sizes = autoSizes ? 'auto, 20px' : '8px'
      if (autoSizes) image.loading = 'lazy'
    } else image.srcset = `${selected} 1x`
    root.append(image)
  }
  const requests = []
  const hooks = []
  const warnings = []
  if (mode === 'clone-error-fit-none') {
    const broken = document.createElement('img')
    broken.src = 'data:image/png;base64,broken'
    root.append(broken)
  }
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    imagePlaceholder: mode === 'cors-denied' ? lime : undefined,
    fetchRequestInit: session
      ? { cache: 'no-store', headers: { 'X-HTML-To-Image-Test': 'capture' } }
      : undefined,
    onEvent(event) {
      if (event.type === 'warning') warnings.push(event.diagnostic.resource)
    },
    onImageErrorHandler:
      mode === 'clone-error-fit-none'
        ? async function () {
            await new Promise((resolve) => setTimeout(resolve, 20))
            this.parentElement.querySelector('picture img').style.objectFit =
              'none'
            this.remove()
          }
        : undefined,
    exclude: mode === 'picture-filtered' ? ['source'] : [],
    onCloneNode(original, copy) {
      if (original !== image) return
      hooks.push('node')
      if (mode !== 'srcset-only' && copy.src !== src)
        throw new Error('Image fallback was changed before onCloneNode')
      if (mode === 'onCloneNode') copy.src = lime
    },
    async onClone({ root: copy }) {
      await Promise.resolve()
      hooks.push('root')
      if (mode === 'onClone') copy.querySelector('img').src = lime
      if (mode === 'clone-fit-none')
        copy.querySelector('img').style.objectFit = 'none'
      if (mode === 'clone-rule-fit-none') {
        const style = copy.ownerDocument.createElement('style')
        style.textContent = 'img { object-fit: none !important }'
        copy.append(style)
      }
      if (mode === 'picture-source-change') {
        const source = copy.querySelector('source')
        source.media = '(max-width: 30px)'
        source.srcset = lime
      }
    },
    resources: {
      resolve({ url }) {
        requests.push(url)
        if (mode === 'selected-error' && url === selected)
          return new Blob(['broken image'], { type: 'image/png' })
        return Array.from(urls.values()).find(
          (resource) => resource.url === url,
        )?.blob
      },
    },
  })
  try {
    document.body.append(root)
    await loaded
    const sourceMarkup = root.outerHTML
    let capture
    try {
      capture = await renderer.capture(
        mode === 'picture-image-root' || mode.startsWith('density-')
          ? image
          : root,
      )
    } catch (error) {
      if (
        mode !== 'selected-error' ||
        error.message !== 'Image could not be loaded'
      )
        throw error
      if (
        requests.length !== 1 ||
        requests[0] !== selected ||
        root.outerHTML !== sourceMarkup ||
        image.currentSrc !== choice
      )
        throw new Error(
          'Selected image failure used the wrong resource or edited the source',
          { cause: error },
        )
      return true
    }
    try {
      if (mode === 'selected-error')
        throw new Error('Broken selected image succeeded')
      const { width, height, data } = await capture.toImageData()
      const expected = [
        'onCloneNode',
        'onClone',
        'picture-source-change',
        'cors-denied',
      ].includes(mode)
        ? pixels.lime
        : ['picture-fallback', 'picture-filtered'].includes(mode)
          ? pixels.red
          : mode === 'cors'
            ? pixels.green
            : pixels.blue
      if (
        width !== size ||
        height !== size ||
        !data.every((channel, index) => {
          const x = Math.floor(index / 4) % size
          const y = Math.floor(index / (4 * size))
          const outside =
            (preserveDensity && (x < 20 || x >= 40 || y < 20 || y >= 40)) ||
            (fit === 'contain' && (y < 5 || y >= 15))
          return channel === (outside ? pixels.white : expected)[index % 4]
        })
      ) {
        throw new Error(
          `${mode} exported ${data.slice(0, 4)}, expected ${expected}`,
        )
      }
      if (image.currentSrc !== choice || root.outerHTML !== sourceMarkup)
        throw new Error('Capture modified the original image selection')
      if (hooks.join(',') !== 'node,root')
        throw new Error('Image clone hooks ran out of order')
      if (
        mode.startsWith('selected-') || session
          ? requests.length !== 1 || requests[0] !== selected
          : requests.length !== 0
      ) {
        throw new Error(`Capture requested unexpected resources: ${requests}`)
      }
      if (mode === 'cors-denied' && warnings.join(',') !== selected)
        throw new Error('Denied image did not report a resource warning')
      if (mode === 'cors') {
        const stats = await session.stats()
        const requests = stats.filter(
          ({ action, method, marker }) =>
            action === 'public-image' &&
            method === 'GET' &&
            marker === 'capture',
        )
        if (requests.length !== 1)
          throw new Error(
            `Expected one selected HTTP fetch: ${requests.length}`,
          )
      }
      return true
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    root.remove()
    urls.forEach(({ url }) => URL.revokeObjectURL(url))
    await session?.cleanup()
  }
}
