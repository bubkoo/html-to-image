import { expect, test, vi } from 'vitest'
import { commands, server } from 'vitest/browser'
import { toImageData, toSvg } from '../../src'
import { restoreNativeProgressAppearance } from '../../src/progress-appearance'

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

function shadowProgress(mode: ShadowRootMode = 'open') {
  const host = document.createElement('div')
  host.id = 'shadow-progress'
  host.style.cssText = 'width:160px;height:18px;background:white'
  const shadow = host.attachShadow({ mode })
  const progress = document.createElement('progress')
  progress.value = 32
  progress.max = 100
  progress.style.cssText = 'display:block;width:160px;height:18px'
  shadow.append(progress)
  document.body.append(host)
  return { host, shadow, progress }
}

test.runIf(
  server.browser === 'chromium' && navigator.platform.startsWith('Mac'),
)(
  'a native progress in a bare shadow root matches its visible pixels',
  async () => {
    const { host } = shadowProgress()
    try {
      const screenshot =
        await commands.screenshotScrollSource('#shadow-progress')
      const native = await readPixels(`data:image/png;base64,${screenshot}`)
      const exported = await toImageData(host, {
        pixelRatio: 1,
        skipFonts: true,
      })
      expect([exported.width, exported.height]).toEqual([160, 18])
      expect(differentChannels(exported, native)).toBe(0)
    } finally {
      host.remove()
    }
  },
)

test
  .runIf(server.browser === 'chromium')
  .each([
    'bare',
    'light',
    'document',
    'part',
    'style',
    'adopted',
    'inline',
    'wrapper',
    'closed',
    'fragment',
  ])('protects shadow progress paint in the %s case', async (name) => {
  // Check the macOS selection policy separately from native rasterization.
  const platform = vi
    .spyOn(navigator, 'platform', 'get')
    .mockReturnValue('MacIntel')
  const { host, shadow, progress } = shadowProgress(
    name === 'closed' ? 'closed' : 'open',
  )
  const style = document.createElement('style')
  try {
    if (name === 'light') {
      host.before(progress)
    } else if (name === 'document' || name === 'part') {
      style.textContent =
        name === 'part'
          ? '#shadow-progress::part(bar){background:none}'
          : 'progress{border:0}'
      if (name === 'part') progress.setAttribute('part', 'bar')
      document.head.append(style)
    } else if (name === 'style') {
      style.textContent = ':host > progress{border:0}'
      shadow.append(style)
    } else if (name === 'adopted') {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('progress{background:none}')
      shadow.adoptedStyleSheets = [sheet]
    } else if (name === 'inline') {
      progress.style.background = 'none'
    } else if (name === 'wrapper') {
      const wrapper = document.createElement('div')
      wrapper.append(progress)
      shadow.append(wrapper)
    } else if (name === 'fragment') {
      // A detached fragment has no computed style. Supply a copied UA box.
      document.createDocumentFragment().append(progress)
      const copy = document.createElement('progress').style
      copy.cssText = 'appearance:auto;background:none'
      restoreNativeProgressAppearance(progress, copy, new WeakMap())
      expect(copy.backgroundImage).toBe('none')
      return
    }
    let copied: string | undefined
    await toSvg(progress, {
      skipFonts: true,
      width: 160,
      height: 18,
      onCloneNode(input, copy) {
        if (input === progress) copied = copy.style.backgroundImage
      },
    })
    expect(copied).toBe(
      ['bare', 'light', 'document'].includes(name) ? '' : 'none',
    )
  } finally {
    host.remove()
    style.remove()
    progress.remove()
    platform.mockRestore()
  }
})
