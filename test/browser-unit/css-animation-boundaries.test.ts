import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import { createRenderer } from '../../src'

const fixtureURL = '/test/browser/fixtures/css-animation-snapshots.mjs'

async function nativeImage(id: string) {
  const png = await commands.screenshotScrollSource('#' + id)
  const image = new Image()
  image.src = 'data:image/png;base64,' + png
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

const boundaries = [
  'supported-single-iteration',
  'alternate-iterations',
  'additional-keyframe-property',
  'missing-keyframe-endpoints',
  'print-stylesheet',
  'unlabelled-unicode-stylesheet',
] as const

test.each(boundaries)(
  '%s keeps the source pose and an explicit stopped clone through animation fallback',
  async (kind) => {
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const source = await fixture.createCSSAnimationFixture('normal', false)
    const box = source.root.querySelector('#' + source.id + '-box')!
    const animation = box.getAnimations()[0] as CSSAnimation
    const effect = animation.effect as KeyframeEffect
    let extra: HTMLStyleElement | HTMLLinkElement | undefined
    if (kind === 'alternate-iterations')
      effect.updateTiming({ direction: 'alternate', iterations: 2 })
    if (kind === 'additional-keyframe-property')
      effect.setKeyframes([
        { transform: 'translateX(0px)', backgroundColor: 'red' },
        { transform: 'translateX(20px)', backgroundColor: 'red' },
      ])
    if (kind === 'missing-keyframe-endpoints')
      effect.setKeyframes([
        { offset: 0.25, transform: 'translateX(0px)' },
        { offset: 0.75, transform: 'translateX(20px)' },
      ])
    if (kind === 'print-stylesheet') {
      extra = document.createElement('style')
      extra.media = 'print'
      extra.textContent = '#' + source.id + '{color:blue}'
      source.root.prepend(extra)
    }
    if (kind === 'unlabelled-unicode-stylesheet') {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href =
        'data:text/css,' +
        encodeURIComponent('#' + source.id + '{--caption:"✓"}')
      const loaded = new Promise<void>((resolve, reject) => {
        link.onload = () => resolve()
        link.onerror = () => reject(new Error('data stylesheet failed'))
      })
      extra = link
      source.root.prepend(link)
      await loaded
      link.onload = null
      link.onerror = null
    }
    const renderer = createRenderer({
      width: 40,
      height: 20,
      pixelRatio: 1,
      skipFonts: true,
      onClone: ({ root }) => {
        const target = root.querySelector(
          '#' + source.id + '-box',
        )! as HTMLElement
        // Explicitly stop only the clone. Its already copied transform remains
        // the native source pose, independently of the private animation path.
        target.style.setProperty('animation-name', 'none', 'important')
      },
    })
    let capture
    try {
      await animation.ready
      const before = source.state(),
        native = await nativeImage(source.id),
        transform = getComputedStyle(box).transform
      expect(transform).not.toBe('none')
      capture = await renderer.capture(source.root)
      const url = await capture.toSvg(),
        svg = decodeURIComponent(url.slice(url.indexOf(',') + 1))
      expect(svg.includes('hti_animation_')).toBe(
        kind === 'supported-single-iteration',
      )
      const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
      const target = parsed.querySelector(
        '#' + source.id + '-box',
      )! as HTMLElement
      if (kind !== 'supported-single-iteration') {
        expect(target.style.animationName).toBe('none')
        expect(target.style.getPropertyPriority('animation-name')).toBe(
          'important',
        )
      }
      expect(target.style.transform).toBe(transform)
      if (extra instanceof HTMLLinkElement)
        expect(parsed.querySelector('link')?.getAttribute('href')).toBe(
          extra.getAttribute('href'),
        )
      if (extra instanceof HTMLStyleElement)
        expect(
          Array.from(parsed.querySelectorAll('style')).some(
            (style) =>
              style.getAttribute('media') === 'print' &&
              style.textContent === extra!.textContent,
          ),
        ).toBe(true)
      expect((await capture.toImageData()).data).toEqual(native.data)
      expect(source.state()).toBe(before)
    } finally {
      capture?.dispose()
      renderer.dispose()
      source.dispose()
    }
  },
)

test.each([
  { name: 'DOMException', reason: new DOMException('stop pose', 'AbortError') },
  { name: 'false', reason: false },
  { name: 'null', reason: null },
])(
  'cancelling a prepared animation capture preserves $name and its source',
  async ({ reason }) => {
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    const source = await fixture.createCSSAnimationFixture('normal', false)
    const controller = new AbortController()
    let enter!: () => void, finish!: () => void
    const entered = new Promise<void>((resolve) => {
      enter = resolve
    })
    const late = new Promise<void>((resolve) => {
      finish = resolve
    })
    const before = source.state()
    const renderer = createRenderer({
      width: 40,
      height: 20,
      pixelRatio: 1,
      skipFonts: true,
      signal: controller.signal,
      onClone: async () => {
        enter()
        await late
      },
    })
    const pending = renderer.capture(source.root)
    const result = pending.catch((error) => error)
    try {
      await entered
      controller.abort(reason)
      expect(await result).toBe(reason)
      finish()
      await late
      expect(source.state()).toBe(before)
    } finally {
      finish()
      renderer.dispose()
      source.dispose()
    }
  },
)
