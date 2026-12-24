/// <reference lib="es2021.weakref" />
import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import { createRenderer, type Renderer } from '../../src'
import { readDOMMethod, readDOMProperty } from '../../src/dom'
import { mayHaveOpaqueBackground } from '../../src/opaque-snapshot'

async function removedFrame(tag: string, renderer?: Renderer) {
  const frame = document.createElement('iframe')
  frame.srcdoc =
    '<!doctype html><body style="margin:0;width:20px;height:20px;background:green"><div id="opaque" style="width:20px;height:20px;background:green"></div></body>'
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  document.body.append(frame)
  try {
    await loaded
    frame.onload = null
    const doc = readDOMProperty(frame, 'contentDocument')!
    const root =
      tag === 'body'
        ? readDOMProperty(doc, 'body')
        : readDOMMethod(doc, 'getElementById')('opaque')!
    // Exercise a hot property access site, retaining only the last capture.
    if (renderer) {
      for (let i = 0; i < 15; i++) {
        // Finish each capture before starting the next one.
        // eslint-disable-next-line no-await-in-loop
        const previous = await renderer.capture(root)
        previous.dispose()
      }
    }
    return {
      reference: new WeakRef(doc),
      capture: await renderer?.capture(root),
    }
  } finally {
    frame.remove()
  }
}

test.skipIf(server.browser !== 'firefox').each(['div', 'body'])(
  'repeated captures release a removed iframe with a %s root during animation',
  async (tag) => {
    // Recent GC and animation activity can keep Firefox's inline caches live.
    // Prime the runner before either source document exists.
    let tick = 0
    function animate() {
      tick = requestAnimationFrame(animate)
    }
    animate()
    const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
    try {
      await commands.collectGarbage()
      const native = await removedFrame(tag)
      const held = await removedFrame(tag, renderer)
      await commands.collectGarbage()
      await commands.collectGarbage()
      await commands.collectGarbage()
      const result = {
        nativeCollected: native.reference.deref() === undefined,
        capturedCollected: held.reference.deref() === undefined,
      }
      expect(result).toEqual({ nativeCollected: true, capturedCollected: true })
      const canvas = await held.capture!.toCanvas()
      expect(canvas.ownerDocument).toBe(document)
      expect([canvas.width, canvas.height]).toEqual([20, 20])
      const image = canvas.getContext('2d')!.getImageData(0, 0, 20, 20)
      expect(
        image.data.every(
          (value, index) => value === [0, 128, 0, 255][index % 4],
        ),
      ).toBe(true)
    } finally {
      cancelAnimationFrame(tick)
      renderer.dispose()
    }
  },
)

test('the background precheck preserves alpha, short circuits and fails open', () => {
  const root = document.createElement('div')
  root.style.backgroundColor = 'green'
  expect(mayHaveOpaqueBackground(root)).toBe(true)
  root.style.backgroundColor = 'rgba(0, 128, 0, 0.5)'
  expect(mayHaveOpaqueBackground(root)).toBe(false)

  const span = document.createElement('span')
  const unavailable = {
    get() {
      throw new Error('unavailable style')
    },
  }
  Object.defineProperty(root, 'style', unavailable)
  Object.defineProperty(span, 'style', unavailable)
  expect(mayHaveOpaqueBackground(span)).toBe(false)
  expect(mayHaveOpaqueBackground(root)).toBe(true)
})
