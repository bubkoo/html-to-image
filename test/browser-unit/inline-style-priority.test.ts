import { expect, test, vi } from 'vitest'
import { commands, server } from 'vitest/browser'
import { createRenderer } from '../../src'

async function readNative(id: string) {
  const image = new Image()
  image.src =
    'data:image/png;base64,' + (await commands.screenshotScrollSource('#' + id))
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d')!.drawImage(image, 0, 0)
  return canvas
    .getContext('2d')!
    .getImageData(0, 0, canvas.width, canvas.height)
}
function difference(a: ImageData, b: ImageData) {
  expect([a.width, a.height]).toEqual([b.width, b.height])
  return a.data.reduce(
    (count, value, index) => count + Number(value !== b.data[index]),
    0,
  )
}
function png(image: ImageData) {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d')!.putImageData(image, 0, 0)
  return canvas.toDataURL().split(',')[1]
}

test.each([
  'selected-shorthand',
  'all-exclusions',
  'cssText-hook',
  'cssText-border-hook',
])(
  'inline source priority %s keeps computed values and author writes',
  async (mode) => {
    const cssTextHook =
      mode === 'cssText-hook' || mode === 'cssText-border-hook'
    const nonce = crypto.randomUUID()
    const root = document.createElement('div')
    root.id = 'priority-' + nonce
    root.style.cssText =
      'display:block;width:20px;height:20px;margin:0;padding:0;overflow:hidden'
    const box = document.createElement('div')
    box.id = 'priority-box-' + nonce
    box.style.cssText =
      mode === 'all-exclusions'
        ? 'all:initial!important;display:block!important;width:20px!important;height:20px!important;background-color:blue!important;--paint:blue;direction:rtl;unicode-bidi:embed'
        : mode === 'selected-shorthand' || mode === 'cssText-border-hook'
          ? 'display:block;width:20px;height:20px;box-sizing:border-box;border:0 solid lime;border-top-width:4px!important;background-color:blue!important'
          : 'display:block;width:20px;height:20px;background-color:blue!important'
    const style = document.createElement('style')
    style.textContent = `#${box.id}{background-color:red!important;opacity:.5!important${mode === 'selected-shorthand' ? ';border-top-width:8px!important' : ''}}`
    if (mode !== 'all-exclusions')
      box.style.setProperty('opacity', '1', 'important')
    root.append(style, box)
    const oracle = document.createElement('div')
    oracle.id = 'priority-oracle-' + nonce
    oracle.style.cssText = 'width:20px;height:20px;background:red'
    document.body.append(root, oracle)
    const sourceBefore = root.outerHTML
    const native = await readNative(root.id)
    const expected = cssTextHook ? await readNative(oracle.id) : native
    const observed: Record<string, string> = {}
    let cssTextReads = 0
    const original = window.getComputedStyle.bind(window)
    const spy = cssTextHook
      ? vi
          .spyOn(window, 'getComputedStyle')
          .mockImplementation((element, pseudo) => {
            const computed = original(element, pseudo)
            if (element !== box) return computed
            // Exercise the native cssText fast-path shape with real computed values.
            const serialization = document.createElement('div').style
            Array.from(computed as CSSStyleDeclaration).forEach((name) =>
              serialization.setProperty(name, computed.getPropertyValue(name)),
            )
            return new Proxy(computed, {
              get(target, key) {
                if (key === 'cssText') {
                  cssTextReads += 1
                  return serialization.cssText
                }
                const value = Reflect.get(target, key, target)
                return typeof value === 'function' ? value.bind(target) : value
              },
            })
          })
      : undefined
    const renderer = createRenderer({
      pixelRatio: 1,
      skipFonts: true,
      includeStyleProperties:
        mode === 'selected-shorthand'
          ? [
              'width',
              'height',
              'display',
              'box-sizing',
              'border-width',
              'border-style',
              'border-color',
              'background',
              'opacity',
            ]
          : undefined,
      onCloneNode(source, copy) {
        if (source !== box) return
        ;[
          'background-color',
          'border-top-width',
          'border-right-width',
          'opacity',
          'direction',
          'unicode-bidi',
          '--paint',
        ].forEach((name) => {
          observed[name] = copy.style.getPropertyPriority(name)
        })
        if (cssTextHook) {
          // This ordinary author write must clear the copied priority. The new
          // normal lime then loses to the retained source STYLE red!important.
          copy.style.setProperty('background-color', 'lime')
          observed.afterHook =
            copy.style.getPropertyPriority('background-color')
          if (mode === 'cssText-border-hook') {
            observed.borderTopBefore =
              copy.style.getPropertyValue('border-top-width')
            observed.borderBlockStartBefore = copy.style.getPropertyValue(
              'border-block-start-width',
            )
            copy.style.setProperty('border-top-width', '0px')
            observed.borderTopAfter =
              copy.style.getPropertyValue('border-top-width')
            observed.borderTopPriorityAfter =
              copy.style.getPropertyPriority('border-top-width')
          }
        }
      },
    })
    let capture
    try {
      capture = await renderer.capture(root)
      const actual = await capture.toImageData()
      const after = await readNative(root.id)
      const sourceUnchanged =
        sourceBefore === root.outerHTML && difference(native, after) === 0
      const channels = difference(expected, actual)
      await commands.recordScrollbarBoxEvidence(
        JSON.stringify({
          engine: server.browser,
          kind: 'inline-style-priority-' + mode,
          observed,
          cssTextReads,
          sourceBefore,
          sourceAfter: root.outerHTML,
          sourceUnchanged,
          nativeDifferentChannels: channels,
          native: png(native),
          authored: png(expected),
          capture: png(actual),
          frozenSVG: decodeURIComponent(await capture.toSvg()),
        }),
      )
      expect(sourceUnchanged).toBe(true)
      if (mode === 'cssText-border-hook') {
        expect(observed['border-top-width']).toBe('important')
        expect(observed.borderTopBefore).toBe('4px')
        expect(observed.borderTopAfter).toBe('0px')
        expect(observed.borderTopPriorityAfter).toBe('')
      }
      expect(channels).toBe(0)
      expect(observed['background-color']).toBe('important')
      expect(observed.opacity).toBe('important')
      if (mode === 'selected-shorthand') {
        expect(observed['border-top-width']).toBe('important')
        expect(observed['border-right-width']).toBe('')
      }
      if (mode === 'all-exclusions') {
        expect(observed.direction).toBe('')
        expect(observed['unicode-bidi']).toBe('')
        expect(observed['--paint']).toBe('')
      }
      if (cssTextHook) {
        expect(cssTextReads).toBeGreaterThan(0)
        expect(observed.afterHook).toBe('')
      }
    } finally {
      capture?.dispose()
      renderer.dispose()
      spy?.mockRestore()
      root.remove()
      oracle.remove()
    }
  },
)
