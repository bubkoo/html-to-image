import { createResourceFixture } from './resource-policy.mjs'

export const artDirectedImageModes = [
  'none',
  'scale-down',
  'image-root',
  'srcset-only',
  'lazy',
  'clone-source',
  'clone-node-source',
  'selected-resource',
  'selected-error',
  'image-error-hook',
  'non-unit-density',
  '2x-scale-down',
  '2x-srcset-only',
  '2x-selected-resource',
  '2x-selected-error',
  '2x-ambiguous-url',
  '2x-candidate-list',
  '2x-repeated-url-in-list',
  '2x-shared-img-url',
  '1.5x-source-list',
  '1.5x-fallback-list',
  'width-source-list',
  'width-fallback-list',
  '2x-clone-node-source',
  '2x-image-error-hook',
  '1.5x-none',
  '3x-none',
  'width-none',
  'width-scale-down',
  'width-srcset-only',
  'width-clone-sizes',
  'width-clone-node-source',
  'width-selected-error',
  'width-image-error-hook',
  'width-non-unit-density',
  'width-ambiguous-url',
]

export const intrinsicSrcsetModes = [
  'density-root',
  'density-list',
  'fixed-width',
  'implicit-density',
  'implicit-default',
  'shared-fallback-url',
  'same-url-density',
  'author',
  'ambiguous',
]

const size = 60
const intrinsicSize = 20
const colors = {
  red: [255, 0, 0, 255],
  blue: [0, 0, 255, 255],
  lime: [0, 255, 0, 255],
  magenta: [255, 0, 255, 255],
  white: [255, 255, 255, 255],
}

function swatch(name, density, mark = true, height = intrinsicSize * density) {
  const canvas = document.createElement('canvas')
  canvas.width = intrinsicSize * density
  canvas.height = height
  const context = canvas.getContext('2d')
  context.fillStyle = name
  context.fillRect(0, 0, canvas.width, canvas.height)
  if (name === 'blue' && mark) {
    context.fillStyle = '#0017ff'
    context.fillRect(0, 0, density, density)
  }
  return canvas.toDataURL()
}

async function screenshotPixels(png) {
  const image = new Image()
  image.src = 'data:image/png;base64,' + png
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

export async function checkIntrinsicSrcset(
  { createRenderer },
  mode,
  readNative,
) {
  const widthBased = mode === 'fixed-width'
  const ambiguous = mode === 'ambiguous'
  const author = mode === 'author'
  const sharedFallback = mode === 'shared-fallback-url'
  const sameURLDensity = mode === 'same-url-density'
  const implicitDefault = mode === 'implicit-default'
  const density =
    mode === 'implicit-density' ? 1 : mode === 'density-list' ? 1.5 : 2
  const descriptor = widthBased ? '20w' : `${density}x`
  const sharedSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="blue"/></svg>'
  const high = sharedFallback
    ? 'data:image/svg+xml,' + encodeURIComponent(sharedSvg)
    : swatch('blue', density, false, sameURLDensity ? 48 : undefined)
  const fallback = swatch('red', 1)
  const low = swatch('lime', 0.5)
  const session = widthBased ? await createResourceFixture() : undefined
  const selected = implicitDefault
    ? fallback
    : session
      ? new URL(`${session.base}public-image`, location.href).href
      : high
  const root = document.createElement('div')
  const image = document.createElement('img')
  const loaded = new Promise((resolve, reject) => {
    image.onload = () => {
      if (image.currentSrc === selected) resolve()
    }
    image.onerror = () =>
      reject(new Error('Native responsive IMG did not load'))
  })
  root.id = `intrinsic-srcset-${mode}`
  root.style.cssText = `width:${size}px;height:${size}px;background:white`
  image.style.cssText =
    `width:${size}px;height:${size}px;display:block;background:white;object-fit:` +
    (mode === 'density-list' ? 'scale-down' : 'none')
  if (widthBased || ambiguous || implicitDefault) image.src = fallback
  if (sharedFallback || sameURLDensity) image.src = high
  if (widthBased) image.sizes = '10px'
  if (ambiguous) image.srcset = `${selected} .5x, ${selected} 1x`
  else if (sharedFallback) image.srcset = `${low} .5x, ${selected} 1x`
  else if (implicitDefault) image.srcset = `${low} .5x`
  else if (widthBased)
    image.srcset = `${swatch('lime', 0.25)} 5w, ${selected} ${descriptor}`
  else if (mode === 'density-list')
    image.srcset = `${low} .5x, ${selected} ${descriptor}`
  else if (mode === 'implicit-density') image.srcset = `${selected}, ${low} .5x`
  else image.srcset = `${selected} ${descriptor}`
  root.append(image)
  document.body.append(root)

  const requests = []
  const renderer = createRenderer({
    skipFonts: true,
    pixelRatio: 1,
    fetchRequestInit: session
      ? { headers: { 'X-HTML-To-Image-Test': 'capture' } }
      : undefined,
    onClone: author
      ? ({ root: copy }) => {
          const img = copy.querySelector('img')
          img.srcset = ''
          img.src = fallback
        }
      : undefined,
    resources: {
      resolve({ url }) {
        requests.push(url)
        return undefined
      },
    },
  })
  try {
    await loaded
    await image.decode()
    const naturalSize = [image.naturalWidth, image.naturalHeight]
    const liveHalfDensity = naturalSize[0] === 20 && naturalSize[1] === 24
    const liveUnitDensity = naturalSize[0] === 40 && naturalSize[1] === 48
    const expectedWidth =
      ambiguous || sharedFallback ? 40 : widthBased ? 10 : 20
    if (
      image.currentSrc !== selected ||
      (sameURLDensity
        ? !liveHalfDensity && !liveUnitDensity
        : naturalSize[0] !== expectedWidth)
    )
      throw new Error(
        `Native IMG selected an unexpected resource or density for ${mode} (${image.currentSrc === selected}, ${image.naturalWidth}px at DPR ${devicePixelRatio})`,
      )
    const original = root.outerHTML
    const native = await screenshotPixels(await readNative(root.id))
    const capture = await renderer.capture(
      mode === 'density-root' ? image : root,
    )
    try {
      const actual = await capture.toImageData()
      const svg = await capture.toSvg()
      const copied = new DOMParser()
        .parseFromString(
          decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
          'image/svg+xml',
        )
        .querySelector('img')
      const srcset = copied.getAttribute('srcset')
      const httpRequests = session
        ? (await session.stats()).filter(({ marker }) => marker === 'capture')
        : []
      const usesDefault = sharedFallback || (sameURLDensity && liveUnitDensity)
      return {
        width: actual.width,
        height: actual.height,
        naturalSize,
        nativeDifferences: actual.data.reduce(
          (count, channel, index) =>
            count + Number(channel !== native.data[index]),
          0,
        ),
        center: Array.from(
          actual.data.slice((30 * size + 30) * 4, (30 * size + 30) * 4 + 4),
        ),
        matchedResource:
          author || ambiguous || implicitDefault || usesDefault
            ? copied.getAttribute('src') === (usesDefault ? high : fallback) &&
              !srcset
            : !copied.hasAttribute('src') &&
              (widthBased
                ? /^data:image\/svg\+xml;base64,\S+ 20w$/.test(srcset)
                : srcset === `${high} ${descriptor}`),
        matchedSizes: !widthBased || copied.getAttribute('sizes') === '10px',
        expectedRequests:
          requests.join('\n') === (widthBased ? selected : '') &&
          httpRequests.length === Number(widthBased),
        sourceUnchanged:
          root.outerHTML === original && image.currentSrc === selected,
      }
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    root.remove()
    await session?.cleanup()
  }
}

async function checkPictureCandidateList(createRenderer, mode, readNative) {
  const widthBased = mode.startsWith('width-')
  const imageFallback = mode.endsWith('-fallback-list')
  const density = widthBased ? 2 : 1.5
  const descriptor = widthBased ? '40w' : '1.5x'
  const selected = swatch('blue', density, false, 24 * density)
  const small = swatch('red', 0.5, false, 12)
  const root = document.createElement('div')
  root.id = 'art-directed-' + mode.replace('.', '-')
  root.style.cssText = `width:${size}px;height:${size}px;background:white`
  const picture = document.createElement('picture')
  const image = document.createElement('img')
  image.style.cssText = `width:${size}px;height:${size}px;display:block;object-fit:none`
  const wide = document.createElement('source')
  wide.media = `(min-width: ${Math.floor(innerWidth / 2)}px)`
  const narrow = document.createElement('source')
  narrow.media = '(max-width: 100px)'
  narrow.srcset = swatch('lime', 1)
  const candidates = imageFallback ? image : wide
  const ready = new Promise((resolve, reject) => {
    image.onload = () => {
      if (image.currentSrc === selected) resolve()
    }
    image.onerror = () =>
      reject(new Error('Native picture could not load its candidate list'))
  })
  candidates.srcset = `${small} ${widthBased ? '10w' : '.5x'}, ${selected} ${descriptor}`
  if (widthBased) candidates.sizes = '20px'
  if (!imageFallback) picture.append(wide)
  picture.append(narrow, image)
  root.append(picture)
  document.body.append(root)
  const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
  try {
    await ready
    await image.decode()
    if (
      image.currentSrc !== selected ||
      image.naturalWidth !== 20 ||
      image.naturalHeight !== 24
    )
      throw new Error('Native picture selected the wrong candidate or density')
    const original = root.outerHTML
    const native = await screenshotPixels(await readNative(root.id))
    const capture = await renderer.capture(root)
    try {
      const actual = await capture.toImageData()
      const svg = await capture.toSvg()
      const xml = new DOMParser().parseFromString(
        decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
        'image/svg+xml',
      )
      const img = xml.querySelector('img')
      const copy = imageFallback ? img : xml.querySelector('source')
      if (
        actual.width !== native.width ||
        actual.height !== native.height ||
        colors.blue.some(
          (channel, index) =>
            native.data[4 * (30 * native.width + 30) + index] !== channel,
        ) ||
        actual.data.some((channel, index) => channel !== native.data[index]) ||
        copy?.getAttribute('srcset') !== `${selected} ${descriptor}` ||
        (widthBased && copy.getAttribute('sizes') !== '20px') ||
        copy.hasAttribute('media') ||
        img.hasAttribute('src') ||
        Array.from(xml.querySelectorAll('img, source')).some(
          (node) => node !== copy && node.getAttribute('srcset'),
        ) ||
        image.currentSrc !== selected ||
        root.outerHTML !== original
      )
        throw new Error(
          'Picture list export differed from the native selection',
        )
      return true
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    root.remove()
  }
}

export async function checkArtDirectedImage(
  { createRenderer },
  mode,
  readNative,
  readLiveNative = readNative,
) {
  if (mode.endsWith('-source-list') || mode.endsWith('-fallback-list'))
    return checkPictureCandidateList(createRenderer, mode, readNative)
  const widthBased = mode.startsWith('width-')
  const densityMode = /^(\d+(?:\.\d+)?)x-(.+)$/.exec(mode)
  const behavior = widthBased ? mode.slice(6) : (densityMode?.[2] ?? mode)
  const explicitDensity = Boolean(densityMode) || mode === 'non-unit-density'
  const density = Number(
    densityMode?.[1] ?? (behavior === 'non-unit-density' ? 2 : 1),
  )
  const ambiguousWidth = widthBased && behavior === 'ambiguous-url'
  const repeatedURL = behavior === 'repeated-url-in-list'
  const sharedImgURL = behavior === 'shared-img-url'
  const ambiguousDensity =
    explicitDensity &&
    (behavior === 'ambiguous-url' || repeatedURL || sharedImgURL)
  const candidateList = behavior === 'candidate-list'
  const srcsetOnly = behavior === 'srcset-only'
  const scaleDown = behavior === 'scale-down'
  const preserveWidthDensity = widthBased && density !== 1
  const compareNative =
    preserveWidthDensity || (explicitDensity && (scaleDown || density !== 2))
  const descriptor = widthBased
    ? ` ${intrinsicSize * density}w`
    : scaleDown && !explicitDensity
      ? ''
      : ` ${density}x`
  const fallback = swatch('red', 1)
  const wide = swatch(
    ambiguousWidth ? 'magenta' : 'blue',
    density,
    !compareNative,
  )
  const narrow = swatch('lime', density)
  const authored = swatch('magenta', 1)
  const resource = ['selected-resource', 'selected-error'].includes(behavior)
    ? await (await fetch(wide)).blob()
    : undefined
  const selected = resource ? URL.createObjectURL(resource) : wide
  const root = document.createElement('div')
  if (compareNative) root.id = 'art-directed-' + mode.replace('.', '-')
  root.style.cssText = `width:${size}px;height:${size}px;background:white`
  const picture = document.createElement('picture')
  const wideSource = document.createElement('source')
  wideSource.media = `(min-width: ${Math.floor(innerWidth / 2)}px)`
  wideSource.srcset = repeatedURL
    ? `${selected} .25x, ${selected}${descriptor}`
    : selected + descriptor
  if (explicitDensity && behavior === 'clone-node-source')
    wideSource.srcset = `${swatch('red', 0.5)} .5x, ${wideSource.srcset}`
  if (widthBased && (scaleDown || srcsetOnly))
    wideSource.srcset = `${swatch('red', 0.5)} 10w, ${wideSource.srcset}`
  const narrowSource = document.createElement('source')
  narrowSource.media = '(max-width: 100px)'
  narrowSource.srcset = (ambiguousWidth ? selected : narrow) + descriptor
  if (widthBased) {
    wideSource.sizes = `${intrinsicSize}px`
    narrowSource.sizes = `${ambiguousWidth ? intrinsicSize / 2 : intrinsicSize}px`
  }
  const image = document.createElement('img')
  image.style.cssText = `width:${size}px;height:${size}px;display:block;background:white;object-fit:${scaleDown ? 'scale-down' : 'none'}`
  const ready = new Promise((resolve, reject) => {
    image.onload = () => {
      if (image.currentSrc === selected) resolve()
    }
    image.onerror = () =>
      reject(new Error('Native art direction could not be loaded'))
  })
  if (!srcsetOnly) image.src = fallback
  if (sharedImgURL) image.srcset = `${selected} 1x`
  if (behavior === 'lazy') image.loading = 'lazy'
  if (widthBased && srcsetOnly) {
    image.srcset = wideSource.srcset
    image.sizes = wideSource.sizes
    root.append(image)
  } else {
    picture.append(wideSource, narrowSource, image)
    if ((explicitDensity && behavior === 'ambiguous-url') || candidateList) {
      const inactive = document.createElement('source')
      inactive.media = 'not all'
      inactive.srcset = ambiguousDensity
        ? `${selected} 1x`
        : `${fallback} 1x, ${authored} 3x`
      picture.insertBefore(inactive, image)
    }
    root.append(picture)
  }
  if (behavior === 'image-error-hook') {
    const broken = document.createElement('img')
    broken.src = 'data:image/png;base64,broken'
    root.append(broken)
  }

  const requests = []
  let changes = 0
  const change = (source) => {
    changes += 1
    source.media = 'all'
    source.srcset = authored
  }
  const changesSizes = behavior === 'clone-sizes'
  const renderer = createRenderer({
    skipFonts: true,
    pixelRatio: 1,
    onClone:
      behavior === 'clone-source' || changesSizes
        ? async ({ root: copy }) => {
            await Promise.resolve()
            if (changesSizes) {
              changes += 1
              copy.querySelector('source + source').sizes = '10px'
            } else change(copy.querySelector('source'))
          }
        : undefined,
    onCloneNode:
      behavior === 'clone-node-source'
        ? (original, copy) => {
            if (original === wideSource) change(copy)
          }
        : undefined,
    onImageErrorHandler:
      behavior === 'image-error-hook'
        ? async function () {
            await Promise.resolve()
            change(this.parentElement.querySelector('source'))
            this.remove()
          }
        : undefined,
    resources: {
      resolve({ url }) {
        requests.push(url)
        if (!resource || url !== selected) return undefined
        return behavior === 'selected-error'
          ? new Blob(['not an image'], { type: 'image/png' })
          : resource
      },
    },
  })
  try {
    document.body.append(root)
    await ready
    if (
      image.currentSrc !== selected ||
      image.naturalWidth !== intrinsicSize ||
      image.naturalHeight !== intrinsicSize
    )
      throw new Error(
        'Native art direction selected the wrong image or density',
      )
    const original = root.outerHTML
    const native = compareNative
      ? await screenshotPixels(await readNative(root.id))
      : undefined
    const authoredChange =
      behavior.startsWith('clone-') || behavior === 'image-error-hook'
    const unchanged = () =>
      root.outerHTML === original && image.currentSrc === selected
    const expectedRequests = resource ? [selected] : []
    let capture
    try {
      try {
        capture = await renderer.capture(
          behavior === 'image-root' ? image : root,
        )
      } catch (error) {
        if (
          behavior === 'selected-error' &&
          error.message === 'Image could not be loaded' &&
          requests.join('\n') === expectedRequests.join('\n') &&
          unchanged()
        )
          return true
        throw error
      }
      if (behavior === 'selected-error')
        throw new Error('Capture accepted an invalid selected art direction')
      const { width, height, data } = await capture.toImageData()
      const usePinnedDensity =
        (explicitDensity || preserveWidthDensity) &&
        !authoredChange &&
        !ambiguousDensity
      const expected =
        changesSizes || ambiguousDensity
          ? 'lime'
          : authoredChange || ambiguousWidth
            ? 'magenta'
            : 'blue'
      const edge = changesSizes || ambiguousWidth ? 25 : 20
      const mismatch = data.findIndex((channel, index) => {
        if (native) return channel !== native.data[index]
        const x = Math.floor(index / 4) % size
        const y = Math.floor(index / 4 / size)
        if (x < edge || x >= size - edge || y < edge || y >= size - edge)
          return channel !== colors.white[index % 4]
        const pixel =
          expected === 'blue' && x === 20 && y === 20
            ? [0, 23, 255, 255]
            : colors[expected]
        return channel !== pixel[index % 4]
      })
      if (width !== size || height !== size || mismatch !== -1) {
        const pixel = Math.floor(mismatch / 4)
        const frozen = new DOMParser().parseFromString(
          decodeURIComponent(
            (await capture.toSvg()).split(',').slice(1).join(','),
          ),
          'image/svg+xml',
        )
        const frozenImage = frozen.querySelector('img')
        const frozenSource = frozen.querySelector('source')
        let nativeAfter
        if (native && readLiveNative) {
          try {
            nativeAfter = await screenshotPixels(await readLiveNative(root.id))
          } catch {
            // Preserve the original mismatch when a diagnostic screenshot fails.
          }
        }
        const diagnosis = {
          size: [width, height],
          actual: Array.from(data.slice(4 * pixel, 4 * pixel + 4)),
          native:
            native && Array.from(native.data.slice(4 * pixel, 4 * pixel + 4)),
          nativeAfter:
            nativeAfter &&
            Array.from(nativeAfter.data.slice(4 * pixel, 4 * pixel + 4)),
          sourceStillSelected: image.currentSrc === selected,
          naturalSize: [image.naturalWidth, image.naturalHeight],
          imageBox: [
            image.getBoundingClientRect().width,
            image.getBoundingClientRect().height,
          ],
          frozenSourcePinned:
            frozenSource?.getAttribute('srcset') === wide + descriptor,
          frozenSourceSizes: frozenSource?.getAttribute('sizes'),
          frozenImageSrcMatches: frozenImage?.getAttribute('src') === wide,
        }
        throw new Error(
          `${mode} did not preserve the ${expected} art direction and image box. First differing pixel at ${pixel % size}, ${Math.floor(pixel / size)}: ${JSON.stringify(diagnosis)}`,
        )
      }
      const svg = await capture.toSvg()
      const xml = new DOMParser().parseFromString(
        decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
        'image/svg+xml',
      )
      const copied = xml.querySelector('img')
      const copiedSource = xml.querySelector('source')
      const hasOtherSources = Array.from(xml.querySelectorAll('source')).some(
        (source) => source !== copiedSource && source.getAttribute('srcset'),
      )
      if (
        !copied ||
        copied.getAttribute('srcset') ||
        (usePinnedDensity &&
          (copied.hasAttribute('src') ||
            copiedSource?.getAttribute('srcset') !== wide + descriptor ||
            (preserveWidthDensity &&
              copiedSource.getAttribute('sizes') !== '20px') ||
            copiedSource.hasAttribute('media') ||
            hasOtherSources)) ||
        (ambiguousDensity &&
          (copiedSource?.getAttribute('media') !== wideSource.media ||
            !hasOtherSources)) ||
        (!authoredChange &&
          !ambiguousWidth &&
          density === 1 &&
          (copied.getAttribute('src') !== wide ||
            copiedSource?.getAttribute('srcset') ||
            hasOtherSources)) ||
        (authoredChange &&
          !changesSizes &&
          copiedSource?.getAttribute('srcset') !== authored) ||
        ((changesSizes || ambiguousWidth) &&
          xml.querySelector('source + source')?.getAttribute('sizes') !==
            '10px')
      )
        throw new Error(
          'Serialized picture did not preserve the selected resource contract',
        )
      if (
        changes !== Number(authoredChange) ||
        requests.join('\n') !== expectedRequests.join('\n') ||
        !unchanged()
      )
        throw new Error(
          'Art direction changed its source, callbacks or resource requests',
        )
      return true
    } finally {
      capture?.dispose()
    }
  } finally {
    renderer.dispose()
    root.remove()
    if (resource) URL.revokeObjectURL(selected)
  }
}
