/// <reference lib="es2021.weakref" />
import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import { createRenderer } from '../../src'
import { readDOMMethod, readDOMProperty } from '../../src/dom'
import {
  cssAnimationGCWitnessEnabled,
  recordCSSAnimationGCWitness,
} from './css-animation-gc-witness'

async function importantSource(captured: boolean) {
  const frame = document.createElement('iframe')
  frame.srcdoc =
    '<!doctype html><body><div id="important-source" style="width:20px;height:20px;background:green"><style>#important-source{margin:24px!important}</style></div></body>'
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  document.body.append(frame)
  const renderer = captured
    ? createRenderer({ pixelRatio: 1, skipFonts: true })
    : undefined
  try {
    await loaded
    frame.onload = null
    const doc = readDOMProperty(frame, 'contentDocument')!,
      root = readDOMMethod(doc, 'getElementById')('important-source')!
    const before = readDOMProperty(
      readDOMProperty(doc, 'documentElement'),
      'outerHTML',
    )
    const capture = renderer ? await renderer.capture(root) : undefined
    const svg = capture ? await capture.toSvg() : undefined
    return {
      reference: new WeakRef(doc),
      capture,
      renderer,
      sourceUnchanged:
        readDOMProperty(
          readDOMProperty(doc, 'documentElement'),
          'outerHTML',
        ) === before,
      hasMarginCascade: svg
        ? decodeURIComponent(svg.slice(svg.indexOf(',') + 1)).includes('--hti-')
        : false,
    }
  } catch (error) {
    renderer?.dispose()
    throw error
  } finally {
    frame.onload = null
    frame.remove()
  }
}

test('holding a margin-cascade snapshot releases its removed source iframe', async () => {
  const frames = Array.from(document.querySelectorAll('iframe'))
  const native = await importantSource(false)
  const held = await importantSource(true)
  try {
    expect(native.sourceUnchanged).toBe(true)
    expect(held.sourceUnchanged).toBe(true)
    expect(held.hasMarginCascade).toBe(true)
    expect(Array.from(document.querySelectorAll('iframe'))).toEqual(frames)
    // Match the existing removed-frame native GC capability boundary exactly.
    if (server.browser !== 'webkit') {
      await commands.collectGarbage()
      await commands.collectGarbage()
      await commands.collectGarbage()
      const diagnosis = {
        nativeCollected: native.reference.deref() === undefined,
        capturedCollected: held.reference.deref() === undefined,
      }
      if (
        cssAnimationGCWitnessEnabled &&
        (!diagnosis.nativeCollected || !diagnosis.capturedCollected)
      )
        await recordCSSAnimationGCWitness('root-margin-cascade', diagnosis, {
          native: native.reference,
          captured: held.reference,
        }).catch(() => {})
      expect(diagnosis.nativeCollected, JSON.stringify(diagnosis)).toBe(true)
      expect(diagnosis.capturedCollected, JSON.stringify(diagnosis)).toBe(true)
    }
    const canvas = await held.capture!.toCanvas()
    expect(canvas.ownerDocument).toBe(document)
    expect([canvas.width, canvas.height]).toEqual([20, 20])
    const image = canvas.getContext('2d')!.getImageData(0, 0, 20, 20)
    expect(
      Array.from(image.data).every(
        (value, index) => value === [0, 128, 0, 255][index % 4],
      ),
    ).toBe(true)
  } finally {
    held.capture?.dispose()
    held.renderer?.dispose()
  }
  expect(Array.from(document.querySelectorAll('iframe'))).toEqual(frames)
})
