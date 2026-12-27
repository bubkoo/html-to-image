import { expect, test, vi } from 'vitest'
import * as api from '../../src'
import { canvasToBlob, checkCanvasDimensions } from '../../src/util'

test.each([
  { width: 40000, height: 20000, expected: [16384, 8192] },
  { width: 20000, height: 40000, expected: [8192, 16384] },
  { width: 32768, height: 32768, expected: [16384, 16384] },
  { width: 32768, height: 8192, expected: [16384, 4096] },
  { width: 8192, height: 32768, expected: [4096, 16384] },
  { width: 16384, height: 8192, expected: [16384, 8192] },
  { width: 16385, height: 8193, expected: [16384, 8192] },
  { width: 49, height: 25088, expected: [32, 16384] },
  { width: 25088, height: 49, expected: [16384, 32] },
  { width: 49, height: 25089, expected: [31, 16384] },
  { width: 25088, height: 25088, expected: [16384, 16384] },
  { width: 1, height: 20000, expected: [1, 16384] },
  { width: 17000, height: 1, expected: [16384, 1] },
  { width: 0, height: 20000, expected: [0, 16384] },
  { width: 17000, height: 0, expected: [16384, 0] },
])(
  'canvas auto-fit preserves the aspect of $width by $height without changing CSS size',
  ({ width, height, expected }) => {
    // Exercise native dimension setters without requesting a large bitmap.
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'width:73px;height:41px'
    try {
      canvas.width = width
      canvas.height = height
      checkCanvasDimensions(canvas)
      expect([canvas.width, canvas.height]).toEqual(expected)
      expect([canvas.style.width, canvas.style.height]).toEqual([
        '73px',
        '41px',
      ])
    } finally {
      canvas.width = 0
      canvas.height = 0
    }
  },
)

test.each([
  {
    label: 'default options',
    options: {},
    expectedArgs: [undefined, undefined],
  },
  {
    label: 'explicit PNG and zero quality',
    options: { type: 'image/png', quality: 0 },
    expectedArgs: ['image/png', 0],
  },
])(
  'a canvas without native toBlob preserves PNG pixels with $label',
  async ({ options, expectedArgs }) => {
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 1
    const context = canvas.getContext('2d')!
    context.fillStyle = 'red'
    context.fillRect(0, 0, 1, 1)
    context.fillStyle = 'blue'
    context.fillRect(1, 0, 1, 1)
    const encode = canvas.toDataURL
    const calls: unknown[][] = []
    Object.defineProperty(canvas, 'toBlob', { value: undefined })
    Object.defineProperty(canvas, 'toDataURL', {
      value(this: HTMLCanvasElement, type?: string, quality?: unknown) {
        expect(this).toBe(canvas)
        calls.push([type, quality])
        return Reflect.apply(encode, this, [type, quality])
      },
    })
    let bitmap: ImageBitmap | undefined
    try {
      const blob = await canvasToBlob(canvas, options)
      expect(blob).not.toBeNull()
      expect(blob!.type).toBe('image/png')
      expect(calls).toEqual([expectedArgs])
      bitmap = await createImageBitmap(blob!)
      expect([bitmap.width, bitmap.height]).toEqual([2, 1])
      context.clearRect(0, 0, 2, 1)
      context.drawImage(bitmap, 0, 0)
      expect(Array.from(context.getImageData(0, 0, 2, 1).data)).toEqual([
        255, 0, 0, 255, 0, 0, 255, 255,
      ])
    } finally {
      bitmap?.close()
      canvas.width = 0
      canvas.height = 0
    }
  },
)

test('the Blob fallback reports the encoded format and respects JPEG quality', async () => {
  const url = '/test/browser/fixtures/canvas-blob.mjs'
  const fixture = await import(/* @vite-ignore */ url)
  expect(await fixture.checkBlobFallback(api)).toEqual({
    type: 'image/png',
    signature: [137, 80, 78, 71, 13, 10, 26, 10],
    size: [64, 32],
    left: [255, 0, 0, 255],
    right: [0, 0, 255, 255],
    defaultQuality: true,
    zeroQuality: true,
  })
})

test('a zero-size canvas produces no fallback Blob', async () => {
  const canvas = document.createElement('canvas')
  canvas.width = 0
  Object.defineProperty(canvas, 'toBlob', { value: undefined })
  expect(canvas.toDataURL()).toBe('data:,')
  expect(await canvasToBlob(canvas)).toBeNull()
})

test('failed fallback encodes do not report a successful output', async () => {
  const node = document.createElement('div')
  node.style.cssText = 'width:8px;height:8px;background:blue'
  const outputs: api.CaptureOutput[] = []
  const renderer = api.createRenderer({
    skipFonts: true,
    onEvent(event) {
      if (event.type === 'output') outputs.push(event.output)
    },
  })
  document.body.append(node)
  const proto = HTMLCanvasElement.prototype
  const original = Object.getOwnPropertyDescriptor(proto, 'toBlob')!
  try {
    const capture = await renderer.capture(node)
    await capture.toImageData()
    outputs.length = 0
    Object.defineProperty(proto, 'toBlob', { value: undefined })
    const error = new DOMException('Blocked', 'SecurityError')
    vi.spyOn(proto, 'toDataURL')
      .mockReturnValueOnce('data:,')
      .mockImplementationOnce(() => {
        throw error
      })
    expect(await capture.toBlob()).toBeNull()
    await expect(capture.toBlob()).rejects.toBe(error)
    expect(outputs).toHaveLength(0)
    expect((await capture.toBlob())?.type).toBe('image/png')
    expect(outputs).toHaveLength(1)
  } finally {
    Object.defineProperty(proto, 'toBlob', original)
    renderer.dispose()
    node.remove()
  }
})
