import { expect, test } from 'vitest'
import * as api from '../../src'

async function withRemoteFont(
  run: (source: HTMLDivElement, base: URL) => Promise<void>,
) {
  const id = crypto.randomUUID()
  const prefix = `/test/browser/resource-policy/${id}/`
  const family = `RedirectMetrics_${id.replace(/-/g, '')}`
  const origin = new URL(location.href)
  origin.port = String(Number(origin.port) + 1)
  const base = new URL(prefix + 'font-stylesheet/', origin)
  const setup = await fetch(prefix + 'setup', { method: 'POST' })
  expect(setup.ok).toBe(true)
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = new URL('entry.css', base).href
  const loaded = new Promise<void>((resolve, reject) => {
    link.onload = () => resolve()
    link.onerror = () => reject(new Error('Native remote stylesheet failed'))
  })
  const source = document.createElement('div')
  source.style.cssText = `width:40px;height:20px;background:white;color:red;font:20px/20px ${family}`
  source.textContent = 'A'
  document.head.append(link)
  document.body.append(source)
  try {
    await loaded
    const fonts = await document.fonts.load(`20px ${family}`)
    expect(fonts.length).toBeGreaterThan(0)
    // A real no-CORS stylesheet is unreadable even though its server allows
    // the separate capture fetch. This enters the remote CSS path naturally.
    expect(() => link.sheet!.cssRules).toThrow()
    await run(source, base)
  } finally {
    link.onload = null
    link.onerror = null
    link.remove()
    source.remove()
    await fetch(prefix + 'cleanup', { method: 'POST' })
  }
}

test('remote nested font CSS resolves its font from the actual redirect response URL', async () => {
  await withRemoteFont(async (source, base) => {
    const before = source.outerHTML
    const requested: string[] = []
    const warnings: string[] = []
    const svg = await api.toSvg(source, {
      pixelRatio: 1,
      resources: {
        resolve: ({ url, kind }) => {
          if (kind === 'font') requested.push(url)
          return undefined
        },
      },
      onEvent: (event) => {
        if (event.type === 'warning') warnings.push(event.diagnostic.resource)
      },
    })
    expect(requested).toEqual([new URL('final/font.ttf', base).href])
    expect(warnings).toEqual([])
    expect(decodeURIComponent(svg)).toContain('data:font/ttf;base64,')
    expect(source.outerHTML).toBe(before)
  })
})

test.each([false, null])(
  'nested remote font CSS cancellation preserves reason %s',
  async (reason) => {
    await withRemoteFont(async (source, base) => {
      const controller = new AbortController()
      let entered!: () => void
      let release: (() => void) | undefined
      const waiting = new Promise<void>((resolve) => {
        entered = resolve
      })
      const fonts: string[] = []
      const warnings: string[] = []
      const before = source.outerHTML
      const renderer = api.createRenderer({
        signal: controller.signal,
        resources: {
          resolve: ({ url, kind }) => {
            if (kind === 'font') fonts.push(url)
            if (
              kind === 'stylesheet' &&
              url === new URL('import.css', base).href
            ) {
              entered()
              return new Promise<Blob>((resolve) => {
                release = () => resolve(new Blob([''], { type: 'text/css' }))
              })
            }
            return undefined
          },
        },
        onEvent: (event) => {
          if (event.type === 'warning') warnings.push(event.diagnostic.resource)
        },
      })
      const operation = renderer.capture(source).then(
        () => ({ rejected: false, reason: undefined as unknown }),
        (error: unknown) => ({ rejected: true, reason: error }),
      )
      try {
        expect(
          await Promise.race([
            waiting.then(() => true),
            operation.then(() => false),
          ]),
        ).toBe(true)
        controller.abort(reason)
        const result = await operation
        expect(result.rejected).toBe(true)
        expect(result.reason).toBe(reason)
        expect(fonts).toEqual([])
        expect(warnings).toEqual([])
        expect(source.outerHTML).toBe(before)
      } finally {
        release?.()
        renderer.dispose()
      }
    })
  },
)

test('nested remote font CSS propagates a resolver error without a fallback warning', async () => {
  await withRemoteFont(async (source, base) => {
    const sentinel = new Error('Caller stylesheet resolver failure')
    const warnings: string[] = []
    const fonts: string[] = []
    const before = source.outerHTML
    const renderer = api.createRenderer({
      resources: {
        resolve: ({ url, kind }) => {
          if (kind === 'font') fonts.push(url)
          if (kind === 'stylesheet' && url === new URL('import.css', base).href)
            throw sentinel
          return undefined
        },
      },
      onEvent: (event) => {
        if (event.type === 'warning') warnings.push(event.diagnostic.resource)
      },
    })
    try {
      const error = await renderer.capture(source).then(
        () => undefined,
        (value: unknown) => value,
      )
      expect(error).toBeInstanceOf(Error)
      expect((error as Error).name).toBe('ResourceResolverError')
      expect((error as Error & { cause: unknown }).cause).toBe(sentinel)
      expect(fonts).toEqual([])
      expect(warnings).toEqual([])
      expect(source.outerHTML).toBe(before)
    } finally {
      renderer.dispose()
    }
  })
})
