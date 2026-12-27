import { httpAutoNonePngs } from './auto-none-http-images.mjs'
import { createResourceFixture } from './resource-policy.mjs'
import { autoScaleDownPng } from './auto-scale-down-png.mjs'

export const responsiveImageModes = [
  'density',
  'srcset-only',
  'srcset-root-handler',
  'srcset-root-recovery',
  'srcset-root-fallback',
  'srcset-root-fallback-recovery',
  'srcset-nested-handler',
  'srcset-nested-recovery',
  'srcset-nested-fallback',
  'srcset-nested-fallback-recovery',
  'srcset-nested-form',
  'srcset-root-data',
  'srcset-root-cache-bust',
  'srcset-nested-broken-fallback',
  'srcset-root-child-img',
  'srcset-sibling-img',
  'srcset-sibling-image',
  'srcset-sibling-feImage',
  'recovery-before-embed',
  'recovery-after-embed',
  'recovery-before-child',
  'recovery-unchanged',
  'recovery-mixed',
  'recovery-density',
  'recovery-invalid',
  'recovery-fragment',
  'recovery-failed-fallback',
  'recovery-placeholder',
  'recovery-newer',
  'recovery-src-before',
  'recovery-src-child',
  'recovery-src-after',
  'recovery-src-responsive',
  'recovery-src-invalid',
  'recovery-src-newer',
  'recovery-src-failed',
  'recovery-src-placeholder',
  'recovery-src-both',
  'recovery-src-resolver',
  'recovery-src-external',
  'recovery-src-picture',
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
  'cors-recovery',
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
      diagnostics = capture.diagnostics.map(
        ({ resource, message, ...details }) => details,
      )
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

const autoNonePngs = {
  solid: httpAutoNonePngs.solid,
  tall: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACkAAABJCAIAAAAv9pj7AAAAcklEQVR4nO3NQRGAQAADsaMakIZ1/PBgaqH72RjIdT/vgYSKjzchyPrz3gtwlvdegLO89wKc5b0X4CzvvQBnee8FOMt7L8BZ3nsBzvLeC3CW916As7z3ApzlvRfgLO+9AGd57wU4y3svwFneewHO8j5zHwFzAc87vsolAAAAAElFTkSuQmCC',
  alpha:
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACkAAAApCAYAAACoYAD2AAAAaUlEQVR4nNXOMRGAMADAwDQa6gI7yMQOLvBQDgdskF+yZsz9XPzUdWzjqQRIgARIgARIgARIgARIgARIgARIgARIgARIgARIgARIgARIgARIgARIgARIgARIgARIgARIgARIgAT49cAbN/LGBFKMB02kAAAAAElFTkSuQmCC',
  'transparent-key':
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACkAAAApCAIAAAAnApehAAAABnRSTlMA/wAAAP+JwC+QAAAAV0lEQVR4nO3NQQGEAAACQSSDKcxzMa+OKSzhCyMsH6bAHOfvFu75X5KsHu/GmS8/u3kunLGb58IZu3kunLGb58IZu3kunLGb58IZu3kunLGb58IZu4V7Ad7CA1DAsBgKAAAAAElFTkSuQmCC',
  animation:
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACkAAAApCAIAAAAnApehAAAACGFjVEwAAAACAAAAAPONk3AAAAAaZmNUTAAAAAAAAAApAAAAKQAAAAAAAAAAAHgD6AAAfgeAxgAAAE9JREFUeJztzUERgEAAA7GjGpCGdfzwYGqh+9kYyHU/74GEio83Icj6894LcJb3XoCzvPcCnOW9F+As770AZ3nvBTjLey/AWd57Ac7yPnMf194Bj1f9QxQAAAAaZmNUTAAAAAEAAAApAAAAKQAAAAAAAAAAAHgD6AAA5XRqEgAAAFRmZEFUAAAAAnic7c0xEYBAAAPBJy068C8DWxRMLOSaWwN73e9zIKHi400Isv689wKc5b0X4CzvvQBnee8FOMt7L8BZ3nsBzvLeC3CW916As7zP3AdqngFJKobcqwAAAABJRU5ErkJggg==',
  orientation:
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACkAAAApCAIAAAAnApehAAAAGmVYSWZNTQAqAAAACAABARIAAwAAAAEABgAAAAAAANZnS2kAAABPSURBVHic7c1BEYBAAAOxoxqQhnX88GBqofvZGMh1P++BhIqPNyHI+vPeC3CW916As7z3ApzlvRfgLO+9AGd57wU4y3svwFneewHO8j5zH9feAY9X/UMUAAAAAElFTkSuQmCC',
  oversized: httpAutoNonePngs.tall,
}

export const autoNoneCases = [
  { mode: 'short', width: 20.125 },
  { mode: 'wide', width: 20.875 },
  { mode: 'tall', width: 20.875 },
  { mode: 'resized', width: 20.125 },
  { mode: 'alpha' },
  { mode: 'transparent-key' },
  { mode: 'animation' },
  { mode: 'orientation' },
  { mode: 'oversized' },
  { mode: 'different-width' },
  { mode: 'stylesheet' },
  { mode: 'author' },
  { mode: 'http-solid', width: 20.125 },
  { mode: 'http-resized', width: 20.125 },
  { mode: 'http-narrow' },
  { mode: 'http-transparent' },
  { mode: 'http-tall' },
  { mode: 'http-svg' },
  { mode: 'http-reload', width: 20.125 },
  { mode: 'http-texture', width: 20.875 },
  { mode: 'http-texture-reload', width: 20.875 },
  { mode: 'http-texture-down', width: 20.125 },
  { mode: 'http-texture-down-strong', width: 15.625 },
  { mode: 'http-texture-down-reload', width: 20.125 },
  {
    mode: 'http-texture-down-offset',
    width: 20,
    position: '2px 0px',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-clip',
    width: 20.125,
    height: 11,
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-negative',
    width: 15.5,
    height: 7.5,
    position: '-1.5px -2.5px',
    nativeVariant: 'textureChanged',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-percent-aligned',
    width: 15.5,
    height: 7.5,
    position: '-1.5px 31.25%',
    nativeVariant: 'textureChanged',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-position-px-below',
    width: 20.125,
    height: 18.046875,
    position: '0px 0.2499996px',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-position-px-above',
    width: 20.125,
    height: 18.046875,
    position: '0px 0.25000039px',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-position-percent-below',
    width: 20.125,
    height: 36.125,
    position: '0px 4.68749952%',
    positionInStylesheet: true,
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-position-percent-above',
    width: 20.125,
    height: 36.125,
    position: '0px 4.68750048%',
    positionInStylesheet: true,
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-fractional-aligned',
    width: 20.125,
    height: 3.078125,
    position: '0px -4px',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-fractional-rect',
    width: 15.125,
    height: 13.203125,
    position: '0px -4px',
    rasterWidth: 31,
    nativeVariant: 'textureRect',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-fractional',
    width: 20.125,
    height: 3.078125,
    position: '25% 25%',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-fractional-negative',
    width: 20.125,
    height: 3.078125,
    position: '0px -4.265625px',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-fractional-rect-positive',
    width: 15.125,
    height: 13.203125,
    position: '0px 0.515625px',
    rasterWidth: 31,
    nativeVariant: 'textureRect',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-fractional-rect-percent',
    width: 15.125,
    height: 13.203125,
    position: '25% 25%',
    rasterWidth: 31,
    nativeVariant: 'textureRect',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-fractional-horizontal',
    width: 20.125,
    height: 3.078125,
    position: '0.515625px -4px',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-fractional-rect-both',
    width: 15.125,
    height: 13.203125,
    position: '-0.515625px 25%',
    rasterWidth: 31,
    nativeVariant: 'textureRect',
    deviceGrid: true,
  },
  {
    mode: 'http-texture-down-fractional-horizontal-off-layout',
    width: 20.125,
    height: 3.078125,
    position: '0.51171875px -4px',
    deviceGrid: false,
  },
  {
    mode: 'http-texture-down-outside',
    width: 20,
    position: '-20px 0px',
    deviceGrid: false,
  },
]

export async function checkAutoNone(
  { createRenderer },
  mode,
  readNative,
  { resources } = {},
) {
  const {
    width = 20.125,
    height = 60,
    position = '0px 0px',
    positionInStylesheet,
    nativeVariant,
    deviceGrid,
    rasterWidth = 41,
  } = autoNoneCases.find((entry) => entry.mode === mode) || {}
  const texture = mode.startsWith('http-texture')
  const request = texture
    ? nativeVariant === 'textureRect'
      ? nativeVariant
      : 'texture'
    : mode.startsWith('http-') && mode.slice(5)
  const session = request ? await createResourceFixture() : undefined
  const reload = mode.endsWith('-reload')
  const chosen = texture
    ? httpAutoNonePngs[reload ? 'textureChanged' : nativeVariant || 'texture']
    : reload
      ? httpAutoNonePngs.changed
      : autoNonePngs[mode] || autoNonePngs.solid
  const url = session
    ? new URL(
        session.base + 'auto-none-image?variant=' + request,
        location.href,
      ).href
    : chosen
  const fallback = makeColor('red', 41)
  const authored = makeColor('lime', 41)
  const root = document.createElement('div')
  root.id = 'auto-none-' + mode
  root.style.cssText =
    'position:relative;width:48px;height:64px;background-color:white'
  const image = document.createElement('img')
  image.style.cssText = `display:block;width:${width}px;height:${height}px;object-fit:none`
  let positionRules
  if (positionInStylesheet) {
    positionRules = document.createElement('style')
    positionRules.textContent = `#${root.id} > img { object-position: ${position} }`
    document.head.append(positionRules)
  } else {
    image.style.objectPosition = position
  }
  if (nativeVariant === 'textureChanged') await session.color('green')
  image.loading = 'lazy'
  image.sizes = 'auto, 1px'
  image.srcset = `${url} ${mode === 'different-width' ? 43 : rasterWidth}w`
  image.src = fallback
  const loaded = new Promise((resolve, reject) => {
    image.onload = () => {
      if (image.currentSrc === url) resolve()
    }
    image.onerror = () =>
      reject(new Error('Native auto-size image did not load'))
  })
  if (mode === 'stylesheet') {
    const style = document.createElement('style')
    style.textContent = 'img{object-position:0px 0px}'
    root.append(style)
  }
  root.append(image)
  document.body.append(root)
  const renderer = createRenderer({
    skipFonts: true,
    pixelRatio: 2,
    resources,
    onClone:
      mode === 'author'
        ? ({ root: copy }) => {
            copy.querySelector('img').src = authored
          }
        : undefined,
  })
  try {
    await loaded
    await image.decode()
    let native
    if (readNative && !reload) {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      )
      const screenshot = new Image()
      screenshot.src = 'data:image/png;base64,' + (await readNative(root.id))
      await screenshot.decode()
      const canvas = document.createElement('canvas')
      canvas.width = screenshot.naturalWidth
      canvas.height = screenshot.naturalHeight
      const context = canvas.getContext('2d')
      context.drawImage(screenshot, 0, 0)
      native = context.getImageData(0, 0, canvas.width, canvas.height)
      if (!texture && native.data.slice(0, 4).join(',') !== '20,84,213,255')
        throw new Error(
          'Expected the decoded blue image in the native screenshot',
        )
    }
    // The visible bitmap fits both boxes. Resizing in the capture task
    // preserves its old intrinsic width until the next rendered frame.
    if (reload) await session.color('green')
    if (mode === 'resized' || mode === 'http-resized')
      image.style.width = '20.875px'
    const original = root.outerHTML
    const capture = await renderer.capture(root)
    const draw = CanvasRenderingContext2D.prototype.drawImage
    try {
      const svg = await capture.toSvg()
      const copy = new DOMParser()
        .parseFromString(
          decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
          'image/svg+xml',
        )
        .querySelector('img')
      const srcset = copy.getAttribute('srcset')
      const selected =
        !copy.hasAttribute('src') && srcset?.startsWith(chosen + ' ')
      const src = copy.getAttribute('src')
      let deviceGridReadback
      if (deviceGrid !== undefined) {
        CanvasRenderingContext2D.prototype.drawImage = function (...args) {
          const input = args[0]
          if (
            input instanceof HTMLImageElement &&
            input.src.startsWith('data:image/svg+xml') &&
            input.src.includes(root.id)
          )
            deviceGridReadback = decodeURIComponent(input.src).includes(
              ';hti-device-grid=1;',
            )
          return Reflect.apply(draw, this, args)
        }
      }
      const actual = await capture.toImageData()
      const nativeDifferentChannels =
        native &&
        actual.width === native.width &&
        actual.height === native.height
          ? actual.data.reduce(
              (sum, value, index) => sum + Number(value !== native.data[index]),
              0,
            )
          : undefined
      const requests =
        session &&
        (await session.stats()).filter(
          (entry) => entry.action === 'auto-none-image',
        )
      return {
        selected: selected
          ? 'chosen'
          : src === fallback
            ? 'fallback'
            : src === authored
              ? 'author'
              : 'unexpected',
        density: selected
          ? Number(srcset.slice(chosen.length + 1, -1))
          : undefined,
        sourceUnchanged:
          root.outerHTML === original && image.currentSrc === url,
        nativeDifferentChannels,
        ...(deviceGrid !== undefined && {
          deviceGridReadback,
          frozenUnchanged: (await capture.toSvg()) === svg,
        }),
        ...(requests && {
          requests: {
            native: requests
              .filter(({ destination }) => destination === 'image')
              .map(({ variant, credential }) => [variant, credential]),
            capture: requests
              .filter(({ destination }) => destination !== 'image')
              .map(({ variant, credential }) => [variant, credential]),
          },
        }),
      }
    } finally {
      if (deviceGrid !== undefined)
        CanvasRenderingContext2D.prototype.drawImage = draw
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    root.remove()
    positionRules?.remove()
    await session?.cleanup()
  }
}

async function checkSrcsetRecovery({ createRenderer }, mode) {
  const broken = mode.endsWith('-recovery')
  const child = mode === 'srcset-root-child-img'
  const otherTag =
    (child || mode.startsWith('srcset-sibling-')) && mode.split('-').pop()
  const cacheBust = mode === 'srcset-root-cache-bust'
  const inline = mode === 'srcset-root-data'
  const form = mode === 'srcset-nested-form'
  const image = new Image()
  image.style.cssText = 'display:block;width:16px;height:16px'
  const blob = await (await fetch(makeColor('blue', 16))).blob()
  const url = URL.createObjectURL(blob)
  const selected = inline ? makeColor('blue', 16) : url
  image.srcset = selected + ' 1x'
  if (mode === 'srcset-nested-broken-fallback')
    image.src = 'data:image/png;base64,broken'
  else if (mode.includes('-fallback') || inline || cacheBust || child)
    image.src = makeColor('red', 16)
  const root = mode.startsWith('srcset-root-')
    ? image
    : document.createElement(form ? 'form' : 'div')
  if (root !== image) {
    root.style.cssText = 'width:16px;height:16px'
    root.append(image)
  }
  const requests = []
  let errors = 0
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    cacheBust,
    resources: {
      resolve({ url, kind }) {
        requests.push([url, kind])
        if (broken) return new Blob(['broken'], { type: 'image/png' })
        return undefined
      },
    },
    onClone({ root: copy }) {
      if (form) {
        const field = copy.ownerDocument.createElement('input')
        field.name = 'querySelectorAll'
        field.type = 'hidden'
        copy.append(field)
      }
      if (!otherTag) return
      const doc = copy.ownerDocument
      const other =
        otherTag === 'img'
          ? doc.createElement('img')
          : doc.createElementNS('http://www.w3.org/2000/svg', otherTag)
      other.setAttribute(
        otherTag === 'img' ? 'src' : 'href',
        'data:image/png;base64,broken',
      )
      copy.prepend(other)
    },
    async onImageErrorHandler() {
      errors += 1
      if (this === image || this.isConnected)
        throw new Error('Expected recovery on the detached image')
      if (otherTag) {
        if (this.localName !== otherTag) throw new Error('Unexpected recovery')
        const target = child
          ? this.parentElement
          : this.parentElement.querySelector('img:last-child')
        this.remove()
        await Promise.resolve()
        target.srcset = makeColor('lime', 16) + ' 1x'
        return
      }
      await Promise.resolve()
      this.src = makeColor('lime', 16)
    },
  })
  let capture
  try {
    document.body.append(root)
    await image.decode()
    const before = root.outerHTML
    capture = await renderer.capture(root)
    const svg = await capture.toSvg()
    if (image.currentSrc !== selected || root.outerHTML !== before)
      throw new Error('Capture changed the responsive source')
    root.remove()
    URL.revokeObjectURL(url)
    const { data, width, height } = await capture.toImageData()
    const expected = broken || otherTag ? pixels.lime : pixels.blue
    if (
      width !== 16 ||
      height !== 16 ||
      !data.every((value, i) => value === expected[i % 4])
    )
      throw new Error(`Unexpected ${mode} pixels: ${data.slice(0, 4)}`)
    if (
      requests.length !== (otherTag || inline ? 0 : 1) ||
      requests.some(([key, kind]) => key !== url || kind !== 'image') ||
      errors !== (broken || otherTag ? 1 : 0) ||
      decodeURIComponent(svg).includes(url)
    )
      throw new Error(
        `Unexpected resource selection or error recovery for ${mode}`,
      )
    return true
  } finally {
    root.remove()
    URL.revokeObjectURL(url)
    capture?.dispose()
    renderer.dispose()
  }
}

async function checkSiblingRecovery({ createRenderer }, mode) {
  const editSrc = mode.startsWith('recovery-src-')
  const late = mode === 'recovery-after-embed' || mode === 'recovery-src-after'
  const deep = mode === 'recovery-before-child' || mode === 'recovery-src-child'
  const tag = deep ? 'feImage' : late ? 'image' : 'img'
  const root = document.createElement('div')
  root.style.cssText = 'width:16px;height:16px'
  const image = new Image()
  image.style.cssText = 'display:block;width:16px;height:16px'
  const failed =
    mode === 'recovery-failed-fallback' || mode === 'recovery-src-failed'
  const placeholder =
    mode === 'recovery-placeholder' || mode === 'recovery-src-placeholder'
  const blue = makeColor('blue', 16)
  const red = makeColor('red', 16)
  const lime = makeColor('lime', 16)
  const url = URL.createObjectURL(await (await fetch(red)).blob())
  if (deep) {
    const wrapper = document.createElement('div')
    wrapper.style.backgroundImage = `url("${url}")`
    wrapper.append(image)
    root.append(wrapper)
  } else if (mode === 'recovery-src-picture') {
    const picture = document.createElement('picture')
    const source = document.createElement('source')
    source.media = 'not all'
    source.srcset = blue
    picture.append(source, image)
    root.append(picture)
  } else root.append(image)
  if ((!editSrc && !deep) || mode === 'recovery-src-responsive')
    image.srcset = blue + ' 1x'
  image.src = deep ? red : url
  const requests = []
  let calls = 0
  let release
  const recovered = new Promise((resolve) => {
    release = resolve
  })
  let target, observer, capture
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    imagePlaceholder: placeholder
      ? blue
      : mode === 'recovery-before-embed' ||
          deep ||
          mode === 'recovery-src-before'
        ? red
        : undefined,
    onClone({ root: copy }) {
      target = copy.querySelector('img')
      if (mode === 'recovery-unchanged') target.srcset = lime + ' 1x'
      const doc = copy.ownerDocument
      const other =
        tag === 'img'
          ? doc.createElement('img')
          : doc.createElementNS('http://www.w3.org/2000/svg', tag)
      other.setAttribute(
        tag === 'img' ? 'src' : 'href',
        'data:image/png;base64,broken',
      )
      copy.prepend(other)
    },
    resources: {
      async resolve(request) {
        requests.push(request.url)
        if (mode === 'recovery-src-resolver') target.src = lime
        if (!late) await recovered
        if (failed) return new Blob(['broken'], { type: 'image/png' })
        if (placeholder) URL.revokeObjectURL(url)
        return undefined
      },
    },
    async onImageErrorHandler() {
      calls++
      if (this === target && failed) {
        if (this.srcset) throw new Error('Stale srcset would mask recovery')
        this.src = blue
        return
      }
      if (this.localName !== tag || this === target || this.isConnected)
        throw new Error('Unexpected recovery target')
      this.remove()
      await Promise.resolve()
      if (late && (editSrc ? target.src === url : target.srcset)) {
        await new Promise((resolve) => {
          observer = new MutationObserver(() => resolve())
          observer.observe(target, {
            attributes: true,
            attributeFilter: [editSrc ? 'src' : 'srcset'],
          })
        })
      }
      target.style.objectFit = 'none'
      if (mode === 'recovery-src-resolver') {
        if (target.src !== lime)
          throw new Error('Expected the resolver edit first')
      } else if (mode === 'recovery-src-both') {
        target.src = blue
        target.srcset = lime + ' 1x'
      } else if (mode === 'recovery-src-external') {
        target.src = 'https://example.invalid/never.png'
      } else if (
        mode === 'recovery-src-invalid' ||
        mode === 'recovery-src-newer'
      ) {
        target.src = 'data:image/png;base64,broken'
        if (mode === 'recovery-src-newer') {
          observer = new MutationObserver(() => {
            observer.disconnect()
            target.src = lime
          })
          observer.observe(target, {
            attributes: true,
            attributeFilter: ['crossorigin'],
          })
        }
      } else if (editSrc) target.src = lime
      else if (mode === 'recovery-mixed')
        target.srcset = lime + ' 1x, ' + url + ' 2x'
      else if (mode === 'recovery-fragment') target.srcset = lime + '#\u0001 1x'
      else if (mode === 'recovery-invalid' || mode === 'recovery-newer') {
        target.srcset = 'data:image/png;base64,broken 1x'
        if (mode === 'recovery-newer') {
          observer = new MutationObserver(() => {
            observer.disconnect()
            target.srcset = lime + ' 1x'
          })
          observer.observe(target, {
            attributes: true,
            attributeFilter: ['src'],
          })
        }
      } else if (mode === 'recovery-density') target.srcset = lime + ' 2x'
      else if (mode !== 'recovery-unchanged')
        target.srcset = deep ? lime : lime + ' 1x'
      release()
    },
  })
  try {
    document.body.append(root)
    await image.decode()
    const before = root.outerHTML
    capture = await renderer.capture(root)
    const svg = decodeURIComponent(await capture.toSvg())
    const keepsSrc = [
      'recovery-src-before',
      'recovery-src-child',
      'recovery-src-after',
      'recovery-src-responsive',
      'recovery-src-newer',
    ].includes(mode)
    if (
      root.outerHTML !== before ||
      calls !== (failed ? 2 : 1) ||
      requests.length !== 1 ||
      requests[0] !== url ||
      svg.includes(url) ||
      target.src !== (failed || placeholder ? blue : keepsSrc ? lime : red)
    )
      throw new Error(`Unexpected fallback or source mutation for ${mode}`)
    root.remove()
    URL.revokeObjectURL(url)
    const { width, height, data } = await capture.toImageData()
    const expected =
      failed || placeholder
        ? pixels.blue
        : keepsSrc ||
            [
              'recovery-src-both',
              'recovery-before-embed',
              'recovery-after-embed',
              'recovery-before-child',
              'recovery-newer',
            ].includes(mode)
          ? pixels.lime
          : pixels.red
    if (
      width !== 16 ||
      height !== 16 ||
      !data.every((value, i) => value === expected[i % 4])
    )
      throw new Error(`Unexpected ${mode} pixels: ${data.slice(0, 4)}`)
    return true
  } finally {
    release()
    observer?.disconnect()
    root.remove()
    URL.revokeObjectURL(url)
    capture?.dispose()
    renderer.dispose()
  }
}

export async function checkResponsiveImage({ createRenderer }, mode) {
  if (mode.startsWith('recovery-'))
    return checkSiblingRecovery({ createRenderer }, mode)
  if (mode.startsWith('srcset-') && mode !== 'srcset-only')
    return checkSrcsetRecovery({ createRenderer }, mode)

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
      mode === 'cors-recovery'
        ? () => {
            throw new Error(
              'Unexpected recovery for an unselected network request',
            )
          }
        : mode === 'clone-error-fit-none'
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
        : ['picture-fallback', 'picture-filtered', 'cors-recovery'].includes(
              mode,
            )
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
        mode.startsWith('selected-') || (session && mode !== 'cors-recovery')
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
