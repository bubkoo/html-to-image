import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as api from '../../src'
import type { Options } from '../../src'

const moduleURL = '/test/browser/fixtures/css-animation-snapshots.mjs'

test('animation snapshot private writes never reach the public clone observer', async () => {
  const fixture = await import(/* @vite-ignore */ moduleURL)
  let observer: MutationObserver | undefined
  let observations = 0
  let privateWriteObserved = false
  let privateSVG = false
  let captureCanvases = 0
  let captureImages = 0
  const observedAPI = {
    createRenderer(options: Options) {
      const renderer = api.createRenderer({
        ...options,
        onClone: async (context) => {
          await options.onClone?.(context)
          observer = new MutationObserver((records) => {
            observations += 1
            if (
              !privateWriteObserved &&
              records.some(
                (record) =>
                  record.oldValue?.includes('hti_animation_') ||
                  (record.target as Element)
                    .getAttribute('style')
                    ?.includes('hti_animation_'),
              )
            ) {
              privateWriteObserved = true
              context.root.style.opacity = '0'
            }
          })
          observer.observe(context.root, {
            subtree: true,
            attributes: true,
            attributeFilter: ['style'],
            attributeOldValue: true,
          })
        },
      })
      return {
        async capture(node: HTMLElement) {
          const OriginalImage = window.Image
          window.Image = new Proxy(OriginalImage, {
            construct(target, args, newTarget) {
              captureImages += 1
              return Reflect.construct(target, args, newTarget)
            },
          })
          const create = Document.prototype.createElement
          Document.prototype.createElement = function (
            this: Document,
            name: string,
            ...args: unknown[]
          ) {
            if (name === 'canvas') captureCanvases += 1
            if (name === 'img') captureImages += 1
            return Reflect.apply(create, this, [name, ...args])
          } as typeof create
          let capture: Awaited<ReturnType<typeof renderer.capture>>
          try {
            capture = await renderer.capture(node)
          } finally {
            Document.prototype.createElement = create
            window.Image = OriginalImage
          }
          return {
            async toSvg() {
              const url = await capture.toSvg()
              privateSVG = decodeURIComponent(url).includes('hti_animation_')
              return url
            },
            toImageData: () => capture.toImageData(),
            dispose: () => capture.dispose(),
          }
        },
        dispose: () => renderer.dispose(),
      }
    },
  }
  try {
    const result = await fixture.checkCSSAnimationSnapshot(
      observedAPI,
      'normal',
      async (id: string) => {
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
      },
    )
    console.warn(
      'ANIMATION_OBSERVER',
      JSON.stringify({
        observations,
        privateWriteObserved,
        privateSVG,
        captureCanvases,
        captureImages,
        differentChannels: result.differentChannels,
      }),
    )
    expect(result).toEqual({
      mode: 'normal',
      differentChannels: 0,
      sourceUnchanged: true,
      hrefsUnchanged: true,
      sourceStylesRetained: true,
    })
    expect(privateSVG).toBe(true)
    // Existing resource embedding can rewrite the same background attribute.
    // Only newly introduced private mutations must remain unobservable.
    expect(privateWriteObserved).toBe(false)
    expect(captureCanvases).toBe(0)
    expect(captureImages).toBe(0)
  } finally {
    observer?.disconnect()
  }
})

async function nativeImage(id: string) {
  const png = await commands.screenshotScrollSource('#' + id)
  const image = new Image()
  image.src = 'data:image/png;base64,' + png
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  canvas.getContext('2d')!.drawImage(image, 0, 0)
  return canvas
    .getContext('2d')!
    .getImageData(0, 0, canvas.width, canvas.height)
}

test('form named properties do not redirect the private animation target path', async () => {
  const fixture = await import(/* @vite-ignore */ moduleURL)
  const source = await fixture.createCSSAnimationFixture('normal', false)
  const renderer = api.createRenderer({
    width: 40,
    height: 20,
    pixelRatio: 1,
    skipFonts: true,
    onClone: ({ root }) => {
      const box = root.querySelector('#' + source.id + '-box')!
      const form = document.createElement('form')
      form.style.display = 'contents'
      ;['parentElement', 'children'].forEach((name) => {
        const input = document.createElement('input')
        input.type = 'hidden'
        input.name = name
        form.append(input)
      })
      box.replaceWith(form)
      form.append(box)
    },
  })
  let capture
  try {
    const before = source.state(),
      native = await nativeImage(source.id)
    capture = await renderer.capture(source.root)
    const svg = decodeURIComponent(await capture.toSvg())
    expect(svg.includes('hti_animation_')).toBe(true)
    expect((await capture.toImageData()).data).toEqual(native.data)
    expect(source.state()).toBe(before)
  } finally {
    capture?.dispose()
    renderer.dispose()
    source.dispose()
  }
})

test.each(['rel-token', 'uppercase-type'] as const)(
  '%s callback styles retain their stopped pose through whole-plan fallback',
  async (kind) => {
    const fixture = await import(/* @vite-ignore */ moduleURL)
    const source = await fixture.createCSSAnimationFixture('normal', false)
    const oracle = await fixture.createCSSAnimationFixture('normal', false)
    const oracleBox = oracle.root.querySelector(
      '#' + oracle.id + '-box',
    ) as HTMLElement
    oracleBox.style.setProperty('animation-name', 'none', 'important')
    oracleBox.style.setProperty('transform', 'none', 'important')
    let authored = ''
    const renderer = api.createRenderer({
      width: 40,
      height: 20,
      pixelRatio: 1,
      skipFonts: true,
      onClone: ({ root }) => {
        const css =
          (kind === 'uppercase-type' ? 'DIV' : '') +
          '#' +
          source.id +
          '-box{animation:none!important;transform:none!important}'
        if (kind === 'rel-token') {
          const link = document.createElement('link')
          link.rel = 'stylesheet extra'
          link.href = 'data:text/css;charset=utf-8,' + encodeURIComponent(css)
          authored = link.getAttribute('href')!
          root.append(link)
        } else {
          const style = document.createElement('style')
          style.textContent = css
          authored = css
          root.append(style)
        }
      },
    })
    let capture
    try {
      const native = await nativeImage(oracle.id),
        before = source.state()
      capture = await renderer.capture(source.root)
      const url = await capture.toSvg(),
        svg = decodeURIComponent(url.slice(url.indexOf(',') + 1))
      const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
      expect(svg.includes('hti_animation_')).toBe(false)
      if (kind === 'rel-token')
        expect(parsed.querySelector('link')?.getAttribute('href')).toBe(
          authored,
        )
      else
        expect(
          Array.from(parsed.querySelectorAll('style')).some(
            (style) => style.textContent === authored,
          ),
        ).toBe(true)
      expect((await capture.toImageData()).data).toEqual(native.data)
      expect(source.state()).toBe(before)
    } finally {
      capture?.dispose()
      renderer.dispose()
      source.dispose()
      oracle.dispose()
    }
  },
)
