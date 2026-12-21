import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import { toImageData } from '../../src'

test.runIf(server.browser === 'chromium').each([
  ['native', '', ''],
  [
    'accent and color scheme',
    'accent-color:rgb(180,22,84);color-scheme:dark',
    '',
  ],
  ['author default-valued background', 'background:none', ''],
  ['author default-valued border', '', '#native-progress>progress{border:0}'],
])('preserves %s progress appearance', async (_, inline, stylesheet) => {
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
    const screenshot = await commands.screenshotScrollSource('#native-progress')
    const image = new Image()
    image.src = `data:image/png;base64,${screenshot}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    const native = context.getImageData(0, 0, canvas.width, canvas.height)
    const exported = await toImageData(fixture, {
      pixelRatio: 1,
      skipFonts: true,
    })
    expect([exported.width, exported.height]).toEqual([160, 18])
    const differingChannels = exported.data.reduce(
      (n, value, i) => n + Number(value !== native.data[i]),
      0,
    )
    expect(differingChannels).toBe(0)
    expect(progress.outerHTML).toBe(source)
  } finally {
    fixture.remove()
    style.remove()
  }
})
