import { expect, test } from 'vitest'
import { createRenderer } from '../../src'
import { getRootLayerContext } from '../../src/root-layer-context'
import { serializeMaskStyle } from '../../src/style-serialization'

test.each([
  ['plain', '', true],
  ['named layer', ' layer(importedScope)', false],
  ['anonymous layer', ' layer', false],
  ['supports condition', ' supports(display: grid)', false],
] as const)(
  'a loaded %s import preserves its layer eligibility',
  async (_, suffix, supported) => {
    const frame = document.createElement('iframe')
    const loaded = new Promise<void>((resolve) => {
      frame.onload = () => resolve()
    })
    frame.srcdoc =
      '<!doctype html><head></head><body><div id="root"><style>@layer local{#root{margin:16px!important}}</style></div></body>'
    document.body.append(frame)
    const url = URL.createObjectURL(
      new Blob(
        [
          '@layer imported{#root{margin:24px!important;--resource:url(data:,unused)}}',
        ],
        { type: 'text/css' },
      ),
    )
    try {
      await loaded
      frame.onload = null
      const doc = frame.contentDocument!
      const style = doc.createElement('style')
      const imported = new Promise<void>((resolve, reject) => {
        style.onload = () => resolve()
        style.onerror = () =>
          reject(new Error('Native stylesheet import failed'))
      })
      style.textContent = `@import url("${url}")${suffix};`
      doc.head.append(style)
      await imported
      style.onload = null
      style.onerror = null
      const rule = style.sheet!.cssRules[0] as CSSImportRule
      expect(rule.type).toBe(CSSRule.IMPORT_RULE)
      expect(rule.styleSheet!.cssRules.length).toBe(1)
      const root = doc.getElementById('root')!
      expect(frame.contentWindow!.getComputedStyle(root).marginLeft).toBe(
        '24px',
      )
      const before = doc.documentElement.outerHTML
      const primer = getRootLayerContext(root)
      if (supported) {
        expect(primer).toBe('@layer imported{}@layer local{}')
        expect(primer).not.toMatch(/margin|resource|url\(/)
      } else expect(primer).toBeUndefined()
      expect(doc.documentElement.outerHTML).toBe(before)
    } finally {
      frame.onload = null
      frame.remove()
      URL.revokeObjectURL(url)
    }
  },
)

test.each([
  '"semi;colon: value"',
  '{decl:[a;b];inner:{key:value}}',
  '/* retained ; [ ] { } */ token\\;escaped',
])(
  'mask serialization keeps opaque custom tokens and logical border order: %s',
  (tokens) => {
    const source = document.createElement('div')
    source.style.cssText =
      'width:20px;height:20px;direction:rtl;border-left:3px solid red!important;border-inline-start:5px solid blue'
    source.style.setProperty('--opaque', tokens)
    source.style.setProperty('mask-image', 'linear-gradient(black,transparent)')
    source.style.setProperty(
      '-webkit-mask-box-image-source',
      'linear-gradient(black,black)',
    )
    const before = source.getAttribute('style')
    const properties = Array.from(source.style, (name) => ({
      name,
      value: source.style.getPropertyValue(name),
      priority: source.style.getPropertyPriority(name),
    }))
    const copy = document.createElement('div')
    document.body.append(source, copy)
    try {
      copy.style.cssText = serializeMaskStyle(source.style)
      expect(source.style.getPropertyValue('--opaque')).not.toBe('')
      properties.forEach(({ name, value, priority }) => {
        expect(copy.style.getPropertyValue(name), name).toBe(value)
        expect(copy.style.getPropertyPriority(name), name).toBe(priority)
      })
      const original = getComputedStyle(source)
      const restored = getComputedStyle(copy)
      expect([restored.borderLeftWidth, restored.borderRightWidth]).toEqual([
        original.borderLeftWidth,
        original.borderRightWidth,
      ])
      expect(source.getAttribute('style')).toBe(before)
    } finally {
      source.remove()
      copy.remove()
    }
  },
)

test('removing a retained stylesheet keeps explicit callback margin and alpha', async () => {
  const source = document.createElement('div')
  source.id = 'removed-margin-style'
  source.style.cssText = 'width:20px;height:20px;background:green'
  source.innerHTML =
    '<style>#removed-margin-style{margin:24px!important}</style>'
  document.body.append(source)
  const before = source.outerHTML
  const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
  try {
    const snapshot = await renderer.capture(source, {
      onClone({ root }) {
        root.querySelector('style')!.remove()
        root.style.margin = '16px'
      },
    })
    try {
      const svg = decodeURIComponent(await snapshot.toSvg())
      expect(svg).not.toContain('--hti-')
      const image = await snapshot.toImageData()
      expect([image.width, image.height]).toEqual([20, 20])
      let differingChannels = 0
      for (let y = 0; y < 20; y += 1)
        for (let x = 0; x < 20; x += 1) {
          const expected = x >= 16 && y >= 16 ? [0, 128, 0, 255] : [0, 0, 0, 0]
          for (let channel = 0; channel < 4; channel += 1)
            if (image.data[4 * (20 * y + x) + channel] !== expected[channel])
              differingChannels += 1
        }
      expect(differingChannels).toBe(0)
      expect(source.outerHTML).toBe(before)
    } finally {
      snapshot.dispose()
    }
  } finally {
    renderer.dispose()
    source.remove()
  }
})
