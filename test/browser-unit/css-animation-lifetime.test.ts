/// <reference lib="es2021.weakref" />

import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import { createRenderer } from '../../src'
import {
  cssAnimationLifetimeWitnessEnabled,
  recordCSSAnimationGCWitness,
} from './css-animation-gc-witness'

const html = `<style>
html,body{margin:0;padding:0}
@keyframes phase{from{transform:translateX(0px)}to{transform:translateX(20px)}}
#capture{width:40px;height:20px;overflow:hidden;background:white}
#box{width:20px;height:20px;background:red;animation:phase 1s linear}
</style><div id="capture"><div id="box"></div></div>`

async function sourceFrame(captureSource: boolean) {
  const frame = document.createElement('iframe')
  frame.srcdoc = html
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  document.body.append(frame)
  const renderer = createRenderer({
    width: 40,
    height: 20,
    pixelRatio: 1,
    skipFonts: true,
  })
  try {
    await loaded
    const source = Reflect.apply(
      Object.getOwnPropertyDescriptor(
        HTMLIFrameElement.prototype,
        'contentDocument',
      )!.get!,
      frame,
      [],
    ) as Document
    const root = Reflect.apply(Document.prototype.getElementById, source, [
      'capture',
    ]) as HTMLElement
    const box = Reflect.apply(Document.prototype.getElementById, source, [
      'box',
    ]) as HTMLElement
    const animation = Reflect.apply(Element.prototype.getAnimations, box, [
      { subtree: true },
    ])[0] as CSSAnimation
    Reflect.apply(Animation.prototype.pause, animation, [])
    Reflect.apply(
      Object.getOwnPropertyDescriptor(Animation.prototype, 'currentTime')!.set!,
      animation,
      [500],
    )
    await Reflect.apply(
      Object.getOwnPropertyDescriptor(Animation.prototype, 'ready')!.get!,
      animation,
      [],
    )
    const reference = new WeakRef(source)
    const capture = captureSource ? await renderer.capture(root) : undefined
    return { reference, capture, renderer }
  } catch (error) {
    renderer.dispose()
    throw error
  } finally {
    frame.onload = null
    frame.remove()
  }
}

async function threeGCs() {
  await commands.collectGarbage()
  await commands.collectGarbage()
  await commands.collectGarbage()
}

function expectedPixels() {
  const expected = new Uint8ClampedArray(40 * 20 * 4)
  for (let pixel = 0; pixel < 40 * 20; pixel += 1) {
    const red = pixel % 40 >= 10 && pixel % 40 < 30
    expected.set(red ? [255, 0, 0, 255] : [255, 255, 255, 255], pixel * 4)
  }
  return expected
}

// The existing removed-iframe native control in capture-lifetime.test.ts
// retains its document in WebKit. Keep that engine limitation visible; these
// two strict three-GC release assertions use the same Chromium/Firefox domain.
test.runIf(server.browser !== 'webkit')(
  'a frozen CSS animation releases its source iframe before lazy rendering',
  async () => {
    const native = await sourceFrame(false)
    const captured = await sourceFrame(true)
    try {
      await threeGCs()
      const diagnosis = {
        nativeCollected: native.reference.deref() === undefined,
        capturedCollected: captured.reference.deref() === undefined,
      }
      if (cssAnimationLifetimeWitnessEnabled)
        await recordCSSAnimationGCWitness('frozen-before-render', diagnosis, {
          native: native.reference,
          captured: captured.reference,
        })
      expect(diagnosis, JSON.stringify(diagnosis)).toEqual({
        nativeCollected: true,
        capturedCollected: true,
      })
      const image = await captured.capture!.toImageData()
      expect([image.width, image.height]).toEqual([40, 20])
      expect(image.data).toEqual(expectedPixels())
    } finally {
      native.renderer.dispose()
      captured.renderer.dispose()
    }
  },
)

test.runIf(server.browser !== 'webkit')(
  'holding a disposed CSS animation capture releases its source iframe',
  async () => {
    const native = await sourceFrame(false)
    const captured = await sourceFrame(true)
    try {
      captured.capture!.dispose()
      captured.renderer.dispose()
      await threeGCs()
      const diagnosis = {
        nativeCollected: native.reference.deref() === undefined,
        capturedCollected: captured.reference.deref() === undefined,
      }
      if (cssAnimationLifetimeWitnessEnabled)
        await recordCSSAnimationGCWitness('disposed-capture', diagnosis, {
          native: native.reference,
          captured: captured.reference,
        })
      expect(diagnosis, JSON.stringify(diagnosis)).toEqual({
        nativeCollected: true,
        capturedCollected: true,
      })
      await expect(captured.capture!.toSvg()).rejects.toThrow(/disposed/)
    } finally {
      native.renderer.dispose()
      captured.renderer.dispose()
    }
  },
)
