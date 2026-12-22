import { expect, test } from 'vitest'
import * as api from '../../src'

const fixtureURL = '/test/browser/fixtures/font-remote-stylesheet.mjs'

async function withRemoteFont(
  run: (source: HTMLDivElement, base: URL) => Promise<void>,
  entry?: string,
) {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  await fixture.withRemoteFont(run, entry)
}

test('preferredFontFormat embeds each used font face across repeated calls', async () => {
  const root = document.createElement('div')
  const style = document.createElement('style')
  const families = ['ReportFontA', 'ReportFontB', 'ReportFontC']
  style.textContent = families
    .map(
      (family) => `@font-face {
        font-family: ${family};
        src: url('/test/browser/fixtures/font-metrics.ttf?face=${family}') format('truetype'),
          url('/test/browser/fixtures/font-metrics.ttf?fallback=${family}') format('woff');
      }`,
    )
    .join('\n')
  families.forEach((family) => {
    const text = document.createElement('span')
    text.style.fontFamily = family
    text.textContent = 'Report'
    root.append(text)
  })
  document.head.append(style)
  document.body.append(root)
  try {
    const fonts: (string | null)[] = []
    const options: api.Options = {
      preferredFontFormat: 'truetype',
      resources: {
        resolve({ kind, url }) {
          if (kind === 'font') fonts.push(new URL(url).searchParams.get('face'))
          return undefined
        },
      },
    }
    const first = await api.getFontEmbedCSS(root, options)
    const second = await api.getFontEmbedCSS(root, options)
    expect(fonts).toEqual([...families, ...families])
    expect(first.match(/data:font\/ttf;base64,/g)).toHaveLength(3)
    expect(second).toEqual(first)
  } finally {
    style.remove()
    root.remove()
  }
})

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

test.each([
  ['conditional.css', [], [], 'conditional.css'],
  ['import.css', ['conditional.css'], ['final/local.ttf'], 'conditional.css'],
  ['landing/entry.css', ['redirect.css'], [], 'redirect.css'],
] as const)(
  'stylesheetFilter skips font discovery in %s',
  async (excluded, expectedStylesheets, expectedFonts, entry) => {
    await withRemoteFont(async (source, base) => {
      const href = new URL(excluded, base).href
      const visited: (string | null)[] = []
      const fonts: string[] = []
      const stylesheets: string[] = []
      const warnings: unknown[] = []
      const before = source.outerHTML
      const options: api.Options = {
        stylesheetFilter: (sheet) => {
          visited.push(sheet.href)
          return sheet.href !== href
        },
        resources: {
          resolve: ({ url, kind }) => {
            if (kind === 'font') fonts.push(url)
            if (kind === 'stylesheet') stylesheets.push(url)
            return undefined
          },
        },
        onEvent: (event) => {
          if (event.type === 'warning') warnings.push(event.diagnostic)
        },
      }
      const css =
        expectedFonts.length === 0
          ? await api.getFontEmbedCSS(source, options)
          : decodeURIComponent(await api.toSvg(source, options))
      expect(visited).toContain(href)
      expect(stylesheets).toEqual(
        expectedStylesheets.map((path) => new URL(path, base).href),
      )
      expect(fonts).toEqual(
        expectedFonts.map((path) => new URL(path, base).href),
      )
      expect(css.includes('data:font/ttf;base64,')).toBe(
        expectedFonts.length > 0,
      )
      expect(warnings).toEqual([])
      expect(source.outerHTML).toBe(before)
    }, entry)
  },
)

test('stylesheetFilter preserves caller errors from a remote import', async () => {
  await withRemoteFont(async (source, base) => {
    const sentinel = new Error('Caller stylesheet filter failure')
    const warnings: unknown[] = []
    await expect(
      api.toSvg(source, {
        stylesheetFilter: ({ href }) => {
          if (href === new URL('import.css', base).href) throw sentinel
          return true
        },
        onEvent: (event) => {
          if (event.type === 'warning') warnings.push(event.diagnostic)
        },
      }),
    ).rejects.toBe(sentinel)
    expect(warnings).toEqual([])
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
