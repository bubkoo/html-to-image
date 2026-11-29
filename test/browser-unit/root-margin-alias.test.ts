import { expect, test, vi } from 'vitest'
import { commands } from 'vitest/browser'
import { createRenderer } from '../../src'
import type { Options } from '../../src'

;['onClone-logical', 'style-logical', 'physical-important-logical'].forEach(
  (kind) => {
    test(`important source margin preserves explicit ${kind} pixels and alpha`, async () => {
      const stage = document.createElement('div')
      stage.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647'
      const root = document.createElement('div')
      root.id = 'important-alias-source'
      root.style.cssText = 'display:flex;width:160px;height:80px;background:red'
      root.innerHTML =
        '<style>#important-alias-source{margin:24px!important}</style>' +
        '<div style="flex:none;width:80px;height:80px;background:red"></div>' +
        '<div style="flex:none;width:80px;height:80px;background:blue"></div>'
      const oracle = document.createElement('div')
      oracle.id = 'important-alias-oracle'
      oracle.style.cssText =
        'display:flow-root;width:160px;height:80px;overflow:hidden;background:white'
      const expected = root.cloneNode(true) as HTMLElement
      expected.removeAttribute('id')
      expected.querySelector('style')!.remove()
      const top = kind === 'physical-important-logical' ? 0 : 16
      expected.style.margin = `${top}px 0 0 16px`
      oracle.append(expected)
      stage.append(root, oracle)
      document.body.append(stage)
      const before = root.outerHTML
      const renderer = createRenderer()
      try {
        const png = await commands.screenshotScrollSource('#' + oracle.id)
        const nativeImage = new Image()
        nativeImage.src = 'data:image/png;base64,' + png
        await nativeImage.decode()
        oracle.remove()
        const options: Options = { pixelRatio: 1, skipFonts: true }
        if (kind === 'style-logical')
          options.style = {
            marginBlockStart: '16px',
            marginInlineStart: '16px',
          }
        else
          options.onClone = ({ root: copy }) => {
            if (kind === 'physical-important-logical')
              copy.style.setProperty('margin-top', '0px', 'important')
            copy.style.marginBlockStart = '16px'
            copy.style.marginInlineStart = '16px'
          }
        const capture = await renderer.capture(root, options)
        try {
          const svg = await capture.toSvg()
          expect(decodeURIComponent(svg)).toContain('--hti-')
          const actual = await capture.toImageData()
          expect([actual.width, actual.height]).toEqual([160, 80])
          const canvas = document.createElement('canvas')
          canvas.width = actual.width
          canvas.height = actual.height
          const context = canvas.getContext('2d')!
          context.drawImage(nativeImage, 0, 0)
          const native = context.getImageData(0, 0, 160, 80)
          let alphaDifferentPixels = 0
          for (let y = 0; y < actual.height; y += 1)
            for (let x = 0; x < actual.width; x += 1)
              if (
                actual.data[4 * (y * actual.width + x) + 3] !==
                (x < 16 || y < top ? 0 : 255)
              )
                alphaDifferentPixels += 1
          context.putImageData(actual, 0, 0)
          context.globalCompositeOperation = 'destination-over'
          context.fillStyle = 'white'
          context.fillRect(0, 0, 160, 80)
          const opaque = context.getImageData(0, 0, 160, 80)
          expect(Array.from(opaque.data)).toEqual(Array.from(native.data))
          expect(alphaDifferentPixels).toBe(0)
          expect(root.outerHTML).toBe(before)
        } finally {
          capture.dispose()
        }
      } finally {
        renderer.dispose()
        stage.remove()
      }
    })
  },
)

test('an unavailable margin parser preserves the prior lazy SVG path', async () => {
  const root = document.createElement('div')
  root.id = 'unavailable-margin-parser'
  root.style.cssText = 'width:20px;height:20px;background:green'
  root.innerHTML =
    '<style>#unavailable-margin-parser{margin:24px!important}</style>'
  document.body.append(root)
  const before = root.outerHTML
  const parser = vi.spyOn(window, 'DOMParser').mockImplementation(() => {
    throw new TypeError('Controlled parser refusal')
  })
  const renderer = createRenderer({ skipFonts: true })
  try {
    const snapshot = await renderer.capture(root)
    try {
      const svg = decodeURIComponent(await snapshot.toSvg())
      expect(svg).not.toContain('--hti-')
      expect(svg).toContain('margin:24px!important')
      expect(root.outerHTML).toBe(before)
      expect(parser).toHaveBeenCalled()
    } finally {
      snapshot.dispose()
    }
  } finally {
    parser.mockRestore()
    renderer.dispose()
    root.remove()
  }
})
