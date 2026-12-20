import { expect, test } from 'vitest'
import * as api from '../../src'

const fixtureURL = '/test/browser/fixtures/font-remote-stylesheet.mjs'

async function withRemoteFont(
  run: (source: HTMLDivElement, base: URL) => Promise<void>,
) {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  await fixture.withRemoteFont(run)
}

test.each(['entry.css', 'redirect.css', 'conditional.css'])(
  'remote font CSS keeps import conditions, order and response URLs: %s',
  async (entry) => {
    const fixture = await import(/* @vite-ignore */ fixtureURL)
    expect(await fixture.checkRemoteFontStylesheet(api, entry)).toEqual({
      fonts: entry === 'conditional.css' ? 2 : 1,
      warnings: 0,
      fontEmbedded: true,
      sourceUnchanged: true,
    })
  },
)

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

test('nested remote font CSS reports and propagates a resolver error', async () => {
  await withRemoteFont(async (source, base) => {
    const sentinel = new Error('Caller stylesheet resolver failure')
    const warnings: api.CaptureDiagnostic[] = []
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
        if (event.type === 'warning') warnings.push(event.diagnostic)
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
      expect(warnings).toEqual([
        {
          code: 'resource-error',
          resource: new URL('import.css', base).href,
          kind: 'stylesheet',
          reason: 'resolver',
          fallback: 'reject',
          message: sentinel.message,
        },
      ])
      expect(source.outerHTML).toBe(before)
    } finally {
      renderer.dispose()
    }
  })
})
