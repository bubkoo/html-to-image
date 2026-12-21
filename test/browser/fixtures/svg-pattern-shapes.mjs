const namespace = 'http://www.w3.org/2000/svg'
const sampleWidth = 80
const sampleHeight = 20
const orange = [255, 165, 0, 255]

export function createSVGPatternShapes() {
  const asset = '/test/browser/fixtures/svg-relative-paint/assets/sprite.svg'
  const remote = new URL(asset, document.baseURI).href
  const createBlob = (content) =>
    URL.createObjectURL(
      new Blob(['<svg xmlns="' + namespace + '">' + content + '</svg>'], {
        type: 'image/svg+xml',
      }),
    )
  const replacement =
    '<pattern id="paint" patternUnits="userSpaceOnUse" width="20" height="20"><rect width="20" height="20" fill="orange"/></pattern>'
  const paint = createBlob(replacement.replace('orange', 'green'))
  const carrier = createBlob(
    '<g id="circle"><circle cx="10" cy="10" r="10" fill="url(' +
      paint +
      '#paint) purple"/></g><g id="ellipse"><ellipse cx="10" cy="10" rx="10" ry="6" fill="url(' +
      remote +
      '#paint) purple"/></g>',
  )
  const root = document.createElement('div')
  root.id = 'aligned-svg-pattern-shapes'
  root.style.cssText =
    'position:relative;top:0;left:0;width:80px;height:20px;background:white'
  root.innerHTML =
    '<svg xmlns="' +
    namespace +
    '" width="80" height="20" style="display:block">' +
    '<use href="' +
    carrier +
    '#circle"/><use x="20" href="' +
    carrier +
    '#ellipse"/>' +
    '<circle cx="50" cy="10" r="10" fill="url(' +
    paint +
    '#paint) purple"/>' +
    '<rect x="60" width="20" height="20" fill="lime"/></svg>'
  const backdrop = document.createElement('div')
  backdrop.id = root.id + '-viewport'
  backdrop.style.cssText =
    'position:absolute;top:0;left:0;width:80px;height:20px;background:white'
  const origin = document.createElement('div')
  origin.style.position = 'relative'
  origin.append(root)
  backdrop.append(origin)
  document.body.append(backdrop)
  return {
    root,
    origin,
    backdrop,
    paint,
    remote,
    replacement,
    dispose() {
      backdrop.remove()
      URL.revokeObjectURL(carrier)
      URL.revokeObjectURL(paint)
    },
  }
}

export async function checkSVGPatternShapePixels(api, readNative) {
  const { root, origin, backdrop, paint, remote, replacement, dispose } =
    createSVGPatternShapes()
  const uses = Array.from(root.querySelectorAll('use'))
  const method = HTMLCanvasElement.prototype.getContext
  const readbacks = []
  HTMLCanvasElement.prototype.getContext = function (type, options, ...rest) {
    if (
      type === '2d' &&
      this.width === sampleWidth * 2 &&
      this.height === sampleHeight * 2
    )
      readbacks.push(options?.willReadFrequently === true)
    return Reflect.apply(method, this, [type, options, ...rest])
  }
  try {
    const deadline = Date.now() + 3500
    while (!uses.every((use) => use.getBBox().width === 20)) {
      if (Date.now() >= deadline)
        throw new Error('Native external SVG shape geometry did not load')
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const markup = root.outerHTML
    const native = await readNative(backdrop.id)
    const readbackStart = readbacks.length
    const options = { skipFonts: true, pixelRatio: 2, backgroundColor: 'white' }
    const direct = await api.toImageData(root, options)
    const selectedReadback = readbacks.slice(readbackStart).some(Boolean)
    const at = (image, x) => {
      const offset = 4 * (20 * image.width + x * 2)
      return Array.from(image.data.slice(offset, offset + 4))
    }
    const same = (first, second) => first.every((v, i) => v === second[i])
    const differentChannels = direct.data.reduce(
      (count, value, index) => count + Number(value !== native.data[index]),
      0,
    )
    const override = await api.toImageData(root, {
      ...options,
      resources: {
        resolve({ url }) {
          if (url === paint || url === remote)
            return new Blob(
              ['<svg xmlns="' + namespace + '">' + replacement + '</svg>'],
              {
                type: 'image/svg+xml',
              },
            )
        },
      },
    })
    const reason = new Error('Declined a shape paint resource')
    let exactRejection = false
    try {
      await api.toImageData(root, {
        ...options,
        resources: {
          resolve({ url }) {
            if (url === paint) throw reason
          },
        },
      })
    } catch (error) {
      exactRejection =
        error.name === 'ResourceResolverError' && error.cause === reason
    }
    const unchanged = root.outerHTML === markup
    const fractional = []
    const offsets = [
      [0.25, 0.25],
      [0.125, 0.375],
    ]
    for (let index = 0; index < offsets.length; index += 1) {
      const [left, top] = offsets[index]
      origin.style.left = left + 'px'
      origin.style.top = top + 'px'
      // The native crop remains on the integer viewport, independent of the source offset.
      // eslint-disable-next-line no-await-in-loop
      const expected = await readNative(backdrop.id)
      const start = readbacks.length
      const renderer = api.createRenderer(options)
      // eslint-disable-next-line no-await-in-loop
      const capture = await renderer.capture(root)
      try {
        // eslint-disable-next-line no-await-in-loop
        const saved = await capture.toSvg()
        // eslint-disable-next-line no-await-in-loop
        const image = await capture.toImageData()
        // eslint-disable-next-line no-await-in-loop
        const stored = await capture.toSvg()
        fractional.push({
          differentChannels: image.data.reduce(
            (count, value, at) => count + Number(value !== expected.data[at]),
            0,
          ),
          readback: readbacks.slice(start).some(Boolean),
          publicStable:
            saved === stored &&
            decodeURIComponent(saved).includes('viewBox="0 0 80 20"'),
        })
      } finally {
        capture.dispose()
        renderer.dispose()
      }
    }

    const svg = root.firstElementChild
    svg.style.position = 'relative'
    svg.style.left = '0.25px'
    const independentStart = readbacks.length
    await api.toImageData(root, options)
    const independentChildReadback = readbacks
      .slice(independentStart)
      .some(Boolean)
    svg.setAttribute('width', '79')
    const compareChild = async () => {
      const expected = await readNative(backdrop.id)
      const start = readbacks.length
      const image = await api.toImageData(root, options)
      return {
        readback: readbacks.slice(start).some(Boolean),
        differentChannels: image.data.reduce(
          (count, value, index) =>
            count + Number(value !== expected.data[index]),
          0,
        ),
      }
    }
    const translatedChild = await compareChild()
    origin.style.left = '0'
    origin.style.top = '0'
    const translatedChildAtAlignedOrigin = await compareChild()
    svg.style.removeProperty('position')
    svg.style.removeProperty('left')
    svg.setAttribute('width', '79.25')
    const fractionalChildSize = await compareChild()
    svg.setAttribute('width', '80')
    svg.setAttribute('viewBox', '0.125 0 80 20')
    const viewBoxTranslation = await compareChild()
    svg.setAttribute('viewBox', '0.125 0 81 20')
    svg.setAttribute('preserveAspectRatio', 'none')
    const viewBoxScale = await compareChild()
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
    const viewBoxMeet = await compareChild()
    svg.removeAttribute('preserveAspectRatio')
    const viewBoxDefaultMeet = await compareChild()
    svg.setAttribute('preserveAspectRatio', 'xMinYMax meet')
    const viewBoxCornerMeet = await compareChild()
    svg.setAttribute('preserveAspectRatio', 'xMaxYMin slice')
    const viewBoxSlice = await compareChild()
    svg.removeAttribute('preserveAspectRatio')
    const originalStyle = svg.getAttribute('style')
    svg.setAttribute('width', '40')
    svg.setAttribute('height', '14')
    svg.setAttribute('viewBox', '.125 0 40 14')
    svg.style.cssText =
      'display:block;position:absolute;left:4px;top:2px;scale:1.125;transform-origin:0 0'
    const cssScaledViewport = await compareChild()
    svg.style.removeProperty('scale')
    svg.style.transform = 'scale(1.125)'
    const cssTransformScaleViewport = await compareChild()
    svg.style.transform = 'translateX(0.25px) scale(1.125)'
    const translatedTransformViewport = await compareChild()
    svg.style.removeProperty('transform')
    svg.style.setProperty('scale', '1.123')
    const arbitraryScale = await compareChild()
    svg.setAttribute('width', '80')
    svg.setAttribute('height', '20')
    svg.setAttribute('style', originalStyle)
    svg.removeAttribute('viewBox')
    root.append(document.createTextNode('Visible text'))
    const textStart = readbacks.length
    await api.toImageData(root, options)
    const textReadback = readbacks.slice(textStart).some(Boolean)
    root.lastChild.remove()
    root.append(document.createElement('span'))
    const mixedStart = readbacks.length
    await api.toImageData(root, options)
    const mixedReadback = readbacks.slice(mixedStart).some(Boolean)
    return {
      differentChannels,
      dimensions: [direct.width, direct.height],
      nativeDimensions: [native.width, native.height],
      originalPaint: [10, 30, 50].every((x) =>
        same(at(direct, x), at(native, x)),
      ),
      positiveControl: same(at(native, 70), [0, 255, 0, 255]),
      overrides: [10, 30, 50].every((x) => same(at(override, x), orange)),
      exactRejection,
      selectedReadback,
      fractional,
      independentChildReadback,
      translatedChild,
      translatedChildAtAlignedOrigin,
      fractionalChildSize,
      viewBoxTranslation,
      viewBoxScale,
      viewBoxMeet,
      viewBoxDefaultMeet,
      viewBoxCornerMeet,
      viewBoxSlice,
      cssScaledViewport,
      cssTransformScaleViewport,
      translatedTransformViewport,
      arbitraryScale,
      textReadback,
      mixedReadback,
      unchanged,
    }
  } finally {
    HTMLCanvasElement.prototype.getContext = method
    dispose()
  }
}
