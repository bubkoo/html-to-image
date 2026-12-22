import { expect, test } from 'vitest'
import { createRenderer } from '../../src'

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
