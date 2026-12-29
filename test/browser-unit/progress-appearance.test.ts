import { expect, test, vi } from 'vitest'
import { commands, server } from 'vitest/browser'
import { toCanvas, toImageData, toSvg } from '../../src'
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

test
  .runIf(server.browser === 'chromium')
  .each([
    'assigned',
    'fallback',
    'slotted rule',
    'document rule',
    'adopted sheet',
    'fallback rule',
    'wrapped slot',
    'namespaced rule',
    'other platform',
  ])('preserves the %s progress paint in a slot', async (mode) => {
  const mac = navigator.platform.startsWith('Mac')
  const { host, shadow, progress } = shadowProgress()
  const slot = document.createElement('slot')
  const style = document.createElement('style')
  shadow.append(slot)
  if (mode.startsWith('fallback')) slot.append(progress)
  else host.append(progress)
  if (mode === 'slotted rule') {
    style.textContent = '::slotted(progress){border:0}'
    shadow.append(style)
  } else if (mode === 'document rule') {
    style.textContent = '#shadow-progress > progress{background:none}'
    document.head.append(style)
  } else if (mode === 'adopted sheet') {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('::slotted(progress){background:none}')
    shadow.adoptedStyleSheets = [sheet]
  } else if (mode === 'fallback rule') {
    style.textContent = 'slot > progress{border:0}'
    shadow.append(style)
  } else if (mode === 'namespaced rule') {
    style.textContent =
      '@namespace svg url("http://www.w3.org/2000/svg");svg|path{border:0}'
    document.head.append(style)
  } else if (mode === 'wrapped slot') {
    const wrapper = shadow.appendChild(document.createElement('div'))
    wrapper.append(slot)
  }
  try {
    const before = host.outerHTML + shadow.innerHTML
    if (
      mac &&
      !['wrapped slot', 'namespaced rule', 'other platform'].includes(mode)
    ) {
      const screenshot =
        await commands.screenshotScrollSource('#shadow-progress')
      const native = await readPixels(`data:image/png;base64,${screenshot}`)
      const canvas = await toCanvas(host)
      expect([canvas.width, canvas.height]).toEqual([160, 18])
      const image = canvas.getContext('2d')!.getImageData(0, 0, 160, 18)
      expect(differentChannels(image, native)).toBe(0)
    }
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue(
      mode === 'other platform' ? 'Win32' : 'MacIntel',
    )
    const svg = await toSvg(host)
    const copy = new DOMParser().parseFromString(
      decodeURIComponent(svg.split(',')[1]),
      'image/svg+xml',
    )
    const bar = copy.querySelector<HTMLProgressElement>('slot > progress')!
    expect(bar.style.backgroundImage).toBe(
      mode === 'assigned' || mode === 'fallback' ? '' : 'none',
    )
    expect(host.outerHTML + shadow.innerHTML).toBe(before)
  } finally {
    vi.restoreAllMocks()
    style.remove()
    host.remove()
  }
})

test.runIf(server.browser === 'chromium')(
  'restoring fallback progress paint does not read slot assignments again',
  async () => {
    const { host, shadow, progress } = shadowProgress()
    const slot = shadow.appendChild(document.createElement('slot'))
    slot.append(progress)
    const assigned = slot.assignedNodes.bind(slot)
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel')
    let calls = 0
    let reads = 0
    Object.defineProperty(slot, 'assignedNodes', {
      get() {
        reads += 1
        return () => {
          calls += 1
          if (calls > 1) throw new Error('Duplicate slot assignment lookup')
          return assigned()
        }
      },
    })
    try {
      await toSvg(progress)
      expect([reads, calls]).toEqual([0, 0])
      await toSvg(host)
      expect(calls).toBe(1)
    } finally {
      platform.mockRestore()
      host.remove()
    }
  },
)

test.runIf(server.browser === 'chromium').each(['assigned', 'fallback'])(
  'does not introduce extra accessors for %s progress paint',
  async (mode) => {
    const { host, shadow, progress } = shadowProgress()
    const slot = shadow.appendChild(document.createElement('slot'))
    const assigned = mode === 'assigned'
    if (assigned) host.append(progress)
    else slot.append(progress)
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel')
    const unexpected = () => {
      throw new Error('Unexpected lookup')
    }
    Object.defineProperty(slot, 'parentNode', { get: unexpected })
    Object.defineProperty(progress, 'matches', { get: unexpected })
    if (assigned) {
      Object.defineProperty(progress.style, 'length', { get: unexpected })
      Object.defineProperty(progress, 'position', { get: unexpected })
      Object.defineProperty(progress, 'getAnimations', { get: unexpected })
    }
    try {
      expect(await toSvg(host)).toContain('data:image/svg+xml')
    } finally {
      platform.mockRestore()
      host.remove()
    }
  },
)

test.runIf(server.browser === 'chromium').each([
  ['assigned', 'ordinary'],
  ['assigned', 'assigned'],
  ['ordinary', 'assigned'],
])(
  'a %s bar does not hide new document paint on a later %s bar',
  async (first, second) => {
    const root = document.body.appendChild(document.createElement('div'))
    const sheet = document.head.appendChild(document.createElement('style'))
    const add = (kind: string) => {
      const { host, shadow, progress } = shadowProgress()
      host.removeAttribute('id')
      if (kind === 'assigned') {
        shadow.append(document.createElement('slot'))
        host.append(progress)
        root.append(host)
      } else {
        host.remove()
        root.append(progress)
      }
      return progress
    }
    const one = add(first)
    const two = add(second)
    two.id = 'later-bar'
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel')
    try {
      const colors: string[] = []
      await toSvg(root, {
        skipFonts: true,
        onCloneNode(source, copy) {
          if (source === one) sheet.textContent = '#later-bar{background:red}'
          if (source === two) colors.push(copy.style.backgroundColor)
        },
      })
      expect(colors).toEqual(['rgb(255, 0, 0)'])
    } finally {
      platform.mockRestore()
      root.remove()
      sheet.remove()
    }
  },
)

test
  .runIf(server.browser === 'chromium')
  .each([
    'stable',
    'yield',
    'clone',
    'tinted',
    'transparent',
    'forced',
    'unavailable',
    'layer',
    'border',
  ])(
  'copies current document paint for successive progress bars (%s)',
  async (boundary) => {
    const root = document.body.appendChild(document.createElement('div'))
    const sheet = document.head.appendChild(document.createElement('style'))
    root.innerHTML =
      '<progress value="0.5"></progress><progress id="next-bar" value="0.5"></progress>'
    const first = root.querySelector('progress')!
    const paint =
      boundary === 'tinted'
        ? 'rgba(255, 0, 0, 0.25)'
        : boundary === 'transparent'
          ? 'rgba(255, 0, 0, 0)'
          : 'rgb(255, 0, 0)'
    const update = () => {
      const image =
        boundary === 'layer'
          ? 'background-image:linear-gradient(red,blue)'
          : boundary === 'border'
            ? 'border-image-source:linear-gradient(red,blue)'
            : ''
      sheet.textContent = `#next-bar{background:${paint};opacity:.5;${image}}`
    }
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0)
    const uncertain = boundary === 'forced' || boundary === 'unavailable'
    if (uncertain) {
      const query = window.matchMedia.bind(window)
      vi.spyOn(window, 'matchMedia').mockImplementation((media) => {
        if (media !== '(forced-colors: active)') return query(media)
        if (boundary === 'unavailable') throw new Error('Unavailable')
        return query('all')
      })
    }
    if (boundary === 'stable') update()
    if (boundary === 'yield') {
      // Force exactly one real task boundary after inspecting the first bar.
      const position = first.position
      vi.spyOn(first, 'position', 'get').mockImplementation(() => {
        clock.mockReturnValue(20)
        return position
      })
      vi.stubGlobal(
        'MessageChannel',
        class extends MessageChannel {
          constructor() {
            super()
            this.port1.addEventListener('message', update, { once: true })
          }
        },
      )
    }
    try {
      const svg = await toSvg(root, {
        skipFonts: true,
        ...(boundary !== 'stable' &&
          boundary !== 'yield' && {
            onCloneNode(node) {
              if (node === first) update()
            },
          }),
      })
      const doc = new DOMParser().parseFromString(
        decodeURIComponent(svg.split(',')[1]),
        'image/svg+xml',
      )
      const bar = doc.querySelector<HTMLProgressElement>('#next-bar')!
      expect(bar.style.opacity).toBe('0.5')
      const keep = ['stable', 'yield', 'clone', 'tinted'].includes(boundary)
      expect(bar.style.backgroundColor).toBe(keep ? paint : '')
    } finally {
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
      root.remove()
      sheet.remove()
    }
  },
)

test
  .runIf(server.browser === 'chromium')
  .each(['rgb(255, 0, 0)', 'rgba(10, 20, 30, 0.05)'])(
  'keeps slotted paint (%s) on the first control without an exposed slot',
  async (paint) => {
    const host = document.body.appendChild(document.createElement('div'))
    const bar = host.appendChild(document.createElement('progress'))
    bar.value = 0.5
    const shadow = host.attachShadow({ mode: 'closed' })
    shadow.innerHTML = `<style>::slotted(progress){background:${paint}}</style><slot></slot>`
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel')
    try {
      expect(bar.assignedSlot).toBeNull()
      expect(getComputedStyle(bar).backgroundColor).toBe(paint)
      const svg = await toSvg(bar, { skipFonts: true })
      const doc = new DOMParser().parseFromString(
        decodeURIComponent(svg.split(',')[1]),
        'image/svg+xml',
      )
      expect(doc.querySelector('progress')!.style.backgroundColor).toBe(paint)
    } finally {
      platform.mockRestore()
      host.remove()
    }
  },
)

test.runIf(server.browser === 'chromium').each([
  ['backgroundColor', '', 'rgb(255, 0, 0)'],
  ['backgroundImage', 'background-image:linear-gradient(red,blue)', ''],
  ['borderImageSource', 'border-image-source:linear-gradient(red,blue)', ''],
])(
  'reads progress paint from CSS even with a custom %s getter',
  (key, image, expected) => {
    const bar = document.body.appendChild(document.createElement('progress'))
    bar.value = 0.5
    const copy = document.createElement('progress').style
    copy.cssText = `appearance:auto;background-color:rgb(255,0,0);background-image:none;border-image-source:none;${image}`
    const getter = vi.fn(() => {
      throw new Error('Unexpected style getter')
    })
    Object.defineProperty(copy, key, { get: getter })
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel')
    try {
      restoreNativeProgressAppearance(bar, copy, new WeakMap([[document, []]]))
      expect(getter).not.toHaveBeenCalled()
      expect(copy.getPropertyValue('background-color')).toBe(expected)
    } finally {
      platform.mockRestore()
      bar.remove()
    }
  },
)

test.runIf(server.browser === 'chromium').each([false, true])(
  'preserves previous paint for a wrapped style (cached: %s)',
  (cached) => {
    const bar = document.body.appendChild(document.createElement('progress'))
    bar.value = 0.5
    const copy = document.createElement('progress').style
    copy.cssText =
      'appearance:auto;background-color:rgb(255,0,0);background-image:none;border-image-source:none'
    const wrapped = new Proxy(copy, {
      get(target, key) {
        const value = Reflect.get(target, key)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
    const cache = new WeakMap<Document, string[]>()
    if (cached) cache.set(document, [])
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel')
    try {
      restoreNativeProgressAppearance(bar, wrapped, cache)
      expect(copy.backgroundColor).toBe(cached ? 'rgb(255, 0, 0)' : '')
    } finally {
      platform.mockRestore()
      bar.remove()
    }
  },
)

test.runIf(server.browser === 'chromium').each([
  ['svg|path', '', ''],
  ['svg|path, svg|rect', '', ''],
  ['html|progress', 'none', 'none'],
  ['html|progress.marked', '', 'none'],
  ['html|progress.marked\u00a0', 'none', 'none'],
  ['svg|path, progress', 'none', 'none'],
  ['progress:not(svg|path)', 'none', 'none'],
  ['*|progress', 'none', 'none'],
  ['[lang|=de]', '', ''],
] as const)(
  'captures ordinary progress with %s paint',
  async (selector, first, second) => {
    const root = document.createElement('div')
    const style = document.createElement('style')
    style.textContent = [
      '@namespace svg url("http://www.w3.org/2000/svg");',
      '@namespace html url("http://www.w3.org/1999/xhtml");',
      selector + '{border:0}',
    ].join('')
    root.innerHTML =
      '<progress value="0.4"></progress><progress class="marked" value="0.6"></progress>'
    document.head.append(style)
    document.body.append(root)
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel')
    try {
      const before = root.outerHTML
      const svg = await toSvg(root, { skipFonts: true })
      const doc = new DOMParser().parseFromString(
        decodeURIComponent(svg.split(',')[1]),
        'image/svg+xml',
      )
      expect(
        Array.from(
          doc.querySelectorAll('progress'),
          (bar) => bar.style.backgroundImage,
        ),
      ).toEqual([first, second])
      expect(root.outerHTML).toBe(before)
    } finally {
      platform.mockRestore()
      root.remove()
      style.remove()
    }
  },
)

test.runIf(server.browser === 'chromium')(
  'keeps errors from an overridden progress matcher for qualified selectors',
  async () => {
    const style = document.createElement('style')
    style.textContent =
      '@namespace svg url("http://www.w3.org/2000/svg");svg|path{border:0}'
    const bar = document.createElement('progress')
    bar.value = 0.5
    const failure = new DOMException('custom matcher', 'SyntaxError')
    bar.matches = (selector) => {
      if (selector === 'svg|path') throw failure
      return Element.prototype.matches.call(bar, selector)
    }
    document.head.append(style)
    document.body.append(bar)
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel')
    try {
      await expect(toSvg(bar, { skipFonts: true })).rejects.toBe(failure)
    } finally {
      platform.mockRestore()
      bar.remove()
      style.remove()
    }
  },
)

test('leaves progress paint in a document without a browsing context alone', () => {
  const doc = document.implementation.createHTMLDocument()
  const bar = doc.createElement('progress')
  const copy = doc.createElement('progress').style
  copy.backgroundColor = 'red'
  restoreNativeProgressAppearance(bar, copy, new WeakMap())
  expect(copy.backgroundColor).toBe('red')
})
