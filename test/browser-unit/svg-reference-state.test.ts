/// <reference lib="es2021.weakref" />
import { afterEach, expect, test, vi } from 'vitest'
import { commands } from 'vitest/browser'
import { createRenderer } from '../../src'

const retained = vi.hoisted(() => ({
  callbacks: [] as ((value: string) => Promise<string | undefined>)[],
  failure: undefined as unknown,
}))

// Retain a real private URL callback after its call has returned, as an engine
// cache can. The test never retains the user's document or elements directly.
vi.mock('../../src/svg-style-imports', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../src/svg-style-imports')>()
  return {
    ...original,
    async rewriteSVGStyleURLsAsync(
      text: string,
      resolve: (value: string) => Promise<string | undefined>,
    ) {
      retained.callbacks.push(resolve)
      const result = await original.rewriteSVGStyleURLsAsync(text, resolve)
      if (retained.failure) throw retained.failure
      return result
    },
  }
})

function begin(
  captured: boolean,
  options: Parameters<typeof createRenderer>[0] = {},
  external = false,
) {
  const source = document.implementation.createHTMLDocument()
  source.body.style.cssText = 'margin:0;width:20px;height:20px;background:blue'
  source.body.innerHTML =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><defs><pattern id="paint" patternUnits="userSpaceOnUse" width="20" height="20"><rect width="20" height="20" fill="blue"/></pattern></defs><rect width="20" height="20" style="fill:url(#paint)"/>' +
    (external
      ? '<use href="https://fixture.test/late.svg#paint" width="20" height="20"/>'
      : '') +
    '</svg>'

  const renderer = captured
    ? createRenderer({
        width: 20,
        height: 20,
        pixelRatio: 1,
        skipFonts: true,
        ...options,
      })
    : undefined
  return {
    reference: new WeakRef(source),
    renderer,
    capture: renderer?.capture(source.body),
  }
}

async function collected(
  native: WeakRef<Document>,
  captured: WeakRef<Document>,
) {
  await commands.collectGarbage()
  await commands.collectGarbage()
  await commands.collectGarbage()
  const result = {
    native: native.deref() === undefined,
    captured: captured.deref() === undefined,
  }
  expect(result.native, JSON.stringify(result)).toBe(true)
  expect(result.captured, JSON.stringify(result)).toBe(true)
}

afterEach(() => {
  retained.callbacks.length = 0
  retained.failure = undefined
})

test('a retained retired SVG callback releases source state after success', async () => {
  const native = begin(false),
    held = begin(true)
  try {
    const capture = await held.capture!
    const callbacks = retained.callbacks.splice(0)
    expect(callbacks.length).toBeGreaterThan(0)
    await collected(native.reference, held.reference)
    await Promise.all(
      callbacks.map((callback) =>
        expect(callback('#paint')).rejects.toHaveProperty('name', 'AbortError'),
      ),
    )
    const image = await capture.toImageData()
    expect(
      Array.from(image.data).every(
        (value, index) => value === [0, 0, 255, 255][index % 4],
      ),
    ).toBe(true)
  } finally {
    held.renderer?.dispose()
  }
})

test('a retained failed SVG callback releases state and preserves the original reason', async () => {
  const reason = new Error('URL rewrite failed')
  retained.failure = reason
  const native = begin(false),
    held = begin(true)
  try {
    await expect(held.capture).rejects.toBe(reason)
    const callbacks = retained.callbacks.splice(0)
    expect(callbacks.length).toBeGreaterThan(0)
    await collected(native.reference, held.reference)
    await Promise.all(
      callbacks.map((callback) =>
        expect(callback('#paint')).rejects.toBe(reason),
      ),
    )
  } finally {
    held.renderer?.dispose()
  }
})

test.each([
  {
    name: 'DOMException',
    reason: new DOMException('cancel SVG', 'AbortError'),
  },
  { name: 'false', reason: false },
  { name: 'null', reason: null },
])(
  'cancellation ($name) closes SVG state before a late resource can write it back',
  async ({ reason }) => {
    const controller = new AbortController()
    let enter!: () => void, resolveResource!: (blob: Blob) => void
    const entered = new Promise<void>((resolve) => {
      enter = resolve
    })
    const late = new Promise<Blob>((resolve) => {
      resolveResource = resolve
    })
    let requests = 0
    const native = begin(false),
      held = begin(
        true,
        {
          signal: controller.signal,
          resources: {
            resolve: () => {
              requests += 1
              enter()
              return late
            },
          },
        },
        true,
      )
    const failure = held.capture!.catch((error) => error)
    try {
      await Promise.race([
        entered,
        failure.then(() => {
          throw new Error('Capture finished before the deferred SVG request')
        }),
      ])
      controller.abort(reason)
      expect(await failure).toBe(reason)
      const callbacks = retained.callbacks.splice(0)
      expect(callbacks.length).toBeGreaterThan(0)
      const count = requests
      resolveResource(
        new Blob(
          [
            '<svg xmlns="http://www.w3.org/2000/svg"><pattern id="paint" width="20" height="20"><rect width="20" height="20" fill="blue"/></pattern></svg>',
          ],
          { type: 'image/svg+xml' },
        ),
      )
      await late
      await Promise.all(
        callbacks.map((callback) =>
          expect(callback('#paint')).rejects.toBe(reason),
        ),
      )
      expect(requests).toBe(count)
      await collected(native.reference, held.reference)
    } finally {
      held.renderer?.dispose()
    }
  },
)

test('cancellation at the resources stage leaves the renderer ready for the next capture', async () => {
  const source = document.implementation.createHTMLDocument()
  source.body.style.cssText = 'width:20px;height:20px;margin:0;background:white'
  const url = 'https://fixture.test/early-resource.svg'
  source.body.innerHTML = `<svg width="20" height="20"><use href="${url}#paint" width="20" height="20"/></svg>`
  const before = source.body.outerHTML
  const frames = Array.from(document.querySelectorAll('iframe'))
  const controller = new AbortController()
  const requests: string[] = []
  const stages: string[] = []
  const renderer = createRenderer({
    width: 20,
    height: 20,
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve(request) {
        requests.push(request.url)
        return new Blob(
          [
            '<svg xmlns="http://www.w3.org/2000/svg"><rect id="paint" width="20" height="20" fill="blue"/></svg>',
          ],
          { type: 'image/svg+xml' },
        )
      },
    },
  })
  let next
  try {
    await expect(
      renderer.capture(source.body, {
        signal: controller.signal,
        onEvent(event) {
          if (event.type !== 'stage') return
          stages.push(event.stage)
          if (event.stage === 'resources') controller.abort(false)
        },
      }),
    ).rejects.toBe(false)
    expect(stages).toEqual(['clone', 'transform', 'resources'])
    expect(requests).toEqual([])
    expect(Array.from(document.querySelectorAll('iframe'))).toEqual(frames)

    next = await renderer.capture(source.body)
    const image = await next.toImageData()
    expect([image.width, image.height]).toEqual([20, 20])
    expect(
      image.data.every((value, index) => value === [0, 0, 255, 255][index % 4]),
    ).toBe(true)
    expect(requests).toEqual([url])
    expect(source.body.outerHTML).toBe(before)
    expect(Array.from(document.querySelectorAll('iframe'))).toEqual(frames)
  } finally {
    next?.dispose()
    renderer.dispose()
  }
})
