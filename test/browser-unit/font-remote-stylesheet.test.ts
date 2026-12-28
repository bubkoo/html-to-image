import { expect, test, vi } from 'vitest'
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

test.each([
  'entry.css',
  'redirect.css',
  'conditional.css',
  'le.css',
  'be.css',
  'legacy.css',
  'declared.css',
  'declared-import.css',
])(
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

test('keeps the resolver in control of remote stylesheet text', async () => {
  await withRemoteFont(async (source, base) => {
    const bytes = new Uint8Array([0xff, 0xfe, 0x7b, 0, 0x7d, 0])
    const blob = new Blob([bytes], { type: 'text/css' })
    const reads = vi.spyOn(blob, 'arrayBuffer')
    const text = vi.spyOn(blob, 'text').mockResolvedValue('\ufffd\ufffd{}')
    const css = await api.getFontEmbedCSS(source, {
      resources: {
        resolve: ({ url }) =>
          url === new URL('entry.css', base).href ? blob : undefined,
      },
    })
    expect(text).toHaveBeenCalledOnce()
    expect(reads).not.toHaveBeenCalled()
    expect(css).not.toContain('@font-face')
  })
})

test.each([
  ['imports', '\ufeff@import "./import.css";'],
  ['mixed', '\ufeffbody{} @font-face{font-family:Unused;src:url("./font.ttf")}'],
  ['missing source', '\ufeff@font-face{font-family:Missing}'],
  ['empty', '\ufeff/**/'],
  ['read error', '\ufeff@font-face{}'],
  ['truncated', '\ufeff@font-face{}'],
  ['other type', '\ufeff@import "./import.css";'],
  ['no BOM', 'Hello'],
])('keeps the original remote CSS when recovery is unsafe (%s)', async (mode, text) => {
  await withRemoteFont(async (source, base) => {
    const data = new DataView(new ArrayBuffer(text.length * 2))
    for (let i = 0; i < text.length; i++)
      data.setUint16(i * 2, text.charCodeAt(i), true)
    const type = mode === 'other type' ? 'text/plain' : 'text/css'
    const bytes = mode === 'truncated' ? data.buffer.slice(0, -1) : data.buffer
    const blob = new Blob([bytes], { type })
    const reads = vi.spyOn(blob, 'arrayBuffer')
    if (mode === 'read error') reads.mockRejectedValue(new Error('Read failed'))
    const family = source.style.fontFamily
    // Model a UTF-8 read with a usable rule after a malformed prefix.
    vi.spyOn(blob, 'text').mockResolvedValue(
      '\ufffd\ufffd{}@font-face{font-family:' +
        family +
        ';src:url("./final/local.ttf")}',
    )
    const response = new Response(blob)
    vi.spyOn(response, 'blob').mockResolvedValue(blob)
    const fetch = window.fetch.bind(window)
    const mock = vi.spyOn(window, 'fetch').mockImplementation((url, init) =>
      String(url) === new URL('entry.css', base).href
        ? Promise.resolve(response)
        : fetch(url, init),
    )
    try {
      const requested: string[] = []
      const css = await api.getFontEmbedCSS(source, {
        resources: {
          resolve: ({ url }) => {
            requested.push(url)
            return undefined
          },
        },
      })
      expect(reads).toHaveBeenCalledTimes(mode === 'other type' ? 0 : 1)
      expect(requested).toEqual(
        ['entry.css', 'final/local.ttf'].map((p) => new URL(p, base).href),
      )
      expect(css).toContain('data:font/ttf;base64,')
    } finally {
      mock.mockRestore()
    }
  })
})

const legacyCSS = 'text/css; charset=windows-1252'
test.each([
  ['valid UTF-8 bytes', legacyCSS, 'CafÃ©'],
  ['declared', 'text/css', 'CafÃ©', '@charset "WINDOWS-1252";'],
  [
    'BOM before declaration',
    'text/css',
    'Café',
    '\ufeff@charset "windows-1252";',
  ],
  [
    'HTTP precedence',
    'text/css; charset=utf-8',
    'Café',
    '@charset "windows-1252";',
  ],
  ['leading space', 'text/css', 'Café', ' @charset "windows-1252";'],
  ['extra space', 'text/css', 'Café', '@charset  "windows-1252";'],
  ['uppercase rule', 'text/css', 'Café', '@CHARSET "windows-1252";'],
  [
    'custom declared stylesheet',
    'text/css',
    'Café',
    '@charset "windows-1252";',
  ],
  [
    'declared with different source',
    'text/css',
    'Café',
    '@charset "windows-1252";',
  ],
  ['missing header', '', 'Café'],
  ['quoted label', 'text/css; charset="windows-1252"', 'CafÃ©'],
  ['UTF-8 BOM', legacyCSS, 'Café'],
  ['repeated header', legacyCSS + ', text/css; charset=utf-8', 'Café'],
  ['quoted parameter', 'text/css; title="x; charset=windows-1252;"', 'Café'],
  ['mixed rules', legacyCSS, 'Café'],
  ['different source', legacyCSS, 'Café'],
  ['custom stylesheet', legacyCSS, 'Café'],
])(
  'only reinterprets explicit legacy font names (%s)',
  async (mode, type, family, declaration = '') => {
    await withRemoteFont(async (source, base) => {
      source.style.fontFamily = '"' + family + '"'
      let text = '@font-face{font-family:"Café";src:url("./final/font.ttf")}'
      if (mode === 'UTF-8 BOM') text = '\ufeff' + text
      if (mode === 'mixed rules') text += 'body{}'
      if (
        mode === 'different source' ||
        mode === 'declared with different source'
      )
        text += '@font-face{font-family:Other;src:url("./café.ttf")}'
      const blob = new Blob([declaration, text], { type })
      const entry = new URL('entry.css', base).href
      const fetch = window.fetch.bind(window)
      const mock = vi
        .spyOn(window, 'fetch')
        .mockImplementation((url, init) =>
          String(url) === entry
            ? Promise.resolve(new Response(blob))
            : fetch(url, init),
        )
      try {
        const requested: string[] = []
        const css = await api.getFontEmbedCSS(source, {
          resources: {
            resolve: ({ url }) => {
              requested.push(url)
              return url === entry &&
                (mode === 'custom stylesheet' ||
                  mode === 'custom declared stylesheet')
                ? blob
                : undefined
            },
          },
        })
        expect(requested).toEqual([entry, new URL('final/font.ttf', base).href])
        expect(css).toContain(family)
        expect(css).toContain('data:font/ttf;base64,')
      } finally {
        mock.mockRestore()
      }
    })
  },
)
