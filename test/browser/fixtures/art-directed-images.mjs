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

function swatch(name, density) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = intrinsicSize * density
  const context = canvas.getContext('2d')
  context.fillStyle = name
  context.fillRect(0, 0, canvas.width, canvas.height)
  if (name === 'blue') {
    context.fillStyle = '#0017ff'
    context.fillRect(0, 0, density, density)
  }
  return canvas.toDataURL()
}

export async function checkArtDirectedImage({ createRenderer }, mode) {
  const density = mode === 'non-unit-density' ? 2 : 1
  const descriptor = mode === 'scale-down' ? '' : ` ${density}x`
  const fallback = swatch('red', 1)
  const blue = swatch('blue', density)
  const narrow = swatch('lime', density)
  const authored = swatch('magenta', 1)
  const resource = ['selected-resource', 'selected-error'].includes(mode)
    ? await (await fetch(blue)).blob()
    : undefined
  const selected = resource ? URL.createObjectURL(resource) : blue
  const root = document.createElement('div')
  root.style.cssText = `width:${size}px;height:${size}px;background:white`
  const picture = document.createElement('picture')
  const wideSource = document.createElement('source')
  wideSource.media = `(min-width: ${Math.floor(innerWidth / 2)}px)`
  wideSource.srcset = selected + descriptor
  const narrowSource = document.createElement('source')
  narrowSource.media = '(max-width: 100px)'
  narrowSource.srcset = narrow + descriptor
  const image = document.createElement('img')
  image.style.cssText = `width:${size}px;height:${size}px;display:block;background:white;object-fit:${mode === 'scale-down' ? 'scale-down' : 'none'}`
  const ready = new Promise((resolve, reject) => {
    image.onload = () => {
      if (image.currentSrc === selected) resolve()
    }
    image.onerror = () =>
      reject(new Error('Native art direction could not be loaded'))
  })
  if (mode !== 'srcset-only') image.src = fallback
  if (mode === 'lazy') image.loading = 'lazy'
  picture.append(wideSource, narrowSource, image)
  root.append(picture)
  if (mode === 'image-error-hook') {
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
  const renderer = createRenderer({
    skipFonts: true,
    pixelRatio: 1,
    onClone:
      mode === 'clone-source'
        ? async ({ root: copy }) => {
            await Promise.resolve()
            change(copy.querySelector('source'))
          }
        : undefined,
    onCloneNode:
      mode === 'clone-node-source'
        ? (original, copy) => {
            if (original === wideSource) change(copy)
          }
        : undefined,
    onImageErrorHandler:
      mode === 'image-error-hook'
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
        return mode === 'selected-error'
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
    const authoredChange =
      mode.startsWith('clone-') || mode === 'image-error-hook'
    const unchanged = () =>
      root.outerHTML === original && image.currentSrc === selected
    const expectedRequests = resource ? [selected] : []
    let capture
    try {
      try {
        capture = await renderer.capture(mode === 'image-root' ? image : root)
      } catch (error) {
        if (
          mode === 'selected-error' &&
          error.message === 'Image could not be loaded' &&
          requests.join('\n') === expectedRequests.join('\n') &&
          unchanged()
        )
          return true
        throw error
      }
      if (mode === 'selected-error')
        throw new Error('Capture accepted an invalid selected art direction')
      const { width, height, data } = await capture.toImageData()
      const expected = authoredChange
        ? 'magenta'
        : density === 1
          ? 'blue'
          : 'lime'
      if (
        width !== size ||
        height !== size ||
        !data.every((channel, index) => {
          const x = Math.floor(index / 4) % size
          const y = Math.floor(index / 4 / size)
          if (x < 20 || x >= 40 || y < 20 || y >= 40)
            return channel === colors.white[index % 4]
          const pixel =
            expected === 'blue' && x === 20 && y === 20
              ? [0, 23, 255, 255]
              : colors[expected]
          return channel === pixel[index % 4]
        })
      )
        throw new Error(
          `${mode} did not preserve the ${expected} art direction and image box`,
        )
      const svg = await capture.toSvg()
      const xml = new DOMParser().parseFromString(
        decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
        'image/svg+xml',
      )
      const copied = xml.querySelector('img')
      if (
        !copied ||
        copied.getAttribute('srcset') ||
        (!authoredChange &&
          density === 1 &&
          (copied.getAttribute('src') !== blue ||
            Array.from(xml.querySelectorAll('source')).some((source) =>
              source.getAttribute('srcset'),
            ))) ||
        (authoredChange &&
          xml.querySelector('source')?.getAttribute('srcset') !== authored)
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
