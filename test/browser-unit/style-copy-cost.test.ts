import { expect, test } from 'vitest'
import { toCanvas, toSvg } from '../../src'
import { serializeStyle } from '../../src/style-serialization'

test('a copied style without a mask border keeps its native text', () => {
  const source = document.createElement('div')
  source.style.cssText = 'width:20px;height:10px;background:green'
  document.body.append(source)
  try {
    const computed = getComputedStyle(source)
    const copy = document.createElement('div').style
    for (let i = 0; i < computed.length; i += 1) {
      const name = computed.item(i)
      copy.setProperty(name, computed.getPropertyValue(name))
    }
    const native = copy.cssText
    expect(native).toContain('width: 20px')
    expect(serializeStyle(copy, native)).toBe(native)
  } finally {
    source.remove()
  }
})

test('copying an element does not resolve style accessors once per property', async () => {
  const source = document.createElement('div')
  source.dataset.copyCost = ''
  source.style.cssText = 'width:20px;height:10px;background:green'
  document.body.append(source)
  const propertyCount = getComputedStyle(source).length
  const prototype = CSSStyleDeclaration.prototype
  const nativeGetComputedStyle = window.getComputedStyle
  const nativeGetPriority = prototype.getPropertyPriority
  const computedStyles = new WeakSet<CSSStyleDeclaration>()
  let computedPriorityReads = 0
  const accessors = ['getPropertyValue', 'setProperty'] as const
  const descriptors = accessors.map((name) =>
    Object.getOwnPropertyDescriptor(prototype, name)!,
  )
  const reads = { getPropertyValue: 0, setProperty: 0 }
  let url: string
  try {
    window.getComputedStyle = (element, pseudo) => {
      const style = nativeGetComputedStyle(element, pseudo)
      if (element === source && !pseudo) computedStyles.add(style)
      return style
    }
    prototype.getPropertyPriority = function (name) {
      if (computedStyles.has(this)) computedPriorityReads += 1
      return nativeGetPriority.call(this, name)
    }
    accessors.forEach((name, index) =>
      Object.defineProperty(prototype, name, {
        configurable: true,
        get() {
          reads[name] += 1
          return descriptors[index].value
        },
      }),
    )
    url = await toSvg(source, { skipFonts: true })
  } finally {
    window.getComputedStyle = nativeGetComputedStyle
    prototype.getPropertyPriority = nativeGetPriority
    accessors.forEach((name, index) =>
      Object.defineProperty(prototype, name, descriptors[index]),
    )
    source.remove()
  }
  const output = await fetch(url).then((response) => response.text())
  const copy = new DOMParser()
    .parseFromString(output, 'image/svg+xml')
    .querySelector('[data-copy-cost]')
  expect(copy?.getAttribute('style')).toContain('width: 20px')
  expect(computedPriorityReads).toBe(0)
  expect(reads.setProperty).toBeLessThan(propertyCount)
  expect(reads.getPropertyValue).toBeLessThan(propertyCount)
})

test('sibling SVG paths reuse matching styles and keep their own paint and geometry', async () => {
  const style = document.createElement('style')
  style.textContent = `
    [data-path-paint] path { fill: var(--path-paint); }
    [data-path-paint] path:nth-child(3) { fill: blue; }
  `
  const ns = 'http://www.w3.org/2000/svg'
  const source = document.createElementNS(ns, 'svg')
  source.setAttribute('data-path-paint', '')
  source.setAttribute('width', '100')
  source.setAttribute('height', '20')
  source.style.setProperty('--path-paint', 'rgb(12, 123, 34)')
  const paths = Array.from({ length: 5 }, (_, index) => {
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', `M${index * 20 + 2} 2h16v16h-16z`)
    path.setAttribute('data-index', String(index))
    source.append(path)
    return path
  })
  document.body.append(style, source)
  const prototype = CSSStyleDeclaration.prototype
  const setProperty = prototype.setProperty
  let greenWrites = 0
  let retainedStyle: CSSStyleDeclaration | undefined
  try {
    prototype.setProperty = function (name, value, priority) {
      if (name === 'fill' && value === 'rgb(12, 123, 34)') greenWrites += 1
      return setProperty.call(this, name, value, priority)
    }
    const canvas = await toCanvas(source, {
      skipFonts: true,
      pixelRatio: 1,
      onCloneNode(original, copy) {
        if (original === paths[0]) copy.style.fill = 'red'
        if (original === paths[1]) retainedStyle = copy.style
        if (original instanceof SVGPathElement) {
          expect(copy.getAttribute('d')).toBe(original.getAttribute('d'))
          expect(copy.getAttribute('data-index')).toBe(
            original.getAttribute('data-index'),
          )
        }
      },
    })
    const context = canvas.getContext('2d')!
    const colors = paths.map((_, index) =>
      Array.from(context.getImageData(index * 20 + 10, 10, 1, 1).data),
    )
    expect(colors).toEqual([
      [255, 0, 0, 255],
      [12, 123, 34, 255],
      [0, 0, 255, 255],
      [12, 123, 34, 255],
      [12, 123, 34, 255],
    ])
    expect(getComputedStyle(paths[0]).fill).toBe('rgb(12, 123, 34)')
    expect(retainedStyle?.fill).toBe('rgb(12, 123, 34)')
    expect(greenWrites).toBe(2)
  } finally {
    prototype.setProperty = setProperty
    source.remove()
    style.remove()
  }
})

test('sibling SVG paths retain custom properties with different names', async () => {
  const style = document.createElement('style')
  style.textContent = `
    [data-path-variables] path:nth-child(2) { --second: green; }
    [data-path-variables] path:nth-child(3) { --third: green; }
  `
  const ns = 'http://www.w3.org/2000/svg'
  const source = document.createElementNS(ns, 'svg')
  source.setAttribute('data-path-variables', '')
  for (let index = 0; index < 4; index += 1) {
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', `M${index * 20 + 2} 2h16v16h-16z`)
    source.append(path)
  }
  document.body.append(style, source)
  try {
    const customProperties: string[][] = []
    await toSvg(source, {
      skipFonts: true,
      onCloneNode(original, copy) {
        if (original instanceof SVGPathElement) {
          customProperties.push([
            copy.style.getPropertyValue('--second').trim(),
            copy.style.getPropertyValue('--third').trim(),
          ])
        }
      },
    })
    expect(customProperties).toEqual([
      ['', ''],
      ['green', ''],
      ['', 'green'],
      ['', ''],
    ])
  } finally {
    source.remove()
    style.remove()
  }
})

test.each([
  ['ordinary paths', '', 'green', true],
  [
    'local stylesheet',
    '<style>path[style] { fill: red !important }</style>',
    'green',
    false,
  ],
  [
    'local paint server',
    '<defs><linearGradient id="shared-path-test-paint"><stop stop-color="red"/></linearGradient></defs>',
    'url(#shared-path-test-paint)',
    false,
  ],
] as const)('serializes %s with the appropriate style scope', async (
  _name,
  definitions,
  fill,
  shared,
) => {
  const source = document.createElement('div')
  source.style.cssText = 'width:40px;height:20px'
  source.innerHTML = `
    <svg width="40" height="20">
      ${definitions}
      <path fill="${fill}" d="M2 2h16v16h-16z"/>
      <path fill="${fill}" d="M22 2h16v16h-16z"/>
    </svg>
  `
  document.body.append(source)
  try {
    const options = { skipFonts: true, pixelRatio: 1 }
    const url = await toSvg(source, options)
    const xml = decodeURIComponent(url.slice(url.indexOf(',') + 1))
    const output = new DOMParser().parseFromString(xml, 'image/svg+xml')
    const paths = Array.from(output.querySelectorAll('path'))
    expect(paths.map((path) => path.getAttribute('d'))).toEqual([
      'M2 2h16v16h-16z',
      'M22 2h16v16h-16z',
    ])
    expect(paths.map((path) => path.hasAttribute('style'))).toEqual([
      !shared,
      !shared,
    ])
    const marker = 'data-html-to-image-style'
    if (shared) {
      const name = paths[0].getAttribute(marker)
      expect(name).toBeTruthy()
      expect(paths[1].getAttribute(marker)).toBe(name)
      expect(output.querySelector('style')?.textContent).toContain(
        `[${marker}="${name}"]`,
      )
    } else {
      expect(output.querySelector(`[${marker}]`)).toBeNull()
    }
    const canvas = await toCanvas(source, options)
    const context = canvas.getContext('2d')!
    const expected = shared ? [0, 128, 0, 255] : [255, 0, 0, 255]
    expect(Array.from(context.getImageData(8, 8, 1, 1).data)).toEqual(expected)
    expect(Array.from(context.getImageData(28, 8, 1, 1).data)).toEqual(expected)
  } finally {
    source.remove()
  }
})
