import { expect, test } from 'vitest'
import {
  detectStylesheetPaint,
  freezeStylesheetPaint,
  stylesheetPaintRules,
} from '../../src/svg-stylesheet-paint'
import { createSVGStyleEnvironment } from '../../src/svg-style-scope'
import { detectSVGRelativePaintBase } from '../../src/svg-relative-paint'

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

test('a non-rendering document cannot establish a relative SVG paint base', async () => {
  const source = document.implementation.createHTMLDocument()
  const before = source.documentElement.outerHTML
  expect(await detectSVGRelativePaintBase(source, () => {})).toBeUndefined()
  expect(source.documentElement.outerHTML).toBe(before)
})

test('cancelling a relative paint measurement keeps the original reason and releases its native controls', async () => {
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
    const reason = Error('cancel relative native paint controls')
    await expect(
      detectSVGRelativePaintBase(doc, () => {
        throw reason
      }),
    ).rejects.toBe(reason)
    expect(created).toHaveLength(1)
    expect(revoked).toEqual(created)
    expect(doc.documentElement.outerHTML).toBe(before)
  } finally {
    URL.createObjectURL = create
    URL.revokeObjectURL = revoke
    environment.dispose()
  }
})
