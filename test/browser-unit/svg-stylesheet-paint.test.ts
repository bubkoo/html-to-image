import { expect, test } from 'vitest'
import { server } from 'vitest/browser'
import { createRenderer } from '../../src'
import {
  detectStylesheetPaint,
  freezeStylesheetPaint,
  stylesheetPaintRules,
} from '../../src/svg-stylesheet-paint'
import { createSVGStyleEnvironment } from '../../src/svg-style-scope'

const ns = 'http://www.w3.org/2000/svg'
const target = 'https://paint.example/target.svg#paint'
const file = 'https://paint.example/source.svg?version=1'
const computed = `url("${target}")`
function check(css: string, inline = '', fileURL = file) {
  const node = document.createElementNS(ns, 'rect')
  node.setAttribute('fill', computed + ' purple')
  node.setAttribute('style', inline)
  const before = node.outerHTML
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(css)
  const result = freezeStylesheetPaint(
    computed,
    node,
    node,
    'fill',
    fileURL,
    stylesheetPaintRules(sheet),
  )
  expect(node.outerHTML).toBe(before)
  return result
}
test('a matching important URI proves a stylesheet winner even when the authored URI is equal', () => {
  expect(check(`rect{fill:${computed}!important}`)).toBe('none')
  expect(
    check(`rect{fill:${computed}!important}`, `fill:${computed} purple`),
  ).toBe('none')
})
test('inactive important rules cannot prove a winner', () => {
  expect(check(`rect.inactive{fill:${computed}!important}`)).toBe(computed)
  expect(
    check(`rect.inactive{fill:red!important}rect{fill:${computed}!important}`),
  ).toBe('none')
})
test('inline important declarations and conflicting important candidates keep native computed output', () => {
  expect(
    check(`rect{fill:${computed}!important}`, `fill:${computed}!important`),
  ).toBe(computed)
  expect(
    check(`rect{fill:red!important}rect{fill:${computed}!important}`),
  ).toBe(computed)
})
test('a fill capability never changes stroke output', () => {
  const node = document.createElementNS(ns, 'rect')
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(`rect{stroke:${computed}!important}`)
  expect(
    freezeStylesheetPaint(
      computed,
      node,
      node,
      'stroke',
      file,
      stylesheetPaintRules(sheet),
    ),
  ).toBe(computed)
})
test.each([
  `@media all{rect{fill:${computed}!important}}`,
  `@layer paint{rect{fill:${computed}!important}}`,
  `rect:hover{fill:${computed}!important}`,
  `rect{all:unset;fill:${computed}!important}`,
  `rect{fill:var(--paint)!important}`,
  `rect{fill:inherit!important}`,
  `rect{transition:fill 1s;fill:${computed}!important}`,
  `rect{animation:none;fill:${computed}!important}`,
])('unknown source grammar preserves computed paint: %s', (css) => {
  expect(check(css)).toBe(computed)
})
test('real response identity includes the query and is independent of xml:base', () => {
  const same = file + '#paint'
  const node = document.createElementNS(ns, 'rect')
  node.setAttributeNS(
    'http://www.w3.org/XML/1998/namespace',
    'xml:base',
    'https://other.example/assets/',
  )
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(`rect{fill:url("${same}")!important}`)
  expect(
    freezeStylesheetPaint(
      `url("${same}")`,
      node,
      node,
      'fill',
      file,
      stylesheetPaintRules(sheet),
    ),
  ).toBe(`url("${same}")`)
})
test('cancellation releases both probe Blob URLs and all attached nodes', async () => {
  const environment = createSVGStyleEnvironment(document)
  const create = URL.createObjectURL,
    revoke = URL.revokeObjectURL
  const created: string[] = [],
    revoked: string[] = []
  try {
    const doc = await environment.getDocument(true)
    const before = doc.documentElement.outerHTML
    URL.createObjectURL = (blob) => {
      const url = create.call(URL, blob)
      created.push(url)
      return url
    }
    URL.revokeObjectURL = (url) => {
      revoked.push(url)
      revoke.call(URL, url)
    }
    const reason = Error('stop private paint measurement')
    await expect(
      detectStylesheetPaint(doc, () => {
        throw reason
      }),
    ).rejects.toBe(reason)
    expect(created).toHaveLength(2)
    expect(revoked).toEqual(created.reverse())
    expect(doc.documentElement.outerHTML).toBe(before)
  } finally {
    URL.createObjectURL = create
    URL.revokeObjectURL = revoke
    environment.dispose()
  }
})

function observeStylesheetPaint(onProbe: (root: SVGSVGElement) => void) {
  const observers: MutationObserver[] = []
  const loaded = (event: Event) => {
    const frame = event.target
    if (!(frame instanceof HTMLIFrameElement)) return
    const owner = frame.contentDocument
    if (!owner?.querySelector('meta[data-svg-style-policy]')) return
    const observer = new MutationObserver((records) => {
      records.forEach(({ addedNodes }) => {
        addedNodes.forEach((node) => {
          const probe = node as SVGSVGElement
          if (
            probe.localName === 'svg' &&
            probe.querySelectorAll('use[pointer-events="visiblePainted"]')
              .length === 6
          )
            onProbe(probe)
        })
      })
    })
    observer.observe(owner.documentElement, { childList: true })
    observers.push(observer)
  }
  document.addEventListener('load', loaded, true)
  return () => {
    document.removeEventListener('load', loaded, true)
    observers.forEach((observer) => observer.disconnect())
  }
}

const paintFixture = '/test/browser/fixtures/svg-relative-paint/assets/'
const crossDocument = paintFixture + 'cross-document-override.svg#'

function externalUses(...hrefs: string[]) {
  const root = document.createElement('div')
  root.style.cssText = `display:flex;width:${hrefs.length * 20}px;height:20px`
  root.innerHTML = hrefs
    .map((href) => `<svg width="20" height="20"><use href="${href}"/></svg>`)
    .join('')
  document.body.append(root)
  return root
}

test.runIf(server.browser === 'chromium')(
  'ordinary painted external SVG uses skip stylesheet paint measurement',
  async () => {
    const root = externalUses(
      '/test/browser/fixtures/svg-styles/plain.svg#icon',
    )
    const source = root.outerHTML
    let probes = 0
    const stop = observeStylesheetPaint(() => {
      probes++
    })
    const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
    try {
      await expect
        .poll(() => root.querySelector('use')!.getBBox().width)
        .toBe(20)
      const image = await renderer.toImageData(root)
      expect(Array.from(image.data.slice(0, 4))).toEqual([0, 128, 0, 255])
      expect(probes).toBe(0)
      expect(root.outerHTML).toBe(source)
    } finally {
      renderer.dispose()
      stop()
      root.remove()
    }
  },
)

test.runIf(server.browser === 'chromium').each(['complete', 'abort'])(
  'a shared stylesheet paint probe releases its frame and Blob URLs on %s',
  async (mode) => {
    const root = externalUses(
      crossDocument + 'cross-document-attribute-override',
      crossDocument + 'cross-document-inline-override',
    )
    const source = root.outerHTML
    const existing = Array.from(document.querySelectorAll('iframe'))
    const controller = new AbortController()
    const reason = new DOMException(
      'stop the optional paint probe',
      'AbortError',
    )
    const urls: string[][] = []
    const revoked: string[] = []
    const revoke = URL.revokeObjectURL
    URL.revokeObjectURL = (url) => {
      revoked.push(url)
      revoke.call(URL, url)
    }
    const stop = observeStylesheetPaint((probe) => {
      urls.push([
        ...new Set(
          Array.from(
            probe.querySelectorAll('use'),
            (use) => use.getAttribute('href')!.split('#')[0],
          ),
        ),
      ])
      if (mode === 'abort') controller.abort(reason)
    })
    const renderer = createRenderer({
      skipFonts: true,
      signal: controller.signal,
    })
    try {
      await expect
        .poll(() =>
          Array.from(
            root.querySelectorAll('use'),
            (use) => use.getBBox().width,
          ),
        )
        .toEqual([20, 20])
      const capture = renderer.toSvg(root)
      if (mode === 'abort') await expect(capture).rejects.toBe(reason)
      else await expect(capture).resolves.toContain('svg')
      expect(urls).toHaveLength(1)
      expect(urls[0]).toHaveLength(2)
      urls[0].forEach((url) => expect(revoked).toContain(url))
      expect(Array.from(document.querySelectorAll('iframe'))).toEqual(existing)
      expect(root.outerHTML).toBe(source)
    } finally {
      renderer.dispose()
      stop()
      URL.revokeObjectURL = revoke
      root.remove()
    }
  },
)
