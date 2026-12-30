import { expect, test, vi } from 'vitest'
import { createRenderer, toCanvas, toSvg } from '../../src'
import {
  paintBodyCanvasBackground,
  prepareBodyCanvasBackground,
} from '../../src/body-canvas-background'
import { supportsBodyPlate } from '../../src/webkit-fractional-grid'
import { hasSolidBodyBlocks } from '../../src/solid-band-region'

test.each([
  {
    case: 'transparent HTML background',
    rootStyle: '',
    bodyStyle: '',
    sampleRow: [20, 40, 60, 255],
    override: false,
    propagated: true,
  },
  {
    case: 'body offset from the HTML background origin',
    rootStyle: '',
    bodyStyle: 'margin-top:4px;',
    sampleRow: [100, 120, 140, 255],
    override: false,
    propagated: true,
  },
  {
    case: 'fixed image attachment',
    rootStyle: '',
    bodyStyle: 'background-attachment:fixed !important;',
    sampleRow: [20, 40, 60, 255],
    override: false,
    propagated: false,
  },
  {
    case: 'local image attachment',
    rootStyle: '',
    bodyStyle: 'background-attachment:local !important;',
    sampleRow: [20, 40, 60, 255],
    override: false,
    propagated: false,
  },
  {
    case: 'painted HTML background',
    rootStyle: 'background:white',
    bodyStyle: '',
    override: false,
    propagated: false,
  },
  {
    case: 'body paint containment',
    rootStyle: '',
    bodyStyle: 'contain:paint;',
    override: false,
    propagated: false,
  },
  {
    case: 'HTML inline-size container',
    rootStyle: 'container-type:inline-size',
    bodyStyle: '',
    override: false,
    propagated: false,
  },
  {
    case: 'body size container',
    rootStyle: '',
    bodyStyle: 'container-type:size;',
    override: false,
    propagated: false,
  },
  {
    case: 'clone background override',
    rootStyle: '',
    bodyStyle: '',
    override: true,
    propagated: false,
  },
])(
  'captures the body image with $case',
  async ({ rootStyle, bodyStyle, sampleRow, override, propagated }) => {
    const asset = document.createElement('canvas')
    asset.width = 80
    asset.height = 40
    const paint = asset.getContext('2d')!
    paint.fillStyle = 'rgb(20,40,60)'
    paint.fillRect(0, 0, 80, 20)
    paint.fillStyle = 'rgb(100,120,140)'
    paint.fillRect(0, 20, 80, 20)
    const url = asset.toDataURL()

    const frame = document.createElement('iframe')
    frame.style.cssText = 'border:0;width:40px;height:20px'
    frame.srcdoc = `<!doctype html><html style="overflow:hidden;${rootStyle}">
    <body style="margin:0;width:100%;height:200vh;opacity:.5;${bodyStyle}background:url(${url}) repeat center center/cover">
      <div style="width:8px;height:8px;background:rgb(60,80,100)"></div>
    </body></html>`
    const loaded = new Promise<void>((resolve) => {
      frame.onload = () => resolve()
    })
    document.body.append(frame)
    const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
    try {
      await loaded
      const doc = frame.contentDocument!
      const before = doc.documentElement.outerHTML
      const capture = await renderer.capture(
        doc.body,
        override
          ? {
              onClone({ root }) {
                root.style.background = 'black'
              },
            }
          : {},
      )
      try {
        const image = await capture.toImageData()
        const pixel = (x: number, y: number) =>
          Array.from(
            image.data.slice(
              (y * image.width + x) * 4,
              (y * image.width + x) * 4 + 4,
            ),
          )
        expect([image.width, image.height]).toEqual([40, 40])
        if (propagated) {
          expect(pixel(20, 5)).toEqual([20, 40, 60, 255])
          expect(pixel(20, 19)).toEqual(sampleRow)
          expect(pixel(20, 30)).toEqual([100, 120, 140, 255])
          expect(pixel(4, 4)).toEqual([40, 60, 80, 255])
        } else {
          const [red, green, blue, alpha] = pixel(20, 5)
          expect(alpha).toBe(128)
          if (override) {
            expect([red, green, blue]).toEqual([0, 0, 0])
          } else {
            // Firefox can round down by one during alpha unpremultiplication.
            expect(
              Math.max(
                Math.abs(red - 20),
                Math.abs(green - 40),
                Math.abs(blue - 60),
              ),
            ).toBeLessThanOrEqual(1)
          }
        }
        expect(doc.documentElement.outerHTML).toBe(before)
      } finally {
        capture.dispose()
      }
    } finally {
      renderer.dispose()
      frame.remove()
    }
  },
)

test.each([
  ['transparent root', '', '', {}, 255],
  ['fixed attachment', '', 'background-attachment:fixed', {}, 255],
  ['local attachment', '', 'background-attachment:local', {}, 255],
  [
    'fixed attachment and transparent foreground',
    '',
    'background-attachment:fixed;opacity:0',
    {},
    255,
  ],
  [
    'fixed attachment under an HTML clip',
    'clip-path:inset(0 50% 0 0)',
    'background-attachment:fixed',
    {},
    128,
  ],
  [
    'transparent body under an HTML clip',
    'clip-path:inset(0 50% 0 0)',
    'background-attachment:local;opacity:0',
    {},
    0,
  ],
  [
    'local attachment under an HTML mask',
    'mask-image:linear-gradient(black,transparent)',
    'background-attachment:local',
    {},
    128,
  ],
  ['transparent foreground', '', 'opacity:0', {}, 255],
  ['ordinary opacity', '', 'opacity:1', {}, 255],
  ['painted root', 'background:white', '', {}, 128],
  ['paint containment', '', 'contain:paint', {}, 128],
  ['HTML size container', 'height:40px;container-type:size', '', {}, 128],
  ['body inline-size container', '', 'container-type:inline-size', {}, 128],
  ['scroll state only', '', 'container-type:scroll-state', {}, 255],
  [
    'size and scroll state',
    '',
    'container-type:size scroll-state',
    {},
    CSS.supports('container-type', 'size scroll-state') ? 128 : 255,
  ],
  ['explicit width', '', '', { width: 40 }, 128],
  ['clone hook', '', '', { onClone: () => undefined }, 128],
  // Keep translucent colors on the existing single-layer path.
  ['translucent color', '', 'background-color:rgba(20,40,60,.5)', {}, 64],
] as const)(
  'solid body background with %s',
  async (_, rootStyle, bodyStyle, options, alpha) => {
    const frame = document.createElement('iframe')
    frame.style.cssText = 'border:0;width:40px;height:20px'
    frame.srcdoc = `<!doctype html><html style="overflow:hidden;${rootStyle}">
    <body style="margin:0;width:100%;height:200vh;opacity:.5;background-color:rgb(20,40,60);${bodyStyle}">
      <div style="width:8px;height:8px;background:rgb(60,80,100)"></div>
    </body></html>`
    const loaded = new Promise<void>((resolve) => {
      frame.onload = () => resolve()
    })
    document.body.append(frame)
    try {
      await loaded
      const doc = frame.contentDocument!
      const before = doc.documentElement.outerHTML
      const canvas = await toCanvas(doc.body, { pixelRatio: 1, ...options })
      const context = canvas.getContext('2d')!
      const pixel = (x: number, y: number) =>
        Array.from(context.getImageData(x, y, 1, 1).data)
      expect([canvas.width, canvas.height]).toEqual([40, 40])
      expect(pixel(20, 30)[3]).toBe(alpha)
      if (alpha === 0) {
        expect(pixel(30, 30)).toEqual([0, 0, 0, 0])
      } else if (doc.body.style.opacity === '0') {
        expect(pixel(4, 4)).toEqual([20, 40, 60, 255])
      } else if (doc.body.style.opacity === '1') {
        const svg = decodeURIComponent(await toSvg(doc.body))
        expect(svg.match(/<foreignObject\b/g)).toHaveLength(1)
        expect(pixel(4, 4)).toEqual([60, 80, 100, 255])
      } else if (alpha === 255) {
        expect(pixel(20, 30)).toEqual([20, 40, 60, 255])
        expect(pixel(4, 4)).toEqual([40, 60, 80, 255])
      }
      expect(doc.documentElement.outerHTML).toBe(before)
    } finally {
      frame.remove()
    }
  },
)

test('keeps a fixed body color in place if the HTML mask cannot be read', async () => {
  const frame = document.createElement('iframe')
  frame.srcdoc =
    '<!doctype html><body style="background:red fixed;opacity:.5"></body>'
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  document.body.append(frame)
  try {
    await loaded
    const view = frame.contentWindow!
    const doc = view.document
    const computed = view.getComputedStyle.bind(view)
    let attempted = false
    view.getComputedStyle = (element, pseudo) => {
      const style = computed(element, pseudo)
      if (element === doc.documentElement) {
        const read = style.getPropertyValue.bind(style)
        Object.defineProperty(style, 'getPropertyValue', {
          value(name: string) {
            if (name === 'mask-image') {
              attempted = true
              throw new Error('unavailable')
            }
            return read(name)
          },
        })
      }
      return style
    }
    expect(prepareBodyCanvasBackground(doc.body, {}, 40, 40)).toBeUndefined()
    expect(attempted).toBe(true)
  } finally {
    frame.remove()
  }
})

test.each([
  { solid: false, image: 'none' },
  { solid: true, image: 'linear-gradient(red, blue)' },
])(
  'keeps the foreground intact if embedding changed the prepared layer to $image',
  ({ solid, image }) => {
    const ns = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(ns, 'svg')
    const foreground = document.createElementNS(ns, 'foreignObject')
    const body = document.createElement('body')
    body.style.cssText = `opacity:.5;background-color:green;background-image:${image}`
    foreground.append(body)
    svg.append(foreground)
    const before = svg.outerHTML

    paintBodyCanvasBackground(svg, body, {
      solid,
      width: 40,
      height: 40,
      left: 0,
      top: 0,
      padding: '0px',
    })

    expect(svg.outerHTML).toBe(before)
  },
)

test.each([
  ['pixelated', '', 'pixelated'],
  ['pixelated', 'pixelated !important', 'pixelated'],
  ['crisp-edges', '', 'crisp-edges'],
  ['auto', 'pixelated', ''],
  ['pixelated', 'auto !important', ''],
  ['auto', '', ''],
])(
  'propagated image sampling with HTML %s and body "%s"',
  async (rootRule, bodyRule, expected) => {
    const image = document.createElement('canvas')
    image.width = 2
    image.height = 1
    const paint = image.getContext('2d')!
    paint.fillStyle = 'red'
    paint.fillRect(0, 0, 1, 1)
    paint.fillStyle = 'blue'
    paint.fillRect(1, 0, 1, 1)
    const frame = document.createElement('iframe')
    frame.style.cssText = 'border:0;width:32px;height:8px'
    frame.srcdoc = `<!doctype html><html style="overflow:hidden;image-rendering:${rootRule}">
      <body style="margin:0;height:200vh;opacity:.5;background:url(${image.toDataURL()}) center/cover;image-rendering:${bodyRule}"></body></html>`
    const loaded = new Promise<void>((resolve) => {
      frame.onload = () => resolve()
    })
    document.body.append(frame)
    try {
      await loaded
      const doc = frame.contentDocument!
      const before = doc.documentElement.outerHTML
      if (expected) {
        const canvas = await toCanvas(doc.body, { pixelRatio: 1 })
        expect([canvas.width, canvas.height]).toEqual([32, 16])
        const { data } = canvas.getContext('2d')!.getImageData(0, 0, 32, 16)
        for (let i = 0; i < data.length; i += 4) {
          const red = (i / 4) % 32 < 16
          expect(Array.from(data.slice(i, i + 4))).toEqual(
            red ? [255, 0, 0, 255] : [0, 0, 255, 255],
          )
        }
      }
      const url = await toSvg(doc.body)
      const svg = new DOMParser().parseFromString(
        decodeURIComponent(url.slice(url.indexOf(',') + 1)),
        'image/svg+xml',
      )
      const layers = svg.querySelectorAll('foreignObject')
      expect(layers).toHaveLength(2)
      const plate = layers[0].firstElementChild as HTMLElement
      expect(plate.style.imageRendering).toBe(expected)
      expect(doc.documentElement.outerHTML).toBe(before)
    } finally {
      frame.remove()
    }
  },
)

test('does not reapply an earlier sampling mode to a changed clone', () => {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  const foreground = document.createElementNS(ns, 'foreignObject')
  const body = document.createElement('body')
  body.style.cssText = 'image-rendering:auto;background-image:url(data:,image)'
  foreground.append(body)
  svg.append(foreground)
  paintBodyCanvasBackground(svg, body, {
    solid: false,
    width: 40,
    height: 40,
    left: 0,
    top: 0,
    padding: '0px',
    imageRendering: 'pixelated',
  })
  expect(svg.childElementCount).toBe(2)
  const plate = svg.firstElementChild!.firstElementChild as HTMLElement
  expect(plate.style.imageRendering).toBe('')
  expect(body.style.imageRendering).toBe('auto')
})

test.each([
  ['body', 'inline-size', 'normal', 255],
  ['html', 'size', 'normal', 255],
  ['body', 'normal', 'size', 128],
  ['html', 'normal', 'inline-size', 128],
] as const)(
  'uses %s containment when copying styles (%s to %s)',
  async (target, initial, updated, alpha) => {
    const frame = document.createElement('iframe')
    frame.srcdoc =
      '<!doctype html><html style="height:40px;overflow:hidden"><body style="margin:0;width:40px;height:40px;background:rgb(20,40,60);opacity:.5"><div></div></body></html>'
    const loaded = new Promise<void>((resolve) => {
      frame.onload = () => resolve()
    })
    document.body.append(frame)
    try {
      await loaded
      const doc = frame.contentDocument!
      const container = target === 'html' ? doc.documentElement : doc.body
      container.style.containerType = initial
      const pending = toCanvas(doc.body, {
        skipFonts: true,
        pixelRatio: 1,
        onEvent(event) {
          if (event.type === 'stage' && event.stage === 'transform') {
            // Changes after cloning must not alter the captured styles.
            container.style.containerType = initial
            doc.body.style.backgroundColor = 'red'
          }
        },
      })
      await Promise.resolve()
      container.style.containerType = updated
      doc.body.style.backgroundColor = 'blue'
      const canvas = await pending
      expect(doc.body.style.backgroundColor).toBe('red')
      const pixel = canvas.getContext('2d')!.getImageData(12, 12, 1, 1)
      expect(Array.from(pixel.data)).toEqual([0, 0, 255, alpha])
    } finally {
      frame.remove()
    }
  },
)

test('keeps opaque blocks above a propagated body image', async () => {
  const frame = document.createElement('iframe')
  frame.style.cssText = 'border:0;width:40px;height:20px'
  frame.srcdoc = `<!doctype html><html style="overflow:hidden">
    <body style="margin:0;width:100%;height:200vh;background:linear-gradient(blue,blue) center/cover">
      <div style="width:8px;height:4px;background:red"></div>
      <div style="width:16px;height:8px;background:lime"></div>
    </body></html>`
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  document.body.append(frame)
  try {
    await loaded
    const body = frame.contentDocument!.body
    const before = body.outerHTML
    const canvas = await toCanvas(body, { pixelRatio: 1 })
    const context = canvas.getContext('2d')!
    const pixel = (x: number, y: number) =>
      Array.from(context.getImageData(x, y, 1, 1).data)
    expect(pixel(7, 3)).toEqual([255, 0, 0, 255])
    expect(pixel(8, 3)).toEqual([0, 0, 255, 255])
    expect(pixel(15, 4)).toEqual([0, 255, 0, 255])
    expect(pixel(16, 4)).toEqual([0, 0, 255, 255])
    expect(pixel(0, 12)).toEqual([0, 0, 255, 255])
    expect(body.outerHTML).toBe(before)
  } finally {
    frame.remove()
  }
})

test.each([
  ['ordinary', '', '', '', '', 1, '-1'],
  ['HTML clipping', 'clip-path:inset(8px 0 0)', '', '', '', 1, ''],
  [
    'HTML mask',
    'mask-image:linear-gradient(transparent,black)',
    '',
    '',
    '',
    1,
    '',
  ],
  ['HTML columns', 'column-count:2', '', '', '', 1, ''],
  ['body columns', '', 'column-count:2', '', '', 1, ''],
  ['fractional offset', '', 'margin-left:.5px', '', '', 1, ''],
  ['fractional output', '', '', '', '', 1.5, ''],
  ['text', '', '', '', 'Text', 1, ''],
  ['nested', '', '', '', '<span></span>', 1, ''],
  ['positioned', '', 'margin:8px', 'position:absolute;z-index:-2', '', 1, ''],
  ['translucent', '', '', 'background:rgba(20,40,61,.99)', '', 1, ''],
  ['shadow', '', '', 'box-shadow:0 0 2px red', '', 1, ''],
] as const)(
  'preserves body image stacking boundaries for %s',
  async (_, html, body, block, text, pixelRatio, zIndex) => {
    const frame = document.createElement('iframe')
    frame.style.cssText = 'border:0;width:40px;height:40px'
    frame.srcdoc = `<!doctype html><html style="overflow:hidden;${html}">
      <body style="margin:0;height:40px;background:linear-gradient(white,white);${body}">
        <div style="width:8px;height:8px;background:red"></div>
        <div style="width:8px;height:8px;background:blue;${block}">${text}</div>
      </body></html>`
    const loaded = new Promise<void>((resolve) => {
      frame.onload = () => resolve()
    })
    document.body.append(frame)
    try {
      await loaded
      const uri = await toSvg(frame.contentDocument!.body, { pixelRatio })
      const svg = new DOMParser().parseFromString(
        decodeURIComponent(uri.slice(uri.indexOf(',') + 1)),
        'image/svg+xml',
      )
      const layers = svg.querySelectorAll('foreignObject')
      expect(layers).toHaveLength(2)
      const plate = layers[0].firstElementChild as HTMLElement
      expect(plate.style.zIndex).toBe(zIndex)
    } finally {
      frame.remove()
    }
  },
)

test('keeps the original layer order when block inspection fails', () => {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  const foreground = document.createElementNS(ns, 'foreignObject')
  const body = document.createElement('body')
  body.style.cssText = 'background:linear-gradient(white,white)'
  Object.defineProperty(body, 'firstElementChild', {
    get() {
      throw new Error('Unavailable child')
    },
  })
  foreground.append(body)
  svg.append(foreground)
  paintBodyCanvasBackground(
    svg,
    body,
    {
      solid: false,
      width: 40,
      height: 40,
      left: 0,
      top: 0,
      padding: '0px',
      canLowerPlate: true,
    },
    true,
  )
  const plate = svg.firstElementChild!.firstElementChild as HTMLElement
  expect(plate.style.backgroundImage).toContain('linear-gradient')
  expect(plate.style.zIndex).toBe('')
})

test('only ignores non-painting nodes between solid blocks', () => {
  const body = document.createElement('body')
  const block = document.createElement('div')
  body.style.cssText = 'display:block;position:static;overflow:visible'
  block.style.cssText =
    'display:block;position:static;overflow:visible;width:8px;height:4px;background-color:rgb(255, 0, 0)'
  const gap = document.createTextNode('')
  body.append(block, document.createComment('separator'), gap, block.cloneNode())
  expect(hasSolidBodyBlocks(body)).toBe(true)
  gap.data = ' \n\t'
  expect(hasSolidBodyBlocks(body)).toBe(true)
  gap.data = '\u00a0'
  expect(hasSolidBodyBlocks(body)).toBe(false)
})

test('freezes a centered body image and its translucent marker', async () => {
  const path = '/test/browser/fixtures/body-plate.mjs'
  const { bodyPlateCase } = await import(/* @vite-ignore */ path)
  expect(await bodyPlateCase({ createRenderer }, 'small')).toBe('small')
})

test('checks the desktop body plate policy and handles unavailable metadata', () => {
  const ratio = window.devicePixelRatio
  const ua =
    'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15'
  const agent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
  vi.spyOn(navigator, 'vendor', 'get').mockReturnValue('Apple Computer, Inc.')
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
  expect(supportsBodyPlate(document.body)).toBe(
    ratio === 2 && !CSS.supports('-webkit-touch-callout', 'none'),
  )
  agent.mockReturnValue(ua.replace('26.5.2', '26.5.1'))
  expect(supportsBodyPlate(document.body)).toBe(false)
  agent.mockImplementation(() => {
    throw new Error('unavailable')
  })
  expect(supportsBodyPlate(document.body)).toBe(false)
})
