import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import { toImageData } from '../../src'

async function readPixels(url: string) {
  const image = new Image()
  image.src = url
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

function differentChannels(actual: ImageData, expected: ImageData) {
  return actual.data.reduce(
    (n, value, i) => n + Number(value !== expected.data[i]),
    0,
  )
}

test.runIf(server.browser === 'chromium').each([
  ['native', '', '', false],
  [
    'accent and color scheme',
    'accent-color:rgb(180,22,84);color-scheme:dark',
    '',
    false,
  ],
  ['author default-valued background', 'background:none', '', true],
  [
    'author default-valued border',
    '',
    '#native-progress>progress{border:0}',
    true,
  ],
])(
  'preserves %s progress appearance',
  async (name, inline, stylesheet, authored) => {
    const fixture = document.createElement('div')
    fixture.id = 'native-progress'
    fixture.style.cssText = 'width:160px;height:18px;background:white'
    const progress = document.createElement('progress')
    progress.value = 32
    progress.max = 100
    progress.style.cssText = `display:block;width:160px;height:18px;${inline}`
    const style = document.createElement('style')
    style.textContent = stylesheet
    fixture.append(progress)
    document.head.append(style)
    document.body.append(fixture)
    try {
      const source = progress.outerHTML
      const screenshot =
        await commands.screenshotScrollSource('#native-progress')
      const native = await readPixels(`data:image/png;base64,${screenshot}`)
      let copiedBackground: string | undefined
      const exported = await toImageData(fixture, {
        pixelRatio: 1,
        skipFonts: true,
        onCloneNode: (input, copy) => {
          if (input === progress) copiedBackground = copy.style.backgroundImage
        },
      })
      expect([exported.width, exported.height]).toEqual([160, 18])
      if (authored || navigator.platform.startsWith('Mac')) {
        expect(differentChannels(exported, native)).toBe(0)
      } else {
        expect(copiedBackground).toBe('none')
        const raw = [
          '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="18">',
          '<foreignObject width="160" height="18">',
          '<div xmlns="http://www.w3.org/1999/xhtml" style="background:white">',
          source,
          '</div></foreignObject></svg>',
        ].join('')
        const isolated = await readPixels(
          `data:image/svg+xml;charset=utf-8,${encodeURIComponent(raw)}`,
        )
        const fillSample = (image: ImageData) => {
          const offset = (9 * image.width + 20) * 4
          return [...image.data.slice(offset, offset + 4)]
        }
        console.warn('Chromium progress image comparison', {
          platform: navigator.platform,
          name,
          native: fillSample(native),
          isolated: fillSample(isolated),
          isolatedDiff: differentChannels(isolated, native),
        })
      }
      expect(progress.outerHTML).toBe(source)
    } finally {
      fixture.remove()
      style.remove()
    }
  },
)
