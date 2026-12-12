import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import { createRenderer } from '../../src'

test.each([
  'light-default',
  'light-end-insets',
  'shadow-default',
  'shadow-end-insets',
])('%s preserves two-axis scrolling and local fixed content', async (kind) => {
  const id = 'scroll-end-insets-' + crypto.randomUUID()
  const host = document.createElement('div')
  host.style.cssText =
    'position:fixed;left:32px;top:32px;width:60px;height:60px;margin:0;padding:0;border:0'
  const tree = kind.startsWith('shadow')
    ? host.attachShadow({ mode: 'open' })
    : host
  const root = document.createElement('div')
  root.id = id
  root.style.cssText =
    'position:relative;width:60px;height:60px;margin:0;padding:0;border:0;overflow:auto;overflow-anchor:none;scrollbar-width:none;background:white'
  root.innerHTML =
    '<div style="position:relative;transform:translate(0px);width:160px;height:160px;background:white"><div style="position:fixed;right:6px;bottom:7px;width:8px;height:8px;background:red"></div></div>' +
    `<div id="${id}-anchor" style="display:block;position:absolute;right:-70px;bottom:-75px;width:12px;height:10px;z-index:2;background:blue"></div>`
  tree.append(root)
  document.body.append(host)
  root.scrollLeft = root.scrollTop = 90
  const before = root.outerHTML
  const scroll = [root.scrollLeft, root.scrollTop]
  expect(scroll).toEqual([90, 90])
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    ...(kind.endsWith('end-insets')
      ? {
          stylePropertiesForNode: (node) =>
            node instanceof Element && node.id === id + '-anchor'
              ? [
                  'display',
                  'position',
                  'width',
                  'height',
                  'right',
                  'bottom',
                  'z-index',
                  'background-color',
                ]
              : undefined,
        }
      : {}),
  })
  let capture
  try {
    const png = await commands.screenshotScrollSource('#' + id)
    const image = new Image()
    image.src = 'data:image/png;base64,' + png
    await image.decode()
    expect([image.naturalWidth, image.naturalHeight]).toEqual([60, 60])
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 60
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    const native = context.getImageData(0, 0, 60, 60)
    // Ensure both positioned controls are visible in the independent oracle.
    const colors = new Set<string>()
    for (let i = 0; i < native.data.length; i += 4)
      colors.add(Array.from(native.data.subarray(i, i + 4)).join(','))
    expect(colors.has('0,0,255,255')).toBe(true)
    expect(colors.has('255,0,0,255')).toBe(true)
    capture = await renderer.capture(root)
    const actual = await capture.toImageData()
    expect([actual.width, actual.height]).toEqual([60, 60])
    expect(Array.from(actual.data)).toEqual(Array.from(native.data))
    expect(root.outerHTML).toBe(before)
    expect([root.scrollLeft, root.scrollTop]).toEqual(scroll)
  } finally {
    capture?.dispose()
    renderer.dispose()
    host.remove()
  }
})
