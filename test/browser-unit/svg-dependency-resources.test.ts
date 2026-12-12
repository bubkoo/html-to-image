import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import { createRenderer } from '../../src'
import { ResourceResolverError } from '../../src/resource-loader'
import type { CaptureDiagnostic } from '../../src/types'

async function sourceScene(mode: string) {
  const base = new URL(
    '/test/browser/svg-response-url/' +
      crypto.randomUUID() +
      '/dependency/' +
      mode +
      '/',
    location.href,
  ).href
  const wrapper = document.createElement('div')
  wrapper.id = 'svg-dependency-' + crypto.randomUUID()
  wrapper.style.cssText =
    'width:20px;height:20px;overflow:hidden;margin:0;padding:0;border:0'
  const frame = document.createElement('iframe')
  frame.style.cssText =
    'display:block;width:60px;height:80px;margin:0;padding:0;border:0'
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  frame.src = base + 'page.html'
  wrapper.append(frame)
  document.body.append(wrapper)
  await loaded
  frame.onload = null
  const source = frame.contentDocument!,
    view = frame.contentWindow!
  const root = source.createElement('div')
  root.style.cssText = 'width:20px;height:20px;background:white'
  const a = base + 'assets/sprite.svg',
    b = base + 'assets/assets/sprite.svg'
  root.innerHTML =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><use href="' +
    a +
    '#icon" width="20" height="20"/></svg>'
  source.body.append(root)
  const before = root.outerHTML
  return {
    a,
    b,
    root,
    before,
    view,
    wrapper,
    unchanged: () => root.outerHTML === before,
    dispose: () => {
      frame.onload = null
      wrapper.remove()
    },
  }
}

function styleFrames() {
  return Array.from(document.querySelectorAll('iframe[aria-hidden="true"]'))
}

function rgbaEquals(image: ImageData, color: readonly number[]) {
  return (
    image.width === 20 &&
    image.height === 20 &&
    image.data.every((value, index) => value === color[index % 4])
  )
}

test('a resolved constant SVG dependency preserves the independent native palette', async () => {
  const scene = await sourceScene('resolved')
  const requests: string[] = []
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve: ({ url }) => {
        requests.push(url)
        return undefined
      },
    },
  })
  try {
    const use = scene.root.querySelector('use')!
    let ready = false
    for (let i = 0; i < 60; i += 1) {
      try {
        if (use.getBBox().width === 20) {
          ready = true
          break
        }
      } catch {
        // An external use can lack geometry while its HTTP resource loads.
      }
      // Resource geometry only; the palette below is independent of readiness.
      // eslint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve) =>
        scene.view.requestAnimationFrame(() => resolve()),
      )
    }
    expect(ready).toBe(true)
    const nativePNG = await commands.screenshotScrollSource(
      '#' + scene.wrapper.id,
    )
    const image = new Image()
    image.src = 'data:image/png;base64,' + nativePNG
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    const native = context.getImageData(0, 0, canvas.width, canvas.height)
    expect(
      rgbaEquals(native, [255, 0, 0, 255]) ||
        rgbaEquals(native, [0, 0, 255, 255]),
    ).toBe(true)
    const capture = await renderer.capture(scene.root)
    try {
      const actual = await capture.toImageData()
      expect(actual.width).toBe(native.width)
      expect(actual.height).toBe(native.height)
      expect(actual.data).toEqual(native.data)
      expect(requests).toContain(scene.a)
      expect(requests).toContain(scene.b)
      expect(scene.unchanged()).toBe(true)
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    scene.dispose()
  }
})

test.each(['http-error', 'parse-error'])(
  'a constant SVG dependency %s keeps its explicit legacy safety fallback',
  async (mode) => {
    const scene = await sourceScene(mode)
    const requests: string[] = [],
      warnings: CaptureDiagnostic[] = []
    const renderer = createRenderer({
      pixelRatio: 1,
      skipFonts: true,
      onEvent: (event) => {
        if (event.type === 'warning') warnings.push(event.diagnostic)
      },
      resources: {
        resolve: ({ url }) => {
          requests.push(url)
          return undefined
        },
      },
    })
    const frames = styleFrames()
    try {
      const capture = await renderer.capture(scene.root)
      try {
        // A dependency failure keeps the original conservative red output.
        // This assertion intentionally makes no native-fidelity claim.
        expect(rgbaEquals(await capture.toImageData(), [255, 0, 0, 255])).toBe(
          true,
        )
        expect(requests).toContain(scene.a)
        expect(requests).toContain(scene.b)
        expect(
          warnings.some(
            (warning) =>
              warning.code === 'resource-error' &&
              warning.resource === scene.b &&
              warning.message.includes(
                mode === 'http-error'
                  ? 'Resource request failed (404)'
                  : 'Invalid SVG resource',
              ),
          ),
        ).toBe(true)
        expect(scene.unchanged()).toBe(true)
        expect(styleFrames()).toEqual(frames)
      } finally {
        capture.dispose()
      }
    } finally {
      renderer.dispose()
      scene.dispose()
    }
  },
)

test('a constant SVG dependency resolver error preserves the user cause', async () => {
  const scene = await sourceScene('resolved')
  const cause = Object.freeze({ failure: 'user dependency resolver' })
  const requests: string[] = []
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve: ({ url }) => {
        requests.push(url)
        if (url === scene.b) throw cause
        return undefined
      },
    },
  })
  const frames = styleFrames()
  try {
    const outcome = await renderer.capture(scene.root).then(
      () => ({ status: 'fulfilled' as const }),
      (error: unknown) => ({ status: 'rejected' as const, error }),
    )
    expect(outcome.status).toBe('rejected')
    if (outcome.status === 'rejected') {
      expect(outcome.error).toBeInstanceOf(ResourceResolverError)
      expect((outcome.error as ResourceResolverError).cause).toBe(cause)
    }
    expect(requests.filter((url) => url === scene.b)).toHaveLength(1)
    expect(scene.unchanged()).toBe(true)
    expect(styleFrames()).toEqual(frames)
  } finally {
    renderer.dispose()
    scene.dispose()
  }
})

test.each([false, null])(
  'cancelling a pending constant SVG dependency preserves %s and ignores its late value',
  async (reason) => {
    const scene = await sourceScene('pending')
    const controller = new AbortController()
    let entered!: () => void, release!: (value: Blob) => void
    const waiting = new Promise<void>((resolve) => {
      entered = resolve
    })
    const late = new Promise<Blob>((resolve) => {
      release = resolve
    })
    const requests: string[] = []
    const renderer = createRenderer({
      signal: controller.signal,
      pixelRatio: 1,
      skipFonts: true,
      resources: {
        resolve: ({ url }) => {
          requests.push(url)
          if (url !== scene.b) return undefined
          entered()
          return late
        },
      },
    })
    const frames = styleFrames()
    const outcome = renderer.capture(scene.root).then(
      () => ({ status: 'fulfilled' as const }),
      (error: unknown) => ({ status: 'rejected' as const, error }),
    )
    try {
      expect(
        await Promise.race([
          waiting.then(() => 'waiting'),
          outcome.then(() => 'finished'),
        ]),
      ).toBe('waiting')
      controller.abort(reason)
      const settled = await outcome
      expect(settled.status).toBe('rejected')
      if (settled.status === 'rejected') expect(settled.error).toBe(reason)
      expect(styleFrames()).toEqual(frames)
      expect(scene.unchanged()).toBe(true)
      const atAbort = [...requests]
      release(
        new Blob(
          [
            '<svg xmlns="http://www.w3.org/2000/svg"><pattern id="paint"><image href="https://late.invalid/must-not-load.png"/></pattern></svg>',
          ],
          { type: 'image/svg+xml' },
        ),
      )
      await late
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      )
      expect(requests).toEqual(atAbort)
      expect(requests.filter((url) => url === scene.b)).toHaveLength(1)
      expect(scene.unchanged()).toBe(true)
      expect(styleFrames()).toEqual(frames)
    } finally {
      controller.abort(reason)
      release?.(new Blob([], { type: 'image/svg+xml' }))
      await outcome
      renderer.dispose()
      scene.dispose()
    }
  },
)
