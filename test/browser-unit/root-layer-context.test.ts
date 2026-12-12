import { expect, test } from 'vitest'
import { getRootLayerContext } from '../../src/root-layer-context'

async function withSource(
  head: string,
  local: string,
  run: (root: HTMLElement, doc: Document) => void,
) {
  const frame = document.createElement('iframe')
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  frame.srcdoc =
    '<!doctype html><head><style>' +
    head +
    '</style></head><body><div id="root"><style>' +
    local +
    '</style></div></body>'
  document.body.append(frame)
  try {
    await loaded
    frame.onload = null
    const doc = frame.contentDocument!
    const before = doc.documentElement.outerHTML
    run(doc.getElementById('root')!, doc)
    expect(doc.documentElement.outerHTML).toBe(before)
  } finally {
    frame.onload = null
    frame.remove()
  }
}

test('capture-local anonymous layers need no external primer', async () => {
  await withSource(
    '@media screen{.unrelated{color:red}}',
    '@layer{#root{margin:24px!important}}',
    (root) => expect(getRootLayerContext(root)).toBe(''),
  )
})

test('a head layer statement precedes capture-local named blocks', async () => {
  await withSource(
    '@layer late,early;',
    '@layer early{#root{margin:24px!important}}@layer late{#root.b{margin:16px!important}}',
    (root, doc) => {
      const initial = doc.styleSheets[0].cssRules[0].cssText
      const primer = getRootLayerContext(root)!
      expect(primer.startsWith(initial)).toBe(true)
      expect(primer).toContain('@layer early{}')
      expect(primer).toContain('@layer late{}')
      expect(primer).not.toContain('margin')
      expect(primer).not.toContain('#root')
    },
  )
})

test('nested and dotted layer order contains no resource declarations', async () => {
  await withSource(
    '@layer parent.late,parent.early;@layer parent{@layer late{.unused{--image:url(data:,x);color:red}}}',
    '@layer parent.early{#root{margin:24px!important}}',
    (root, doc) => {
      const primer = getRootLayerContext(root)!
      expect(primer.startsWith(doc.styleSheets[0].cssRules[0].cssText)).toBe(
        true,
      )
      expect(primer).toContain('@layer parent{')
      expect(primer).toContain('@layer late{}')
      expect(primer).not.toMatch(/url\(|color|unused|margin/)
    },
  )
})

test('escaped layer identifiers retain their CSSOM serialization', async () => {
  await withSource('@layer \\31 a,last;', '', (root, doc) => {
    expect(getRootLayerContext(root)).toBe(
      doc.styleSheets[0].cssRules[0].cssText,
    )
  })
})

test.each([
  ['@layer{.unused{color:red}}', ''],
  ['@layer external;', '@layer{#root{margin:24px!important}}'],
  ['@media screen{@layer conditional{.unused{color:red}}}', ''],
])('uncertain external layer context is unknown: %s', async (head, local) => {
  await withSource(head, local, (root) =>
    expect(getRootLayerContext(root)).toBeUndefined(),
  )
})

test('adopted sheets follow ordinary document sheets', async () => {
  await withSource('@layer first;', '@layer second;', (root, doc) => {
    const view = doc.defaultView as Window & typeof globalThis
    const adopted = new view.CSSStyleSheet()
    adopted.replaceSync('@layer third;')
    doc.adoptedStyleSheets = [adopted]
    const before = doc.adoptedStyleSheets
    const primer = getRootLayerContext(root)!
    expect(primer.indexOf('first')).toBeLessThan(primer.indexOf('second'))
    expect(primer.indexOf('second')).toBeLessThan(primer.indexOf('third'))
    expect(doc.adoptedStyleSheets).toEqual(before)
  })
})

test('unreadable stylesheet rules return unknown', async () => {
  await withSource('', '', (root, doc) => {
    const opaque = {
      disabled: false,
      get cssRules() {
        throw new DOMException('Opaque stylesheet', 'SecurityError')
      },
    }
    Object.defineProperty(doc, 'styleSheets', {
      configurable: true,
      value: [opaque],
    })
    expect(getRootLayerContext(root)).toBeUndefined()
  })
})
