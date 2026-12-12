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
