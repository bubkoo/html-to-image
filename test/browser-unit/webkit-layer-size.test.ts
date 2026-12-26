import { beforeEach, expect, test, vi } from 'vitest'
import { server } from 'vitest/browser'
import { createRenderer } from '../../src'
import { backgroundEdgeAlpha } from '../../src/capture-raster'
import { staticBitmapSize } from '../../src/snapshot-density'

// The source suite runs at 1x. Substitute only the source device ratio.
// The package suite also checks the pixels in a real 2x WebKit context.
vi.mock(import('../../src/webkit-fractional-grid.js'), async (original) => ({
  ...(await original()),
  sourceWebKitRatio: () => 2,
}))

beforeEach(() => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/27.2 Safari/605.1.15',
  )
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
  vi.spyOn(navigator, 'vendor', 'get').mockReturnValue('Apple Computer, Inc.')
})

test('predicts a single half-row alpha for each sampling mode and crop', () => {
  // Both tiles have the same source rectangle. In float precision the
  // reconstructed widths are 216.00001525878906 and exactly 264.
  const crop = { width: 400 - 2 ** -15, height: 640 }
  expect(backgroundEdgeAlpha(false, crop, 400, 640, 216, 345.5)).toBe(63)
  expect(backgroundEdgeAlpha(false, crop, 400, 640, 264, 422.5)).toBe(127)
  expect(backgroundEdgeAlpha(true, crop, 400, 640, 216, 345.5)).toBe(128)
  expect(backgroundEdgeAlpha(true, crop, 400, 640, 264, 422.5)).toBe(128)

  // A full source needs no extra clip even when float scaling overshoots.
  const full = { width: 336, height: 512 }
  expect(backgroundEdgeAlpha(false, full, 336, 512, 96, 146.5)).toBe(127)
  // Vertical overflow stays outside this proof. Any unexpected measured
  // coverage will still discard the private surface.
  const both = { width: 800 - 2 ** -14, height: 1200 }
  expect(backgroundEdgeAlpha(false, both, 800, 1200, 453, 679.5)).toBe(127)
})

test.runIf(server.browser === 'webkit').each([
  { mode: 'natural', route: ['sync', 'svg', 'svg'] },
  { mode: 'explicit', route: ['svg', 'svg', 'svg'] },
  { mode: 'scaled', route: ['svg', 'svg', 'svg'] },
  { mode: 'offset', route: ['svg', 'svg', 'svg'] },
  { mode: 'private load failure', route: ['sync', 'svg', 'svg', 'svg'] },
])('prepares a 1x PNG on a 2x device for $mode', async ({ mode, route }) => {
  const bitmap = document.createElement('canvas')
  bitmap.width = 640
  bitmap.height = 201
  const context = bitmap.getContext('2d')!
  context.fillStyle = '#c83214'
  context.fillRect(0, 0, bitmap.width, bitmap.height)
  context.clearRect(15, 15, 1, 1)
  const url = bitmap.toDataURL()
  const root = document.createElement('div')
  root.style.cssText = 'width:16px;height:16px;background:blue'
  const child = document.createElement('div')
  child.style.cssText = 'width:16px;height:16px'
  child.style.backgroundImage = `url("${url}")`
  if (mode === 'scaled') child.style.backgroundSize = '320px auto'
  if (mode === 'offset') child.style.backgroundPosition = '1px 1px'
  root.append(child)
  document.body.append(root)
  const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
  try {
    const capture = await renderer.capture(root, {
      stabilizationAttempts: mode === 'explicit' ? 3 : undefined,
    })
    try {
      const svg = await capture.toSvg()
      child.style.background = 'green'
      root.remove()
      const set = Object.getOwnPropertyDescriptor(
        HTMLImageElement.prototype,
        'src',
      )!.set!
      const loads: string[] = []
      const setSource = vi
        .spyOn(HTMLImageElement.prototype, 'src', 'set')
        .mockImplementation(function (this: HTMLImageElement, src: string) {
          const sync = src.includes('decoding%3D%22sync%22')
          loads.push(
            sync
              ? 'sync'
              : src.startsWith('data:image/svg+xml')
                ? 'svg'
                : 'direct',
          )
          if (sync && mode === 'private load failure') {
            this.dispatchEvent(new Event('error'))
            return
          }
          set.call(this, src)
        })
      const pixels = await capture.toImageData()
      expect(loads).toEqual(route)
      expect(await capture.toSvg()).toBe(svg)
      const original = decodeURIComponent(svg.slice(svg.indexOf(',') + 1))
      expect(original).not.toContain('decoding="sync"')
      setSource.mock.calls.slice(1).forEach(([src]) => {
        const xml = decodeURIComponent(src.slice(src.indexOf(',') + 1))
        expect(xml.replace(/^<!-- html-to-image retry [^>]*-->/, '')).toBe(
          original,
        )
      })
      if (mode === 'natural') {
        expect(Array.from(pixels.data.slice(0, 4))).toEqual([200, 50, 20, 255])
        expect(Array.from(pixels.data.slice(-4))).toEqual([0, 0, 255, 255])
      }
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    root.remove()
  }
})

test.runIf(server.browser === 'webkit').each([
  { mode: 'explicit auto', first: 'sync' },
  { mode: 'shared size', first: 'svg' },
  { mode: 'radial gradient', first: 'svg' },
  { mode: 'root layers', first: 'svg' },
  { mode: 'explicit attempts', first: 'svg' },
])('preserves second-layer sizing for $mode', async ({ mode, first }) => {
  const bitmap = document.createElement('canvas')
  bitmap.width = 640
  bitmap.height = 201
  const context = bitmap.getContext('2d')!
  context.fillStyle = '#c83214'
  context.fillRect(0, 0, bitmap.width, bitmap.height)
  const url = bitmap.toDataURL('image/jpeg')

  const root = document.createElement('div')
  root.style.cssText = 'width:96px;height:64px;background:black'
  const layer = mode === 'root layers' ? root : document.createElement('div')
  if (layer !== root) {
    layer.style.cssText = 'width:96px;height:64px'
    root.append(layer)
  }
  const gradient = mode === 'radial gradient' ? 'radial' : 'linear'
  layer.style.backgroundImage = `${gradient}-gradient(blue,blue),url("${url}")`
  layer.style.backgroundRepeat = 'no-repeat, no-repeat'
  layer.style.backgroundSize =
    mode === 'shared size' ? '4px 16px' : '4px 16px, auto'
  document.body.append(root)
  const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
  try {
    const capture = await renderer.capture(root, {
      stabilizationAttempts: mode === 'explicit attempts' ? 2 : undefined,
    })
    try {
      const svg = await capture.toSvg()
      // The decision must survive source edits and removal. Shared sizes can
      // look just like explicit auto in the serialized clone.
      layer.style.backgroundSize =
        mode === 'shared size' ? '4px 16px, auto' : '4px 16px'
      root.remove()
      const set = Object.getOwnPropertyDescriptor(
        HTMLImageElement.prototype,
        'src',
      )!.set!
      const route: string[] = []
      vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(
        function (this: HTMLImageElement, src: string) {
          if (src === url) route.push('direct')
          if (src.startsWith('data:image/svg+xml')) {
            const xml = decodeURIComponent(src.slice(src.indexOf(',') + 1))
            route.push(xml.includes('decoding="sync"') ? 'sync' : 'svg')
          }
          set.call(this, src)
        },
      )
      await capture.toImageData()
      expect(route).toEqual([first, 'svg'])
      await capture.toPng()
      expect(route).toEqual([first, 'svg'])
      expect(await capture.toSvg()).toBe(svg)
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    root.remove()
  }
})

test
  .runIf(server.browser === 'webkit')
  .each([
    'half width',
    'rotated',
    'rotated snapped',
    'rotated offset',
    'rotated cleared child',
    'rotated full width',
    'rotated quality unavailable',
    'rotated half row',
    'rotated covered',
    'rotated covered unrotated decode',
    'plain covered',
    'rotated half row translucent',
    'rotated half row empty draw',
    'rotated half row missing edge',
    'rotated half row unrotated decode',
    'rotated half row extra gap',
    'rotated half row long tail',
    'rotated half row tail pixel',
    'rotated half row tail missing edge',
    'rotated half row alpha 63',
    'rotated half row with clip',
    'rotated half row with clip alpha 127',
    'rotated half row with clip bad pixel',
    'rotated integer gap',
    'plain half row',
    'plain rounded scale',
    'plain translucent',
    'plain offset',
    'plain empty draw',
    'plain load error',
    'fractional height',
    'repeated',
    'quality unavailable',
    'explicit attempts',
  ])('samples only an eligible JPEG crop for %s', async (mode) => {
  const bitmap = document.createElement('canvas')
  bitmap.width = 640
  bitmap.height =
    mode === 'fractional height'
      ? 201
      : mode === 'rotated full width'
        ? 320
        : 400
  const context = bitmap.getContext('2d')!
  context.fillStyle = 'red'
  context.fillRect(0, 0, bitmap.width, bitmap.height)
  const rotated = mode.startsWith('rotated')
  let url = bitmap.toDataURL('image/jpeg')
  if (rotated) {
    // A big-endian EXIF orientation 8 swaps the decoded dimensions.
    const jpeg = atob(url.split(',')[1])
    const app1 = atob('/+EAIkV4aWYAAE1NACoAAAAIAAEBEgADAAAAAQAIAAAAAAAA')
    url =
      'data:image/jpeg;base64,' + btoa(jpeg.slice(0, 2) + app1 + jpeg.slice(2))
  }
  const root = document.createElement('div')
  const child = document.createElement('div')
  const covered = mode.includes('covered')
  const plain = mode.startsWith('plain')
  const integerGap = mode === 'rotated integer gap'
  const clipped = mode.includes('with clip')
  const badPixel = mode.endsWith('bad pixel')
  const badEdge = badPixel || mode.includes('alpha ')
  const tileHeight = clipped ? 345.5 : 422.5
  const tailPixel = mode === 'rotated half row tail pixel'
  const missingEdge = mode.endsWith('missing edge')
  const tall = plain || mode.includes('half row') || covered || integerGap
  const rounded = mode === 'plain rounded scale'
  const viewport = () => {
    if (rounded) return [168, 106]
    if (clipped) return [216, 347]
    if (integerGap) return [160, 423]
    if (mode.includes('tail')) return [264, 480]
    if (mode === 'rotated half row extra gap') return [264, 424]
    return [264, covered ? 422 : 423]
  }
  const [width, height] = viewport()
  const box = tall
    ? `width:${width}px;height:${height}px`
    : 'width:16px;height:16px'
  root.style.cssText = box + (tall ? ';background:lime' : ';background:black')
  child.style.cssText = box
  if (tall)
    child.style.backgroundColor = mode.endsWith('translucent')
      ? 'rgba(0,0,0,.5)'
      : mode === 'plain half row'
        ? '#25cf39'
        : 'black'
  child.style.backgroundImage = `url("${url}")`
  const tile =
    mode === 'rotated'
      ? 160
      : (rotated || tall) && bitmap.height === 400
        ? width
        : 320
  child.style.backgroundSize = `${tile}px auto`
  child.style.backgroundRepeat = mode === 'repeated' ? 'repeat' : 'no-repeat'
  root.append(child)
  const parent = document.createElement('div')
  if (mode.endsWith('offset')) parent.style.paddingTop = '0.25px'
  if (mode === 'rotated cleared child') {
    const obstacle = document.createElement('div')
    obstacle.style.cssText = 'float:left;width:2px;height:0.25px'
    parent.append(obstacle)
    child.style.clear = 'both'
  }
  parent.append(root)
  document.body.append(parent)
  if (mode === 'rotated cleared child')
    expect(
      child.getBoundingClientRect().top - root.getBoundingClientRect().top,
    ).toBe(0.25)
  const renderer = createRenderer({
    skipFonts: true,
    pixelRatio: 1,
    onEvent(event) {
      if (event.type !== 'stage' || event.stage !== 'serialize') return
      // Moving the live layout after cloning cannot change the sampled tile.
      if (mode === 'rotated snapped') parent.style.paddingTop = '0.25px'
      if (mode.endsWith('offset')) parent.style.paddingTop = '0px'
    },
  })
  try {
    const capture = await renderer.capture(root, {
      stabilizationAttempts: mode === 'explicit attempts' ? 2 : undefined,
    })
    try {
      const svg = await capture.toSvg()
      child.style.backgroundSize = 'auto'
      if (plain) child.style.backgroundColor = 'red'
      root.remove()
      const load = vi.spyOn(HTMLImageElement.prototype, 'src', 'set')
      if (mode === 'plain load error')
        load.mockImplementationOnce(function (this: HTMLImageElement) {
          this.dispatchEvent(new Event('error'))
        })
      const proto = CanvasRenderingContext2D.prototype
      const quality = vi.spyOn(proto, 'imageSmoothingQuality', 'set')
      if (mode.endsWith('quality unavailable'))
        quality.mockImplementation(() => {})
      const composite = vi.spyOn(proto, 'globalCompositeOperation', 'set')
      const getImageData = proto.getImageData
      const read = vi.spyOn(proto, 'getImageData')
      let injected = false
      if (badEdge) {
        // A different geometry's coverage must fail even for a single pixel.
        read.mockImplementation(function (
          this: CanvasRenderingContext2D,
          ...args
        ) {
          const data = Reflect.apply(getImageData, this, args)
          if (!injected && data.width === width && data.height === height) {
            const end = (Math.floor(tileHeight) + 1) * width * 4
            const start = end - (badPixel ? 4 : width * 4)
            for (let i = start + 3; i < end; i += 4)
              data.data[i] = clipped ? 127 : 63
            injected = true
          }
          return data
        })
      }
      const drawImage = proto.drawImage
      const draw = vi.spyOn(proto, 'drawImage')
      if (mode.endsWith('unrotated decode')) {
        vi.spyOn(
          HTMLImageElement.prototype,
          'naturalWidth',
          'get',
        ).mockReturnValue(640)
        vi.spyOn(
          HTMLImageElement.prototype,
          'naturalHeight',
          'get',
        ).mockReturnValue(400)
      }
      if (mode.endsWith('empty draw') || missingEdge || tailPixel)
        draw.mockImplementation(function (
          this: CanvasRenderingContext2D,
          image,
          ...args: number[]
        ) {
          const jpeg = image instanceof HTMLImageElement && image.src === url
          if (jpeg && mode.endsWith('empty draw')) return
          Reflect.apply(drawImage, this, [image, ...args])
          if (jpeg && missingEdge) this.clearRect(0, 422, 1, 1)
          if (jpeg && tailPixel) this.fillRect(width - 1, height - 1, 1, 1)
        })
      const pixels = await capture.toImageData()
      const calls = draw.mock.calls
      // Only the first eligible capture probes a 4x4 pattern. Neither draw
      // may touch the content canvas or count as a second JPEG render.
      const probe = calls[0][0] instanceof HTMLCanvasElement
      if (probe) {
        if (!tall) expect(mode).toBe('half width')
        const pattern = calls[0][0] as HTMLCanvasElement
        expect([pattern.width, pattern.height]).toEqual([4, 4])
        expect(calls.slice(0, 2)).toEqual([
          [pattern, 0, 0, 1, 1],
          [pattern, 1, 0, 1, 1],
        ])
        expect(draw.mock.contexts[0]).toBe(draw.mock.contexts[1])
        expect(draw.mock.contexts[0]).not.toBe(draw.mock.contexts[2])
      }
      const content = calls.slice(probe ? 2 : 0)
      const route = content.map(([image]) => {
        if (!(image instanceof HTMLImageElement)) return 'other'
        if (image.src === url) return 'jpeg'
        return image.src.startsWith('data:image/svg+xml') ? 'svg' : 'other'
      })
      if (mode === 'plain covered' || mode === 'plain half row' || rounded) {
        const rows = rounded ? 105 : 165
        expect(route).toEqual(['jpeg'])
        expect(quality).toHaveBeenCalledWith('high')
        expect(content[0].slice(1)).toEqual([
          0,
          0,
          Math.fround(width / Math.fround(width / 640)),
          // A FloatSize scale of 168/640 gives a source extent just above 400.
          rounded ? 400 + 2 ** -15 : 400,
          0,
          0,
          width,
          rows,
        ])
        // Verify every exposed row of the frozen layer's own color.
        expect([pixels.width, pixels.height]).toEqual([width, height])
        const gap = rows * width * 4
        expect(pixels.data[0]).toBeGreaterThan(245)
        expect(pixels.data[gap - 4]).toBeGreaterThan(245)
        const color =
          mode === 'plain half row' ? [37, 207, 57, 255] : [0, 0, 0, 255]
        expect(
          pixels.data.subarray(gap).findIndex((v, i) => v !== color[i % 4]),
        ).toBe(-1)
      } else if (mode === 'rotated covered') {
        expect(route).toEqual(['jpeg'])
        expect(content[0].slice(1)).toEqual([
          0,
          0,
          Math.fround(264 / Math.fround(264 / 400)),
          Math.fround(422 / Math.fround(422.5 / 640)),
          0,
          0,
          264,
          422,
        ])
        expect(composite).not.toHaveBeenCalledWith('destination-over')
        const last = 421 * 264 * 4
        expect(pixels.data[last]).toBeGreaterThan(245)
        expect(pixels.data[last + 3]).toBe(255)
      } else if (
        mode === 'rotated half row' ||
        mode === 'rotated half row extra gap' ||
        mode === 'rotated half row long tail' ||
        mode === 'rotated half row with clip'
      ) {
        expect(route).toEqual(['jpeg'])
        expect([pixels.width, pixels.height]).toEqual([width, height])
        expect(quality).toHaveBeenCalledWith('high')
        expect(content[0].slice(1)).toEqual([
          0,
          0,
          Math.fround(width / Math.fround(width / 400)),
          640,
          0,
          0,
          width,
          tileHeight,
        ])
        const last = Math.floor(tileHeight) * width * 4
        const tail = last + width * 4
        const jpeg = draw.mock.contexts[probe ? 2 : 0]
        // Ignore the separate interpolation probe's medium-quality draw.
        const linear = quality.mock.calls.some(
          ([q], i) => quality.mock.contexts[i] === jpeg && q === 'medium',
        )
        const first = read.mock.contexts.indexOf(jpeg)
        const raw: Uint8ClampedArray = read.mock.results[first].value.data
        const alpha = raw[last + 3]
        expect(alpha).toBe(linear ? 128 : clipped ? 63 : 127)
        expect(
          raw.subarray(last, tail).every((v, i) => i % 4 !== 3 || v === alpha),
        ).toBe(true)
        expect(raw.subarray(tail).every((v) => v === 0)).toBe(true)
        expect(composite).toHaveBeenCalledWith('destination-over')
        expect(pixels.data[0]).toBeGreaterThan(245)
        expect(pixels.data[3]).toBe(255)
        expect(alpha === 63 ? [62, 63] : [126, 127, 128]).toContain(
          pixels.data[last],
        )
        expect(pixels.data[last + 1]).toBeLessThan(3)
        expect(pixels.data[last + 3]).toBe(255)
        expect(
          pixels.data
            .subarray(last, tail)
            .every((v, i) => v === pixels.data[last + (i % 4)]),
        ).toBe(true)
        expect(
          pixels.data
            .subarray(tail)
            .every((v, i) => v === (i % 4 === 3 ? 255 : 0)),
        ).toBe(true)
      } else if (
        mode.endsWith('empty draw') ||
        missingEdge ||
        tailPixel ||
        badEdge
      ) {
        // Filling first would hide a failed JPEG draw from the alpha check.
        if (badEdge) expect(injected).toBe(true)
        expect(route).toEqual(['jpeg', 'svg', 'svg'])
        expect(content[1][0]).toHaveProperty('src', svg)
        expect(composite).not.toHaveBeenCalledWith('destination-over')
      } else if (
        mode === 'half width' ||
        mode === 'rotated' ||
        mode === 'rotated snapped'
      ) {
        expect(route).toEqual(['jpeg'])
        expect(quality).toHaveBeenCalledWith('high')
        const sourceSize = rotated ? 40 : 32
        const snapped = mode === 'rotated snapped'
        expect(content[0].slice(1)).toEqual([
          0,
          0,
          snapped ? Math.fround(16 / Math.fround(264 / 400)) : sourceSize,
          snapped ? Math.fround(16 / Math.fround(422.5 / 640)) : sourceSize,
          0,
          0,
          16,
          16,
        ])
        expect(pixels.data[0]).toBeGreaterThan(245)
        expect(pixels.data[3]).toBe(255)
      } else {
        if (mode.endsWith('quality unavailable'))
          expect(quality).toHaveBeenCalledWith('high')
        if (mode === 'plain load error') {
          expect(load.mock.calls[0]).toEqual([url])
          expect(content[0][0]).toHaveProperty('src', svg)
        } else if (plain || integerGap)
          expect(load).not.toHaveBeenCalledWith(url)
        expect(route).toEqual(['svg', 'svg'])
      }
      await capture.toPng()
      expect(draw).toHaveBeenCalledTimes(route.length + (probe ? 2 : 0))
      expect(await capture.toSvg()).toBe(svg)
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    parent.remove()
  }
})

test('distinguishes encoded and transposed dimensions before the JPEG frame header', () => {
  const header = (metadata: string) =>
    'data:image/jpeg;base64,' +
    btoa('\xff\xd8' + metadata + '\xff\xc0\x00\x08\x08\x01\x90\x02\x80\x03')
  const be = atob('/+EAIkV4aWYAAE1NACoAAAAIAAEBEgADAAAAAQAIAAAAAAAA')
  const le = atob('/+EAIkV4aWYAAElJKgAIAAAAAQASAQMAAQAAAAgAAAAAAAAA')
  const size = { width: 640, height: 400 }
  const encoded = { ...size, orientation: 'encoded' }
  const transposed = { ...size, orientation: 'transposed' }
  expect(staticBitmapSize(header(le), true)).toEqual(transposed)
  expect(staticBitmapSize(header(''), true)).toEqual(encoded)
  const withBytes = (offset: number, ...bytes: number[]) =>
    be.slice(0, offset) +
    String.fromCharCode(...bytes) +
    be.slice(offset + bytes.length)
  // An APP1 segment without an orientation tag must not hide a later one.
  const noOrientation = withBytes(21, 3)
  expect(staticBitmapSize(header(noOrientation), true)).toEqual(encoded)
  expect(staticBitmapSize(header(noOrientation + le), true)).toEqual(transposed)
  for (let orientation = 1; orientation <= 8; orientation++) {
    const source = header(withBytes(29, orientation))
    expect(staticBitmapSize(source)).toEqual(size)
    expect(staticBitmapSize(source, true)).toEqual(
      orientation <= 4 ? encoded : transposed,
    )
  }
  // Add one byte of padding before IFD0 and update both the marker length
  // and the directory offset to keep this odd offset within the APP1 segment.
  const longer = withBytes(3, 35)
  const invalid = [
    be + le,
    withBytes(29, 1) + withBytes(29, 1),
    withBytes(29, 1) + le,
    // Two orientation entries inside one IFD0.
    withBytes(3, 46).slice(0, 19) +
      '\x02' +
      be.slice(20, 32).repeat(2) +
      be.slice(32),
    withBytes(32, 255, 255, 255, 255), // next directory
    longer.slice(0, 17) + String.fromCharCode(9, 0) + longer.slice(18),
    withBytes(10, 0x58, 0x58), // byte order
    withBytes(13, 33), // TIFF magic
    withBytes(17, 255), // directory offset
    withBytes(19, 2), // entry count
    withBytes(23, 4), // tag type
    withBytes(27, 2), // value count
    withBytes(29, 0), // unknown orientation
    withBytes(29, 9), // unknown orientation
  ]
  // Malformed hints must not change the ordinary SOF size check.
  invalid.forEach((marker) => {
    expect(staticBitmapSize(header(marker))).toEqual(size)
    expect(staticBitmapSize(header(marker), true)).toBeUndefined()
  })
})
