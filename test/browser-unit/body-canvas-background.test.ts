import { expect, test } from 'vitest'
import { createRenderer, toCanvas, toSvg } from '../../src'
import { paintBodyCanvasBackground } from '../../src/body-canvas-background'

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
  ['transparent foreground', '', 'opacity:0', {}, 255],
  ['ordinary opacity', '', 'opacity:1', {}, 255],
  ['painted root', 'background:white', '', {}, 128],
  ['paint containment', '', 'contain:paint', {}, 128],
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
      if (doc.body.style.opacity === '0') {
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
