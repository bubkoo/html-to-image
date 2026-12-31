function check(ok, message) {
  if (!ok) throw new Error(message)
}

// Canvas PNG encoders can emit RGBA even for an opaque surface. Generate
// truecolor (type 2) bytes explicitly. No image decode before the first export.
function chunk(type, bytes) {
  const out = new Uint8Array(bytes.length + 12)
  const view = new DataView(out.buffer)
  view.setUint32(0, bytes.length)
  out.set(new TextEncoder().encode(type), 4)
  out.set(bytes, 8)
  // PNG uses a reflected CRC-32 over the type and payload.
  /* eslint-disable no-bitwise */
  let crc = 0xffffffff
  for (let i = 4; i < out.length - 4; i++) {
    crc ^= out[i]
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  view.setUint32(out.length - 4, ~crc)
  /* eslint-enable no-bitwise */
  return out
}

async function rgbPng(width, seed, rgba, height = 360) {
  const n = rgba ? 4 : 3
  const header = new Uint8Array(13)
  const size = new DataView(header.buffer)
  size.setUint32(0, width)
  size.setUint32(4, height)
  header.set([8, rgba ? 6 : 2], 8)
  const bytes = new Uint8Array((width * n + 1) * height)
  for (let y = 0; y < height; y++) {
    let i = y * (width * n + 1) + 1 // row filter = None
    for (let x = 0; x < width; x++) {
      if (height === 720) {
        // A high-contrast surround outside the expected center crop.
        const inner = x >= 32 && x < width - 32
        bytes[i++] = inner ? 64 : 255
        bytes[i++] = inner ? 128 : 0
        bytes[i++] = inner ? 192 : 0
        continue
      }
      const dx = x - (width - 320) / 2
      const marker = dx >= 0 && dx < 32 && y < 32
      bytes[i++] = marker ? 0 : 40 + (x % 7) * 8
      bytes[i++] = marker ? 0 : 24 + (y % 11) * 6
      bytes[i++] = marker ? 0 : 16 + ((x + y + seed) % 17) * 4
      if (rgba) bytes[i++] = 255
    }
  }
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new CompressionStream('deflate'))
  const packed = new Uint8Array(await new Response(stream).arrayBuffer())
  const blob = new Blob(
    [
      new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', header),
      chunk('IDAT', packed),
      chunk('IEND', new Uint8Array()),
    ],
    { type: 'image/png' },
  )
  const reader = new FileReader()
  return new Promise((resolve, reject) => {
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

// An integer center crop keeps the source texels exact. Painting a lime
// marker on black avoids channel-rounding differences over colored pixels.
function verifyPixels(data, width, seed) {
  let foreground = 0
  for (let y = 0; y < 360; y++) {
    for (let x = 0; x < 320; x++) {
      const sx = x + (width - 320) / 2
      const marker = x < 32 && y < 32
      if (marker) foreground++
      const i = 4 * (320 * y + x)
      if (
        data[i] !== (marker ? 0 : 40 + (sx % 7) * 8) ||
        data[i + 1] !== (marker ? 128 : 24 + (y % 11) * 6) ||
        data[i + 2] !== (marker ? 0 : 16 + ((sx + y + seed) % 17) * 4) ||
        data[i + 3] !== 255
      ) {
        throw new Error(
          'Unexpected RGBA at ' + x + ',' + y + ': ' + data.slice(i, i + 4),
        )
      }
    }
  }
  check(foreground === 1024, 'foreground bounds')
}

function parse(url) {
  const xml = decodeURIComponent(url.slice(url.indexOf(',') + 1))
  const svg = new DOMParser().parseFromString(
    xml,
    'image/svg+xml',
  ).documentElement
  check(
    svg.localName === 'svg' && svg.children.length === 2,
    'expected two layers',
  )
  const [plate, content] = [...svg.children].map((layer) => {
    check(layer.localName === 'foreignObject', 'missing foreignObject')
    return layer.firstElementChild
  })
  check(content.localName === 'body', 'missing body layer')
  return { plate, content }
}

async function readPng(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  check(image.naturalWidth === 320 && image.naturalHeight === 360, 'PNG size')
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 360
  const ctx = canvas.getContext('2d')
  ctx.drawImage(image, 0, 0)
  return ctx.getImageData(0, 0, 320, 360).data
}

// Baseline JFIF, 384 x 360. The left half is black and the right half
// white, aligned with JPEG blocks. Do not decode it before capture.
export const plateJpeg =
  'data:image/jpeg;base64,' +
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB' +
  'AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEB' +
  'AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB' +
  'AQEBAQH/wAARCAFoAYADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAU' +
  'EAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAA' +
  'AAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AJ/4AAAAAAAAAAAAAAAAAAAAAAAL' +
  '/AAAAAAAAAAAAAAAAAAAAAAAAIA4AAAAAAAAAAAAAAAAAAAAAAAL'.repeat(22) +
  '/AAAAAAAAAAAAAAAAAAAAAAAAP/Z'

function verifyJpeg(data) {
  for (let i = 0; i < data.length; i += 4) {
    const x = (i / 4) % 320
    const marker = x < 32 && i < 4 * 320 * 32
    const gray = x < 160 ? 0 : 255
    if (
      data[i] !== gray ||
      data[i + 1] !== (marker ? 128 : gray) ||
      data[i + 2] !== gray ||
      data[i + 3] !== 255
    )
      throw new Error(
        'Unexpected JPEG pixel at ' + i / 4 + ': ' + data.slice(i, i + 4),
      )
  }
}

// The caller supplies a fresh Playwright page with either its real UA or an
// explicitly simulated WebKit context. No engine detection in the oracle.
export const policyCases = [
  'private',
  'png',
  'below',
  'misaligned',
  'filtered',
  'root-clip',
  'limit',
  'left',
  'rgba',
  'opaque',
  'injected',
  'font',
  'handler',
  'explicit',
  'private-error',
  'both-errors',
  'cancel',
  'jpeg',
  'half',
  'half-odd',
  'half-foreground',
  'half-fill',
  'half-error',
]

export async function bodyPlateCase(api, mode = 'small') {
  const seed = ['small', 'other-UA', ...policyCases].indexOf(mode)
  check(seed >= 0, 'unknown mode')
  const half = mode.startsWith('half')
  const width = half
    ? mode === 'half-odd'
      ? 788
      : 784
    : { small: 320, below: 352, misaligned: 358 }[mode] || 356
  const image =
    mode === 'jpeg'
      ? plateJpeg
      : await rgbPng(width, seed, mode === 'rgba', half ? 720 : 360)
  const frame = document.createElement('iframe')
  frame.style.cssText =
    'display:block;position:fixed;top:0;left:0;width:160px;height:90px;border:0'
  const ready = new Promise((resolve, reject) => {
    frame.onload = resolve
    frame.onerror = reject
  })
  frame.srcdoc =
    '<!doctype html><style>html{scrollbar-width:none;overflow:hidden}</style><body></body>'
  const proto = HTMLImageElement.prototype
  const src = Object.getOwnPropertyDescriptor(proto, 'src')
  const controller = new AbortController()
  const reason = new Error('cancelled')
  const draws = []
  let renderer,
    snap,
    original,
    handlers = 0
  const opts = { pixelRatio: 2 }
  if (mode === 'cancel') opts.signal = controller.signal
  if (mode === 'explicit') opts.stabilizationAttempts = 1
  if (mode === 'injected')
    opts.fontEmbedCSS = 'img { display: none !important }'
  if (mode === 'handler')
    opts.onImageErrorHandler = () => {
      handlers++
    }
  const active = [
    'private',
    'jpeg',
    'png',
    'half',
    'half-error',
    'private-error',
    'both-errors',
    'cancel',
  ].includes(mode)
  const fallback = ['private-error', 'half-error', 'both-errors'].includes(mode)
  document.body.append(frame)
  try {
    await ready
    const body = frame.contentDocument.body
    body.style.cssText =
      'width:100%;height:200vh;margin:0;opacity:.5;background:url("' +
      image +
      '") center center/cover repeat'
    if (mode === 'filtered') body.style.filter = 'brightness(0.7)'
    if (mode === 'left') body.style.backgroundPosition = 'left top'
    if (mode === 'opaque') body.style.opacity = '1'
    body.innerHTML =
      '<div><div style="width:16px;height:16px;background:lime"></div></div>'
    if (half && mode !== 'half-foreground') body.replaceChildren()
    if (mode === 'half-fill')
      body.style.borderImage = 'linear-gradient(red, blue) 0 fill / 1'
    if (mode === 'font') {
      frame.contentDocument.styleSheets[0].insertRule(
        '@font-face {font-family:Proof;src:local("Arial")}',
      )
      body.style.fontFamily = 'Proof'
    }
    if (mode === 'root-clip')
      frame.contentDocument.documentElement.style.clipPath = 'inset(8px 0 0)'
    if (mode === 'limit') {
      // Leave room for the original plate but not for an extra data URL.
      body.dataset.pad = ''
      const base = (await api.toSvg(body, opts)).length
      body.dataset.pad = 'a'.repeat(999999 - base)
    }
    const before = body.outerHTML
    check(body.offsetWidth === 160 && body.offsetHeight === 180, 'viewport')
    if (mode !== 'png') {
      renderer = api.createRenderer(opts)
      snap = await renderer.capture(body)
      original = await snap.toSvg()
      if (mode === 'limit') check(original.length === 999999, 'length control')
      const { plate } = parse(original)
      check(
        plate.localName === 'div' &&
          plate.style.backgroundImage.includes(image),
        'public plate',
      )
      check(!plate.ownerDocument.querySelector('img'), 'public IMG')
      if (mode === 'injected')
        check(
          plate.ownerDocument
            .querySelector('style')
            ?.textContent.includes('display'),
          'missing style',
        )
      if (mode === 'font')
        check(
          plate.ownerDocument
            .querySelector('style')
            ?.textContent.includes('@font-face'),
          'missing font style',
        )
      check(body.outerHTML === before, 'capture mutated source')
      body.remove()
      frame.remove()
    }
    Object.defineProperty(proto, 'src', {
      ...src,
      set(value) {
        if (
          typeof value === 'string' &&
          value.startsWith('data:image/svg+xml')
        ) {
          draws.push(value)
          if (mode === 'cancel') {
            queueMicrotask(() => controller.abort(reason))
            return
          }
          if (mode === 'both-errors' || (fallback && value !== original)) {
            queueMicrotask(() => this.dispatchEvent(new Event('error')))
            return
          }
        }
        src.set.call(this, value)
      },
    })
    const context = HTMLCanvasElement.prototype
    const get = context.getContext
    const readback = new WeakSet()
    const paint = CanvasRenderingContext2D.prototype
    const draw = paint.drawImage
    const sampling = []
    if (half) {
      context.getContext = function (...args) {
        const result = get.apply(this, args)
        if (args[1]?.willReadFrequently) readback.add(result)
        return result
      }
      paint.drawImage = function (source, ...args) {
        if (source.src?.startsWith('data:image/svg+xml'))
          sampling.push([readback.has(this), this.imageSmoothingQuality])
        return draw.call(this, source, ...args)
      }
    }
    let error, first, canvas
    try {
      if (mode === 'png') {
        const url = await api.toPng(body, opts)
        check(body.outerHTML === before, 'toPng mutated source')
        first = await readPng(url)
      } else {
        canvas = await snap.toCanvas()
        check(canvas.width === 320 && canvas.height === 360, 'canvas size')
        first = canvas.getContext('2d').getImageData(0, 0, 320, 360).data
      }
    } catch (e) {
      error = e
    } finally {
      if (half) {
        context.getContext = get
        paint.drawImage = draw
      }
    }
    if (mode === 'both-errors')
      check(
        error?.message === 'Image could not be loaded',
        'missing original error',
      )
    else if (mode === 'cancel') check(error === reason, 'wrong abort reason')
    else if (error) throw error
    check(draws.length === (fallback ? 2 : 1), mode + ' load count')
    if (['small', 'private', 'below', 'png'].includes(mode))
      verifyPixels(first, width, seed)
    if (mode === 'jpeg') verifyJpeg(first)
    if (mode === 'half') {
      const rgba = [64, 128, 192, 255]
      const wrong = first.findIndex((value, i) => value !== rgba[i % 4])
      check(wrong < 0, 'half-size center crop at channel ' + wrong)
      check(
        sampling.length === 1 && sampling[0][0] && sampling[0][1] === 'high',
        'half-size sampling',
      )
    }
    if (mode === 'half-error')
      check(
        sampling.length === 1 && !sampling[0][0] && sampling[0][1] !== 'high',
        'fallback changed sampling',
      )
    if (active) {
      const { plate, content } = parse(draws[0])
      check(
        plate.localName === 'img' &&
          plate.namespaceURI === 'http://www.w3.org/1999/xhtml',
        'private host',
      )
      check(
        plate.getAttribute('decoding') === 'sync' &&
          plate.style.backgroundImage.includes(image),
        'private CSS',
      )
      if (original) {
        const publicLayers = parse(original)
        check(
          plate.getAttribute('style') ===
            publicLayers.plate.getAttribute('style'),
          'changed plate CSS',
        )
        check(content.isEqualNode(publicLayers.content), 'changed foreground')
      }
      if (fallback)
        check(draws[1] === original, 'fallback did not use original')
    } else {
      check(draws[0] === original, mode + ' unexpected private source')
    }
    if (snap && !error) {
      const png = await snap.toPng()
      const replay = await readPng(png)
      // Compare the returned copy and the retained bitmap separately
      // from the two independent PNG round trips.
      const retained = (await snap.toImageData()).data
      const nativePng = canvas.toDataURL('image/png')
      const native = await readPng(nativePng)
      const copy = await snap.toCanvas()
      check(
        copy !== canvas && copy.width === 320 && copy.height === 360,
        'replay canvas identity or size',
      )
      const again = copy.getContext('2d').getImageData(0, 0, 320, 360).data
      // The filtered control uses the original SVG. On WebKitGTK its
      // translucent green (179 at alpha 128) decodes as 177 even through
      // the browser's own PNG. Require identical encoded bytes for that
      // control and compare like-for-like channels with no tolerance.
      if (mode === 'filtered') check(png === nativePng, 'filtered PNG bytes')
      const index = first.findIndex((v, i) => {
        if (v !== retained[i] || v !== again[i] || replay[i] !== native[i])
          return true
        if (v === replay[i]) return false
        // The filter surface can also antialias the marker's edges.
        // Only the translucent green channel uses the native PNG reference.
        const filteredGreen =
          mode === 'filtered' &&
          i % 4 === 1 &&
          v > 0 &&
          first[i - 1] === 0 &&
          first[i + 1] === 0 &&
          first[i + 2] > 0 &&
          first[i + 2] < 255
        return !filteredGreen
      })
      if (index >= 0) {
        const pixel = Math.floor(index / 4)
        const rgba = (data) => data.slice(pixel * 4, pixel * 4 + 4).join(',')
        throw new Error(
          mode +
            ' frozen pixel at ' +
            (pixel % 320) +
            ',' +
            Math.floor(pixel / 320) +
            ' canvas=' +
            rgba(first) +
            ' retained=' +
            rgba(retained) +
            ' second canvas=' +
            rgba(again) +
            ' PNG=' +
            rgba(replay) +
            ' native PNG=' +
            rgba(native),
        )
      }
      check((await snap.toSvg()) === original, 'public SVG changed')
      check(draws.length === (fallback ? 2 : 1), 'snapshot rerasterized')
    }
    check(handlers === 0, 'unexpected image error callback')
    return mode
  } finally {
    Object.defineProperty(proto, 'src', src)
    snap?.dispose()
    renderer?.dispose()
    frame.remove()
  }
}
