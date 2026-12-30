const colors = ['red', 'green', 'blue']
const expectedColors = [
  [255, 0, 0, 255],
  [0, 128, 0, 255],
  [0, 0, 255, 255],
]
const origins = [16384, 17476]

export function mountOriginalRows(layout = 'absolute') {
  const root = document.createElement('div')
  const absolute = layout === 'absolute'
  root.style.cssText =
    (absolute ? 'position:relative;' : '') +
    'width:1024px;height:18000px;overflow:hidden'
  for (let index = 0; index < 900; index += 1) {
    const band = document.createElement('div')
    band.style.cssText =
      (absolute ? 'position:absolute;left:0;top:' + index * 20 + 'px;' : '') +
      'width:1024px;height:20px;background:' +
      colors[index % 3]
    if (!absolute) root.append('\n  ')
    root.append(band)
  }
  document.body.append(root)
  return root
}

function read(
  canvas,
  x = 0,
  y = 0,
  width = canvas.width,
  height = canvas.height,
) {
  return canvas.getContext('2d').getImageData(x, y, width, height)
}

function differences(actual, expected) {
  if (actual.width !== expected.width || actual.height !== expected.height)
    throw new Error(
      'Unexpected region dimensions ' + [actual.width, actual.height],
    )
  let count = 0
  for (let index = 0; index < actual.data.length; index += 1)
    if (actual.data[index] !== expected.data[index]) count += 1
  return count
}

function compareRows(canvas, origin) {
  const { data, width, height } = read(canvas)
  let count = 0
  for (let y = 0; y < height; y += 1) {
    const expected = expectedColors[Math.floor((origin + y) / 20) % 3]
    for (let x = 0; x < width; x += 1) {
      const start = (y * width + x) * 4
      for (let channel = 0; channel < 4; channel += 1)
        if (data[start + channel] !== expected[channel]) count += 1
    }
  }
  return count
}

export async function checkOriginalRegions(api, native, layout) {
  const root = mountOriginalRows(layout)
  const before = root.outerHTML
  const regionOutputs = []
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    onEvent(event) {
      if (event.type === 'output' && event.output.kind === 'region')
        regionOutputs.push(event.output)
    },
  })
  const nativePixels = []
  const contexts = []
  let decodes = 0
  let capture
  try {
    if (native) {
      for (let index = 0; index < origins.length; index += 1) {
        const origin = origins[index]
        window.scrollTo(0, origin)
        // eslint-disable-next-line no-await-in-loop
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        )
        if (window.scrollY !== origin)
          throw new Error('Could not reach native region ' + origin)
        // eslint-disable-next-line no-await-in-loop
        nativePixels.push(await native())
      }
      window.scrollTo(0, 0)
    }
    capture = await renderer.capture(root)
    const svg = await capture.toSvg()
    const sourceUnchanged = root.outerHTML === before
    root.remove()

    const getContext = HTMLCanvasElement.prototype.getContext
    const src = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      'src',
    )
    HTMLCanvasElement.prototype.getContext = function (...args) {
      contexts.push([this.width, this.height])
      return Reflect.apply(getContext, this, args)
    }
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      ...src,
      set(value) {
        decodes += 1
        Reflect.apply(src.set, this, [value])
      },
    })
    let tiles
    try {
      tiles = await Promise.all(
        origins.map((y) =>
          capture.toCanvas({ region: { x: 0, y, width: 1024, height: 500 } }),
        ),
      )
    } finally {
      HTMLCanvasElement.prototype.getContext = getContext
      Object.defineProperty(HTMLImageElement.prototype, 'src', src)
    }
    return {
      captureSize: [capture.width, capture.height],
      regionRequiresFullRaster: capture.regionRequiresFullRaster,
      regionOutputs,
      sourceUnchanged,
      frozenUnchanged: svg === (await capture.toSvg()),
      contexts,
      decodes,
      tiles: tiles.map((canvas, index) => ({
        origin: origins[index],
        size: [canvas.width, canvas.height],
        analyticalDifferences: compareRows(canvas, origins[index]),
        nativeDifferences: nativePixels[index]
          ? differences(read(canvas), nativePixels[index])
          : undefined,
      })),
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
}

export async function checkDecimalRegions(api, pixelRatio) {
  const root = document.createElement('div')
  root.style.cssText =
    'width:80px;height:80px;background:linear-gradient(45deg,red,blue)'
  document.body.append(root)
  const renderer = api.createRenderer({
    pixelRatio,
    canvasWidth: 100 / pixelRatio,
    canvasHeight: 100 / pixelRatio,
    skipFonts: true,
  })
  try {
    const capture = await renderer.capture(root)
    root.remove()
    const full = await capture.toCanvas()
    const cases = [
      [18.4, 8, 0.8, 0.8, 23, 10, 1, 1],
      [8, 18.4, 0.8, 0.8, 10, 23, 1, 1],
      // A repeating span cannot share a safe integer scale with the origin.
      [18.4, 8, 1 / 3, 0.8, 23, 10, 1, 1],
      [8, 18.4, 0.8, 80 / 3, 10, 23, 1, 34],
      [18.3, 8, 80 / 3, 0.8, 22, 10, 35, 1],
      [18.399999999999995, 8, 1 / 3, 0.8, 22, 10, 2, 1],
      [18.399999999999995, 8, 0.8, 0.800000000000002, 22, 10, 2, 2],
    ]
    const matches = await Promise.all(
      cases.map(async ([x, y, width, height, left, top, w, h]) => {
        const tile = await capture.toCanvas({ region: { x, y, width, height } })
        const expected = read(full, left, top, w, h)
        return differences(read(tile), expected) === 0
      }),
    )
    // If the span is too small for decimal scaling, keep both original
    // bounds together. Moving the first one alone can leave an empty tile.
    const narrow = await capture.toCanvas({
      region: { x: 18.4, y: 8, width: Number.EPSILON, height: 0.8 },
    })
    // Rounding the sum can hide a span just over one output pixel.
    // Correcting only the start in that case would shrink it to one pixel.
    const over = await capture.toCanvas({
      region: { x: 18.4, y: 8, width: 0.800000000000002, height: 0.8 },
    })
    return { matches, narrow: [narrow.width, narrow.height], over: over.width }
  } finally {
    renderer.dispose()
    root.remove()
  }
}

export async function checkMixedRegion(api) {
  const root = document.createElement('div')
  root.style.cssText =
    'width:80px;height:100px;position:relative;' +
    'background:repeating-linear-gradient(23deg,#592f6e80 0 3px,#b9ecddad 3px 7px)'
  const content = document.createElement('div')
  content.style.cssText =
    'position:absolute;left:11px;top:8px;width:50px;height:66px;' +
    'background:linear-gradient(45deg,#30f4b8,#ee644780);mix-blend-mode:multiply;' +
    'box-shadow:5px -3px 7px 1px #001e29a0;color:#fff;text-shadow:1px 2px #ee5000'
  content.textContent = 'Mixed region'
  root.append(content)
  document.body.append(root)

  const renderer = api.createRenderer({
    canvasWidth: 160,
    canvasHeight: 50,
    pixelRatio: 2,
    skipFonts: true,
  })
  let capture
  try {
    capture = await renderer.capture(root)
    const svg = await capture.toSvg()
    root.replaceChildren()
    root.remove()
    const region = { x: 3.125, y: 4.25, width: 30.25, height: 20.25 }
    const [a, b, full] = await Promise.all([
      capture.toCanvas({ region }),
      capture.toCanvas({ region }),
      capture.toCanvas(),
    ])
    const corner = await capture.toCanvas({
      region: { x: 79.9, y: 99.9, width: 0.1, height: 0.1 },
    })
    if (corner.width !== 1 || corner.height !== 1)
      throw new Error('Expected the last pixel of the 320x100 raster')
    const expected = read(full, 12, 4, 122, 21)
    const firstDifferences = differences(read(a), expected)
    let maximumDifference = 0
    let firstDifferenceIndex = -1
    const actual = read(b)
    for (let index = 0; index < actual.data.length; index += 1) {
      const difference = Math.abs(actual.data[index] - expected.data[index])
      if (difference && firstDifferenceIndex < 0) firstDifferenceIndex = index
      maximumDifference = Math.max(maximumDifference, difference)
    }
    a.getContext('2d').clearRect(0, 0, a.width, a.height)
    return {
      size: [b.width, b.height],
      cssSize: [b.style.width, b.style.height],
      firstDifferences,
      secondDifferences: differences(read(b), expected),
      maximumDifference,
      firstDifferenceIndex,
      fullUnchanged: differences(read(full, 12, 4, 122, 21), expected) === 0,
      independent:
        a !== b &&
        a !== full &&
        b !== full &&
        read(a).data.every((channel) => channel === 0),
      frozenUnchanged: svg === (await capture.toSvg()),
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
}

export async function checkScaledRegions(api) {
  const root = document.createElement('div')
  root.style.cssText =
    'position:relative;width:101px;height:101px;overflow:hidden;background:red'
  const rows = [
    [0, 30, 'rgb(255, 0, 0)'],
    [30, 60, 'rgb(0, 128, 0)'],
    [60, 101, 'rgb(0, 0, 255)'],
  ]
  rows.forEach(([top, end, color]) => {
    const row = document.createElement('div')
    row.style.cssText =
      `position:absolute;left:0;top:${top}px;width:101px;` +
      `height:${end - top}px;background:${color}`
    root.append(row)
  })
  document.body.append(root)
  const renderer = api.createRenderer({
    pixelRatio: 2,
    skipFonts: true,
  })
  let capture
  try {
    capture = await renderer.capture(root)
    root.remove()
    const full = await capture.toCanvas()
    const region = { x: 0, y: 14.5, width: 51, height: 50.25 }
    const tile = await capture.toCanvas({ region })
    const expected = full
      .getContext('2d')
      .getImageData(0, 29, tile.width, tile.height)
    const actual = tile
      .getContext('2d')
      .getImageData(0, 0, tile.width, tile.height)
    let differentChannels = 0
    for (let index = 0; index < actual.data.length; index += 1)
      if (actual.data[index] !== expected.data[index]) differentChannels += 1
    return {
      size: [tile.width, tile.height],
      differentChannels,
      fullSize: [full.width, full.height],
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
}

export async function checkBorderShapeRegion(api, target) {
  const root = document.createElement('div')
  root.style.cssText = 'width:64px;height:64px;overflow:hidden'
  ;['red', 'blue'].forEach((color) => {
    const row = root.appendChild(document.createElement('div'))
    row.style.cssText = `width:64px;height:32px;background:${color}`
  })
  const box = target === 'root' ? root : root.firstElementChild
  box.style.setProperty('border-shape', 'inset(8px)')
  document.body.append(root)
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  try {
    const capture = await renderer.capture(root)
    root.remove()
    const region = { x: 0, y: 0, width: 64, height: 32 }
    const tile = await capture.toCanvas({ region })
    const full = await capture.toCanvas()
    const actual = read(tile)
    const expected = read(full, 0, 0, 64, 32)
    const supported = CSS.supports('border-shape', 'inset(8px)')
    return (
      capture.regionRequiresFullRaster === supported &&
      actual.data[3] === (supported ? 0 : 255) &&
      actual.data[(16 * 64 + 32) * 4] === 255 &&
      differences(actual, expected) === 0
    )
  } finally {
    renderer.dispose()
    root.remove()
  }
}

export async function checkResizeRegion(api, resize, target = 'root') {
  const root = document.createElement('div')
  root.style.cssText = 'width:40px;height:40px;overflow:hidden'
  ;['red', 'rgb(200,180,160)'].forEach((color) => {
    const row = root.appendChild(document.createElement('div'))
    row.style.cssText = `width:40px;height:20px;background:${color}`
  })
  const box = target === 'root' ? root : root.lastElementChild
  box.style.resize = resize
  document.body.append(root)
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  try {
    const capture = await renderer.capture(root)
    root.remove()
    const region = { x: 20, y: 20, width: 20, height: 20 }
    const tile = await capture.toCanvas({ region })
    const full = await capture.toCanvas()
    return {
      requiresFull: capture.regionRequiresFullRaster,
      differences: differences(read(tile), read(full, 20, 20, 20, 20)),
    }
  } finally {
    renderer.dispose()
    root.remove()
  }
}
