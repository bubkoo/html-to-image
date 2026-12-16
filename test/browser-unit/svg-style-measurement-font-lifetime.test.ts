/// <reference lib="es2021.weakref" />

import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import { readDOMMethod, readDOMProperty } from '../../src/dom'
import { createSVGStyleEnvironment } from '../../src/svg-style-scope'

function fontState(doc: Document) {
  const state: string[] = []
  doc.fonts.forEach((font) => state.push(font.family + ':' + font.status))
  return state
}

async function sourceWithScriptFont(openOwner: boolean) {
  const frame = document.createElement('iframe')
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  frame.srcdoc = '<!doctype html><body>Script font source</body>'
  document.body.append(frame)
  let environment: ReturnType<typeof createSVGStyleEnvironment> | undefined
  try {
    await loaded
    frame.onload = null
    const source = readDOMProperty(frame, 'contentDocument')!
    const view = readDOMProperty(source, 'defaultView') as Window &
      typeof globalThis
    const FontFaceConstructor = readDOMProperty(view, 'FontFace')
    const family = 'SVG-Owner-Font-' + crypto.randomUUID()
    const face = new FontFaceConstructor(
      family,
      'url("/test/browser/fixtures/font-metrics.ttf")',
    )
    await readDOMMethod(face, 'load')()
    const fonts = readDOMProperty(source, 'fonts') as FontFaceSet & {
      add(font: FontFace): FontFaceSet
    }
    readDOMMethod(fonts, 'add')(face)
    const reference = new WeakRef(source)
    if (!openOwner) return { reference }

    environment = createSVGStyleEnvironment(source)
    const measurement = await environment.getDocument()
    expect(fontState(measurement)).toEqual([family + ':loaded'])
    environment.dispose()
    expect(fontState(source)).toEqual([family + ':loaded'])
    return { reference, environment, measurement }
  } finally {
    environment?.dispose()
    frame.onload = null
    frame.remove()
  }
}

test('disposing an SVG measurement releases borrowed script fonts while its document is retained', async () => {
  const frames = Array.from(document.querySelectorAll('iframe'))
  const native = await sourceWithScriptFont(false)
  const kept = await sourceWithScriptFont(true)

  if (server.browser !== 'webkit') {
    await commands.collectGarbage()
    await commands.collectGarbage()
    await commands.collectGarbage()
    expect(native.reference.deref() === undefined).toBe(true)
    expect(kept.reference.deref() === undefined).toBe(true)
  }

  expect(fontState(kept.measurement!)).toEqual([])
  await expect(kept.environment!.getDocument()).rejects.toThrow(/disposed/)
  expect(Array.from(document.querySelectorAll('iframe'))).toEqual(frames)
})
