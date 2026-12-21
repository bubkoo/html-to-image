const width = 52
const height = 47

function bitmap(width, height, color) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.fillStyle = color
  context.fillRect(0, 0, width, height)
  return canvas.toDataURL()
}

export async function createContainedCandidate(
  selected = bitmap(97, 49, 'blue'),
) {
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:0;top:0'
  const image = document.createElement('img')
  image.id = 'responsive-fit-grid-' + crypto.randomUUID()
  image.style.cssText =
    'display:block;width:52px;height:47px;background:white;' +
    'object-fit:contain;object-position:23% 61%'
  const ready = new Promise((resolve, reject) => {
    image.onload = () => {
      if (image.currentSrc === selected) resolve()
    }
    image.onerror = () => reject(new Error('Native candidate did not load'))
  })
  image.loading = 'lazy'
  image.sizes = 'auto, 52px'
  image.srcset = selected + ' 97w'
  image.src = bitmap(13, 30, 'red')
  host.append(image)
  document.body.append(host)
  try {
    await ready
    await image.decode()
    return { host, image, selected, dispose: () => host.remove() }
  } catch (error) {
    host.remove()
    throw error
  }
}

function translucentTexture(width = 97, height = 49) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  const pixels = context.createImageData(canvas.width, canvas.height)
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const offset = (y * canvas.width + x) * 4
      pixels.data[offset] = (x * 61 + y * 31) % 256
      pixels.data[offset + 1] = (x * 73 + y * 7) % 256
      pixels.data[offset + 2] = (x * 3 + y * 97) % 256
      pixels.data[offset + 3] = ((x + y) % 4) * 63 + 55
    }
  }
  context.putImageData(pixels, 0, 0)
  return canvas.toDataURL()
}

export async function checkWarmedResponsiveFitGrid(
  api,
  ratio,
  { left = 0, top = 0, position = 'fixed', preservePhase = true, onClone } = {},
) {
  const { host, image, selected, dispose } =
    await createContainedCandidate(translucentTexture())
  host.style.left = `${left}px`
  host.style.top = `${top}px`
  host.style.position = position
  const original = host.outerHTML
  const renderer = api.createRenderer({
    pixelRatio: ratio,
    skipFonts: true,
    onClone,
  })
  let capture
  try {
    const canvas = document.createElement('canvas')
    canvas.width = width * ratio
    canvas.height = height * ratio
    const expected = canvas.getContext('2d', { willReadFrequently: true })
    expected.fillStyle = 'white'
    expected.fillRect(0, 0, canvas.width, canvas.height)
    // Snap the original box and contained image edges independently.
    const sourceTop = preservePhase ? image.getBoundingClientRect().top : 0
    const imageHeight = (width * 49) / 97
    const imageTop = sourceTop + (height - imageHeight) * 0.61
    const snappedTop = Math.round(imageTop * ratio)
    const snappedBottom = Math.round((imageTop + imageHeight) * ratio)
    expected.drawImage(
      image,
      0,
      snappedTop - Math.round(sourceTop * ratio),
      canvas.width,
      snappedBottom - snappedTop,
    )
    const native = expected.getImageData(0, 0, canvas.width, canvas.height)

    capture = await renderer.capture(image)
    const frozen = await capture.toSvg()
    const publicImage = new Image()
    publicImage.src = frozen
    await publicImage.decode()
    const publicCanvas = document.createElement('canvas')
    publicCanvas.width = canvas.width
    publicCanvas.height = canvas.height
    const context = publicCanvas.getContext('2d')
    context.drawImage(publicImage, 0, 0, canvas.width, canvas.height)
    context.getImageData(0, 0, canvas.width, canvas.height)

    const actual = await capture.toImageData()
    if (actual.width !== native.width || actual.height !== native.height)
      throw new Error('Unexpected responsive image raster dimensions')
    return {
      differentChannels: actual.data.reduce(
        (sum, value, index) => sum + Number(value !== native.data[index]),
        0,
      ),
      sourceUnchanged:
        original === host.outerHTML && image.currentSrc === selected,
      frozenUnchanged: (await capture.toSvg()) === frozen,
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    dispose()
  }
}

export async function checkScrolledResponsiveFitGrid(api, ratio) {
  const root = document.documentElement
  const overflow = root.style.overflow
  const originalScroll = [window.scrollX, window.scrollY]
  const spacer = document.createElement('div')
  spacer.style.cssText = 'width:200vw;height:200vh'
  root.style.overflow = 'scroll'
  document.body.append(spacer)
  try {
    window.scrollTo({ left: 17.375, top: 137.25, behavior: 'instant' })
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const { scrollX, scrollY } = window
    if (scrollX === 0 || scrollY === 0)
      throw new Error('Expected both axes of the root viewport to scroll')
    const fixed = await checkWarmedResponsiveFitGrid(api, ratio, {
      left: 0.25,
      top: 0.25,
    })
    const inDocument = await checkWarmedResponsiveFitGrid(api, ratio, {
      left: scrollX + 0.125,
      top: scrollY + 0.21875,
      position: 'absolute',
    })
    const clipped = await checkWarmedResponsiveFitGrid(api, ratio, {
      left: scrollX + 0.25,
      top: scrollY - 1.25,
      position: 'absolute',
      preservePhase: false,
    })
    return [fixed, inDocument, clipped]
  } finally {
    spacer.remove()
    root.style.overflow = overflow
    window.scrollTo(...originalScroll)
  }
}

async function readResponsivePixels(id, readNative) {
  const reference = new Image()
  reference.src = 'data:image/png;base64,' + (await readNative(id))
  await reference.decode()
  const canvas = document.createElement('canvas')
  canvas.width = reference.naturalWidth
  canvas.height = reference.naturalHeight
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(reference, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

export async function checkResponsiveFitGrid(api, ratio, readNative) {
  const { image, selected, dispose } = await createContainedCandidate()
  const original = image.outerHTML
  const renderer = api.createRenderer({ pixelRatio: ratio, skipFonts: true })
  const drawImage = CanvasRenderingContext2D.prototype.drawImage
  let capture
  let sourceIsPublic
  try {
    const native = await readResponsivePixels(image.id, readNative)
    capture = await renderer.capture(image)
    const frozen = await capture.toSvg()
    const originalSVG = decodeURIComponent(
      frozen.slice(frozen.indexOf(',') + 1),
    )
    const node = new DOMParser()
      .parseFromString(originalSVG, 'image/svg+xml')
      .querySelector('img')
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      const input = args[0]
      if (
        input instanceof HTMLImageElement &&
        input.src.startsWith('data:image/svg+xml') &&
        !decodeURIComponent(input.src).includes('data-hti-grid-probe')
      )
        sourceIsPublic = input.src === frozen
      return Reflect.apply(drawImage, this, args)
    }
    const actual = await capture.toImageData()
    if (
      actual.width !== width * ratio ||
      actual.height !== height * ratio ||
      actual.width !== native.width ||
      actual.height !== native.height
    )
      throw new Error('Unexpected responsive image raster dimensions')
    return {
      differentChannels: actual.data.reduce(
        (sum, value, index) => sum + Number(value !== native.data[index]),
        0,
      ),
      selected: node?.getAttribute('src') === selected,
      sourceIsPublic,
      sourceUnchanged:
        original === image.outerHTML && image.currentSrc === selected,
      frozenUnchanged: (await capture.toSvg()) === frozen,
    }
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = drawImage
    capture?.dispose()
    renderer.dispose()
    dispose()
  }
}

export async function checkResponsivePictureReadback(
  api,
  ratio,
  readNative,
  mode,
) {
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:0;top:0'
  const picture = document.createElement('picture')
  picture.style.cssText =
    'display:block;width:60px;height:60px;background:#e6dcca'
  const image = document.createElement('img')
  image.style.cssText =
    'display:block;width:60px;height:60px;object-fit:none;object-position:' +
    (mode === 'fractional' ? '10.25px 8px' : '10px 8px')
  const selected = translucentTexture(20 * ratio, 18 * ratio)
  const wide = document.createElement('source')
  wide.media = '(min-width: 300px)'
  wide.srcset = `${selected} ${ratio}x`
  const narrow = document.createElement('source')
  narrow.media = '(max-width: 100px)'
  narrow.srcset = `${bitmap(20, 18, 'lime')} ${ratio}x`
  const ready = new Promise((resolve, reject) => {
    image.onload = () => {
      if (image.currentSrc === selected) resolve()
    }
    image.onerror = () =>
      reject(new Error('Native picture candidate did not load'))
  })
  image.src = bitmap(20, 18, 'red')
  picture.append(wide, narrow, image)
  const root = mode === 'mixed' ? document.createElement('div') : picture
  root.id = `responsive-picture-readback-${mode}`
  if (mode === 'mixed') {
    root.style.cssText =
      'position:relative;width:96px;height:60px;background:#e6dcca'
    const sibling = document.createElement('span')
    sibling.style.cssText = 'position:absolute;top:2px;left:65px'
    sibling.textContent = 'Label'
    root.append(picture, sibling)
  }
  host.append(root)
  document.body.append(host)
  const before = root.outerHTML
  const renderer = api.createRenderer({ pixelRatio: ratio, skipFonts: true })
  const originalDraw = CanvasRenderingContext2D.prototype.drawImage
  const draws = []
  let capture
  try {
    await ready
    const native = await readResponsivePixels(root.id, readNative)
    capture = await renderer.capture(root)
    const frozen = await capture.toSvg()
    const document = new DOMParser().parseFromString(
      decodeURIComponent(frozen.slice(frozen.indexOf(',') + 1)),
      'image/svg+xml',
    )
    const source = document.querySelector('source')
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      const input = args[0]
      if (
        input instanceof HTMLImageElement &&
        input.src.startsWith('data:image/svg+xml')
      ) {
        draws.push({
          public: input.src === frozen,
          readback: Boolean(this.getContextAttributes?.().willReadFrequently),
        })
      }
      return Reflect.apply(originalDraw, this, args)
    }
    const actual = await capture.toImageData()
    if (actual.width !== native.width || actual.height !== native.height)
      throw new Error('Unexpected picture raster dimensions')
    return {
      differentChannels: actual.data.reduce(
        (sum, value, index) => sum + Number(value !== native.data[index]),
        0,
      ),
      draws,
      selected: source?.getAttribute('srcset') === `${selected} ${ratio}x`,
      sourceUnchanged:
        root.outerHTML === before && image.currentSrc === selected,
      frozenUnchanged: (await capture.toSvg()) === frozen,
    }
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = originalDraw
    capture?.dispose()
    renderer.dispose()
    host.remove()
  }
}

export async function createStackedPictureScene(scene) {
  const groupOpacity = scene.endsWith('-group-opacity')
  const fractionalPosition = /-fractional-(inner|half-child|half-offset)$/.exec(
    scene,
  )
  const mode = groupOpacity
    ? scene.slice(0, -'-group-opacity'.length)
    : fractionalPosition
      ? scene.slice(0, fractionalPosition.index)
      : scene
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:0;top:0'
  const root = document.createElement('div')
  root.id = `stacked-picture-${scene}`
  root.style.cssText =
    'position:relative;width:178px;height:88px;background-color:#24364b'
  const ordinary = document.createElement('aside')
  ordinary.style.cssText =
    'position:absolute;left:86px;top:8px;width:86px;height:68px;background:#ecedf1;' +
    'filter:drop-shadow(-58px 3px 3px rgba(40,120,230,.65));z-index:' +
    (mode === 'raised' ? '2' : '0')
  const photo = document.createElement('img')
  photo.src = translucentTexture(23, 21)
  photo.style.cssText =
    'width:32.5px;height:23.5px;transform:translate(.25px,.5px);opacity:.81'
  ordinary.append(photo, document.createTextNode('Ordinary text'))

  const transparentTop =
    mode === 'transparent-top' || mode === 'transparent-top-short-backdrop'
  const backdrop =
    transparentTop ||
    ['solid-backdrop', 'short-backdrop', 'translucent-backdrop'].includes(mode)
      ? document.createElement('div')
      : undefined
  if (backdrop) {
    const shortBackdrop =
      mode === 'short-backdrop' || mode === 'transparent-top-short-backdrop'
    backdrop.style.cssText =
      'display:block;contain:paint;position:absolute;left:12px;top:10px;height:60px;z-index:1;' +
      (shortBackdrop ? 'width:69px;' : 'width:70px;') +
      (mode === 'translucent-backdrop'
        ? 'background-color:rgba(40,97,161,.74)'
        : 'background-color:#2861a1')
  }
  const top = document.createElement('div')
  let fill =
    backdrop || mode === 'translucent' ? 'rgba(230,220,202,.65)' : '#e6dcca'
  if (transparentTop) fill = 'transparent'
  top.style.cssText =
    'contain:paint;position:absolute;top:10px;width:70px;height:60px;' +
    (backdrop ? 'z-index:2;' : 'z-index:1;') +
    (mode === 'fractional' ? 'left:12.25px;' : 'left:12px;') +
    `background-color:${fill}`
  if (groupOpacity) top.style.opacity = '0.65'
  if (fractionalPosition) {
    top.style.left = '12.125px'
    top.style.top = '10.875px'
    if (backdrop) {
      backdrop.style.left = top.style.left
      backdrop.style.top = top.style.top
    }
  }
  const imageLoads = [
    [20, 18, 8, 7, 'none'],
    [18, 20, 19, 14, 'scale-down'],
  ].map(([width, height, left, vertical, fit]) => {
    const picture = document.createElement('picture')
    picture.style.cssText = `display:block;position:absolute;left:${left}px;top:${vertical}px;width:48px;height:40px`
    if (fractionalPosition?.[1] === 'half-child')
      picture.style.left = left + 0.5 + 'px'
    const source = document.createElement('source')
    const chosen = translucentTexture(width * 2, height * 2)
    source.media = '(min-width: 300px)'
    source.srcset = `${chosen} 2x`
    const fallback = document.createElement('source')
    fallback.media = '(max-width: 100px)'
    const narrow = bitmap(12, 12, 'lime')
    fallback.srcset = narrow
    const image = document.createElement('img')
    const defaultSource = bitmap(12, 12, 'red')
    const loaded = new Promise((resolve, reject) => {
      image.onload = () => {
        const selected = matchMedia(source.media).matches
          ? chosen
          : matchMedia(fallback.media).matches
            ? narrow
            : defaultSource
        if (image.currentSrc === selected) resolve()
      }
      image.onerror = () =>
        reject(new Error('Stacked picture image did not load'))
    })
    image.src = defaultSource
    image.style.cssText = `display:block;width:48px;height:40px;object-fit:${fit};object-position:8px 6px`
    if (fractionalPosition?.[1] === 'half-offset')
      image.style.objectPosition = '8.5px 6px'
    picture.append(source, fallback, image)
    top.append(picture)
    return loaded.then(() => image.decode())
  })
  root.append(ordinary)
  if (backdrop) root.append(backdrop)
  root.append(top)
  host.append(root)
  document.body.append(host)
  try {
    await Promise.all([photo.decode(), ...imageLoads])
    return { root, top, ordinary, backdrop, dispose: () => host.remove() }
  } catch (error) {
    host.remove()
    throw error
  }
}

export const radialPictureBackdrop =
  'radial-gradient(ellipse at 47% 41%, rgba(240,30,55,.7) 10%, transparent 58%, rgba(30,210,60,.8) 100%)'

export async function checkStackedPictureReadback(
  api,
  readNative,
  mode,
  plugins,
) {
  const clippedBackdrop = {
    'radial-backdrop': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop,
    },
    'radial-group': {
      mode: 'solid-backdrop-group-opacity',
      backgroundImage: radialPictureBackdrop,
    },
    'radial-clipped': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop,
      clipPath: 'inset(3px 10px 4px 5px)',
      insets: [3, 10, 4, 5],
    },
    'radial-layers': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop + ', radial-gradient(white, blue)',
    },
    'radial-layers-local': {
      mode: 'transparent-top',
      backgroundImage:
        radialPictureBackdrop +
        ', radial-gradient(circle at 74% 27%, rgba(30,70,180,.7), transparent)',
    },
    'radial-layers-positioned': {
      mode: 'transparent-top',
      backgroundImage:
        radialPictureBackdrop +
        ', radial-gradient(circle at 74% 27%, rgba(30,70,180,.7), transparent)',
      backgroundPosition: '0px 0px, 2px 0px',
    },
    'radial-no-repeat-percent': {
      mode: 'transparent-top',
      backgroundImage:
        radialPictureBackdrop +
        ', radial-gradient(circle at 74% 27%, rgba(30,70,180,.7), transparent)',
      backgroundPosition: '32% -24%, 100% 143%',
      backgroundRepeat: 'no-repeat',
    },
    'radial-equivalent-boxes': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop,
      backgroundOrigin: 'content-box',
      backgroundClip: 'padding-box',
    },
    'radial-padded-boxes': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop,
      backgroundOrigin: 'content-box',
      backgroundClip: 'padding-box',
      padding: '2px',
      boxSizing: 'border-box',
    },
    'radial-no-repeat-shifted': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop,
      backgroundPosition: '7px -4px',
      backgroundRepeat: 'no-repeat',
    },
    'radial-no-repeat-half-css-shift': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop,
      backgroundPosition: '7.5px -4px',
      backgroundRepeat: 'no-repeat',
    },
    'radial-no-repeat-unaligned-shift': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop,
      backgroundPosition: '7.25px -4px',
      backgroundRepeat: 'no-repeat',
    },
    'radial-no-repeat': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop,
      backgroundRepeat: 'no-repeat',
    },
    'translucent-backdrop-on-solid-root': {
      mode: 'translucent-backdrop',
      solidRoot: true,
    },
    'translucent-radial-on-solid-root': {
      mode: 'solid-backdrop-group-opacity',
      backgroundImage: radialPictureBackdrop,
      clipPath: 'inset(3px 10px 4px 5px round 8px)',
      backgroundColor: 'rgba(40,97,161,.74)',
      solidRoot: true,
    },
    'pictures-on-solid-root': {
      mode: 'translucent',
      solidRoot: true,
    },
    'backdrop-stack-on-solid-root': {
      mode: 'translucent-backdrop',
      solidRoot: true,
      lowerLayer: 'solid',
    },
    'backdrop-stack-clips-on-solid-root': {
      mode: 'solid-backdrop-group-opacity',
      backgroundImage: radialPictureBackdrop,
      clipPath: 'inset(3px 10px 4px 5px round 8px)',
      opacity: '0.72',
      solidRoot: true,
      lowerLayer: 'radial',
    },
    'backdrop-stack-with-text-on-solid-root': {
      mode: 'translucent-backdrop',
      solidRoot: true,
      lowerLayer: 'text',
    },
    'radial-blend': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop,
      backgroundBlendMode: 'multiply',
    },
    'radial-background-clip': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop,
      backgroundClip: 'content-box',
    },
    'radial-translucent-base': {
      mode: 'transparent-top',
      backgroundImage: radialPictureBackdrop,
      backgroundColor: 'rgba(40,97,161,.74)',
    },
    'clipped-backdrop-over-shadow': {
      mode: 'transparent-top',
      clipPath: 'inset(3px 10px 4px 5px)',
      insets: [3, 10, 4, 5],
    },
    'rounded-clip-over-shadow': {
      mode: 'transparent-top',
      clipPath: 'inset(3px 10px 4px 5px round 8px)',
    },
    'rounded-clip-on-solid-root': {
      mode: 'solid-backdrop-group-opacity',
      clipPath: 'inset(3px 10px 4px 5px round 8px)',
      solidRoot: true,
    },
  }[mode]
  const { root, top, ordinary, backdrop, dispose } =
    await createStackedPictureScene(clippedBackdrop?.mode ?? mode)
  if (clippedBackdrop) {
    const { mode, insets, solidRoot, lowerLayer, ...styles } = clippedBackdrop
    if (backdrop) Object.assign(backdrop.style, styles)
    if (solidRoot) ordinary.remove()
    if (lowerLayer) {
      const lower = backdrop.cloneNode(false)
      lower.style.cssText =
        'display:block;contain:paint;position:absolute;left:18px;top:14px;' +
        'width:68px;height:53px;z-index:0;background:rgba(200,65,92,.68)'
      if (lowerLayer === 'radial') {
        lower.style.backgroundImage = radialPictureBackdrop
        lower.style.clipPath = 'ellipse(44% 51% at 56% 44%)'
      }
      if (lowerLayer === 'text') lower.textContent = 'Text beneath pictures'
      root.insertBefore(lower, backdrop)
    }
  }
  const renderer = api.createRenderer({
    pixelRatio: 2,
    skipFonts: true,
    plugins,
  })
  const original = root.outerHTML
  const originalDraw = CanvasRenderingContext2D.prototype.drawImage
  const draws = []
  let capture
  try {
    const native = await readResponsivePixels(root.id, readNative)
    capture = await renderer.capture(root)
    const frozen = await capture.toSvg()
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      const input = args[0]
      if (
        input instanceof HTMLImageElement &&
        input.src.startsWith('data:image/svg+xml')
      ) {
        draws.push({
          source: input.src === frozen,
          dimensions: [this.canvas.width, this.canvas.height],
          readback: Boolean(this.getContextAttributes?.().willReadFrequently),
        })
      }
      return Reflect.apply(originalDraw, this, args)
    }
    const actual = await capture.toImageData()
    CanvasRenderingContext2D.prototype.drawImage = originalDraw
    const svg = new Image()
    svg.decoding = 'sync'
    svg.src = frozen
    await svg.decode()
    const canvas = document.createElement('canvas')
    canvas.width = actual.width
    canvas.height = actual.height
    const context = canvas.getContext('2d')
    context.drawImage(svg, 0, 0, actual.width, actual.height)
    const standard = context.getImageData(0, 0, actual.width, actual.height)
    if (native.width !== actual.width || native.height !== actual.height)
      throw new Error('Unexpected native stacked picture geometry')
    const group = top.getBoundingClientRect()
    const position = root.getBoundingClientRect()
    const [insetTop, insetRight, insetBottom, insetLeft] =
      clippedBackdrop?.insets ??
      (mode.includes('short-backdrop') ? [0, 1, 0, 0] : [0, 0, 0, 0])
    const left = Math.ceil((group.left - position.left + insetLeft) * 2)
    const right = Math.floor((group.right - position.left - insetRight) * 2)
    const upper = Math.ceil((group.top - position.top + insetTop) * 2)
    const lower = Math.floor((group.bottom - position.top - insetBottom) * 2)
    let nativeDifferences = 0
    let ordinaryDifferences = 0
    let fullNativeDifferences = 0
    for (let index = 0; index < actual.data.length; index += 1) {
      const pixel = Math.floor(index / 4)
      const x = pixel % actual.width
      const y = Math.floor(pixel / actual.width)
      const differsFromNative = Number(
        actual.data[index] !== native.data[index],
      )
      fullNativeDifferences += differsFromNative
      if (x >= left && x < right && y >= upper && y < lower)
        nativeDifferences += differsFromNative
      else
        ordinaryDifferences += Number(
          actual.data[index] !== standard.data[index],
        )
    }
    return {
      draws,
      nativeDifferences,
      fullNativeDifferences,
      ordinaryDifferences,
      readbackSize: [right - left, lower - upper],
      sourceUnchanged: root.outerHTML === original,
      frozenUnchanged: (await capture.toSvg()) === frozen,
    }
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = originalDraw
    capture?.dispose()
    renderer.dispose()
    dispose()
  }
}
