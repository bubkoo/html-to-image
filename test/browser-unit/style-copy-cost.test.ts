import { expect, test } from 'vitest'
import { toCanvas, toSvg } from '../../src'
import { serializeStyle } from '../../src/style-serialization'

test('computed names are shared without sharing variables or pseudo paint', async () => {
  const sheet = document.createElement('style')
  sheet.textContent = `
    [data-copy-names] > div::before {
      content: ""; display: block; width: 20px; height: 10px;
      background: var(--left, var(--right));
    }
    [data-copy-names] > div:nth-child(odd)::before { --odd: 1; }
    [data-copy-names] > div:nth-child(even)::before { --even: 2; }
  `
  const root = document.createElement('div')
  root.dataset.copyNames = ''
  root.style.width = '20px'
  const variables = ['--left', '--right', '--left']
  const colors = ['red', 'green', 'blue']
  variables.forEach((name, index) => {
    const child = document.createElement('div')
    child.style.setProperty(name, colors[index])
    root.append(child)
  })
  document.body.append(sheet, root)
  const native = window.getComputedStyle
  const count = native(root).length
  let indexed = 0
  let priorities = 0
  const copied: string[] = []
  const pseudos: string[] = []
  try {
    window.getComputedStyle = (element, pseudo) => {
      const style = native(element, pseudo)
      if (element.parentNode !== root) return style
      return new Proxy(style, {
        get(target, key) {
          if (typeof key === 'string' && /^\d+$/.test(key)) indexed += 1
          if (pseudo && key === 'getPropertyPriority') priorities += 1
          const value = Reflect.get(target, key, target)
          return typeof value === 'function' ? value.bind(target) : value
        },
      })
    }
    const canvas = await toCanvas(root, {
      skipFonts: true,
      pixelRatio: 1,
      onCloneNode(node, clone) {
        if (node.parentNode === root) {
          copied.push(clone.style.getPropertyValue(variables[copied.length]))
          pseudos.push(clone.querySelector('style')?.textContent ?? '')
        }
      },
    })
    expect(copied).toEqual(colors)
    expect(pseudos[0]).toMatch(/--odd:\s*1;/)
    expect(pseudos[1]).toMatch(/--even:\s*2;/)
    expect(pseudos[2]).toMatch(/--odd:\s*1;/)
    const ctx = canvas.getContext('2d')!
    expect(
      [5, 15, 25].map((y) => Array.from(ctx.getImageData(10, y, 1, 1).data)),
    ).toEqual([
      [255, 0, 0, 255],
      [0, 128, 0, 255],
      [0, 0, 255, 255],
    ])
    expect(indexed).toBeLessThan(count * 2)
    expect(priorities).toBeLessThan(count)
  } finally {
    window.getComputedStyle = native
    sheet.remove()
    root.remove()
  }
})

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

test.each(['single', 'first', 'last'])(
  'external CSS can remove %s path geometry without changing sibling attributes',
  async (mode) => {
    const style = document.createElement('style')
    style.textContent = '[data-chart] .empty { d: none }'
    const source = document.createElement('div')
    source.setAttribute('data-chart', '')
    source.style.cssText = 'width:40px;height:20px;background:white'
    const left = 'M2 2 H18 V18 H2Z'
    const right = 'M22 2 H38 V18 H22Z'
    source.innerHTML =
      '<svg width="40" height="20">' +
      `<path class="${mode === 'last' ? 'line' : 'empty'}" d="${left}"/>` +
      (mode === 'single'
        ? ''
        : `<path class="${mode === 'first' ? 'line' : 'empty'}" d="${right}"/>`) +
      '</svg>'
    document.head.append(style)
    document.body.append(source)
    try {
      const options = { skipFonts: true, pixelRatio: 1 }
      const supports = CSS.supports('d', 'none')
      const canvas = await toCanvas(source, options)
      const sample = (x: number) =>
        Array.from(canvas.getContext('2d')!.getImageData(x, 10, 1, 1).data)
      const white = [255, 255, 255, 255]
      const black = [0, 0, 0, 255]
      expect(sample(10)).toEqual(supports && mode !== 'last' ? white : black)
      expect(sample(30)).toEqual(
        mode === 'single' || (supports && mode === 'last') ? white : black,
      )
      const svg = decodeURIComponent(await toSvg(source, options))
      expect(svg).toContain(`d="${left}"`)
      if (mode !== 'single') expect(svg).toContain(`d="${right}"`)
    } finally {
      source.remove()
      style.remove()
    }
  },
)

test('a use instance can supply geometry to an empty definition', async () => {
  const style = document.createElement('style')
  style.textContent = '.chart-segment { d: var(--segment, none) }'
  const source = document.createElement('div')
  source.style.cssText = 'width:20px;height:20px;background:white'
  const d = 'M2 2 H18 V18 H2Z'
  source.innerHTML =
    '<svg width="20" height="20"><defs><g id="chart-key">' +
    `<path class="chart-segment" d="${d}"/></g></defs>` +
    `<use href="#chart-key" style='--segment:path("${d}")'/></svg>`
  document.head.append(style)
  document.body.append(source)
  try {
    const canvas = await toCanvas(source, { skipFonts: true, pixelRatio: 1 })
    const pixel = canvas.getContext('2d')!.getImageData(10, 10, 1, 1)
    expect(Array.from(pixel.data)).toEqual([0, 0, 0, 255])
  } finally {
    source.remove()
    style.remove()
  }
})

test('a clone hook can replace the geometry of a hidden path', async () => {
  const style = document.createElement('style')
  style.textContent = '.chart-hidden { d: none }'
  const source = document.createElement('div')
  source.style.cssText = 'width:20px;height:20px;background:white'
  source.innerHTML =
    '<svg width="20" height="20"><path class="chart-hidden" d="M0 0H4V4Z"/></svg>'
  document.head.append(style)
  document.body.append(source)
  try {
    const canvas = await toCanvas(source, {
      skipFonts: true,
      pixelRatio: 1,
      onClone({ root }) {
        root.querySelector('path')!.setAttribute('d', 'M2 2 H18 V18 H2Z')
      },
    })
    const pixel = canvas.getContext('2d')!.getImageData(10, 10, 1, 1)
    expect(Array.from(pixel.data)).toEqual([0, 0, 0, 255])
  } finally {
    source.remove()
    style.remove()
  }
})

test('shared path CSS preserves foreign metadata also named style', async () => {
  const style = document.createElement('style')
  style.textContent = '.chart-overridden { d: none !important }'
  const source = document.createElement('div')
  source.style.cssText = 'width:40px;height:20px;background:white'
  source.innerHTML =
    '<svg width="40" height="20">' +
    '<path class="chart-overridden" d="M2 2H18V18H2Z"/>' +
    '<path class="chart-overridden" d="M22 2H38V18H22Z"/></svg>'
  source.querySelectorAll('path').forEach((path, index) => {
    path.setAttributeNS('urn:metadata', 'style', 'series-' + index)
    path.style.setProperty('d', 'path("M2 2H38V18H2Z")')
  })
  document.head.append(style)
  document.body.append(source)
  try {
    const options = { skipFonts: true, pixelRatio: 1 }
    const url = await toSvg(source, options)
    const xml = decodeURIComponent(url.slice(url.indexOf(',') + 1))
    const doc = new DOMParser().parseFromString(xml, 'image/svg+xml')
    const paths = Array.from(doc.querySelectorAll('path'))
    const metadata = paths.map((path) =>
      path.getAttributeNS('urn:metadata', 'style'),
    )
    expect(metadata).toEqual(['series-0', 'series-1'])
    expect(paths[0].getAttribute('data-html-to-image-style')).toBeTruthy()
    expect(paths[1].getAttribute('data-html-to-image-style')).toBe(
      paths[0].getAttribute('data-html-to-image-style'),
    )
    const context = (await toCanvas(source, options)).getContext('2d')!
    const color = CSS.supports('d', 'none') ? 255 : 0
    expect(context.getImageData(10, 10, 1, 1).data[0]).toBe(color)
    expect(context.getImageData(30, 10, 1, 1).data[0]).toBe(color)
  } finally {
    source.remove()
    style.remove()
  }
})

test('CSS d:none hides paths with titles, descriptions and whitespace without sharing their styles', async () => {
  const style = document.createElement('style')
  style.textContent = '.annotated path:not(:last-child) { d: none }'
  const source = document.createElement('div')
  source.style.cssText = 'width:80px;height:20px;background:white'
  const contents = [
    '<title>Line A</title>',
    '<desc>Line B</desc>',
    ' ',
    '<title>Line C</title>',
  ]
  source.innerHTML =
    '<svg class="annotated" width="80" height="20">' +
    contents
      .map((text, i) => `<path d="M${20 * i + 2} 2h16v16h-16z">${text}</path>`)
      .join('') +
    '</svg>'
  document.head.append(style)
  document.body.append(source)
  try {
    const options = { skipFonts: true, pixelRatio: 1 }
    const before = source.outerHTML
    const canvas = await toCanvas(source, options)
    const url = await toSvg(source, options)
    const xml = decodeURIComponent(url.slice(url.indexOf(',') + 1))
    const paths = new DOMParser()
      .parseFromString(xml, 'image/svg+xml')
      .querySelectorAll('path')
    expect(paths).toHaveLength(4)
    expect(source.outerHTML).toBe(before)
    const original = source.querySelectorAll('path')
    paths.forEach((path, i) => {
      expect(path.textContent).toBe(original[i].textContent)
      expect(path.getAttribute('d')).toBe(original[i].getAttribute('d'))
      expect(path.hasAttribute('data-html-to-image-style')).toBe(false)
      const pixel = canvas.getContext('2d')!.getImageData(20 * i + 10, 10, 1, 1)
      const hidden = CSS.supports('d', 'none') && i < 3
      expect(Array.from(pixel.data)).toEqual(
        hidden ? [255, 255, 255, 255] : [0, 0, 0, 255],
      )
    })
  } finally {
    source.remove()
    style.remove()
  }
})

test('CSS d:none survives generated pseudo rules without sharing path styles', async () => {
  const style = document.createElement('style')
  style.textContent = `
    .chart::before, .chart::after {
      content: ""; position: absolute; inset: 0 auto 0 0; width: 2px; background: blue
    }
    .chart .link { d: none }
  `
  const root = document.createElement('div')
  root.className = 'chart'
  root.style.cssText = 'position:relative;width:60px;height:20px;background:white'
  root.innerHTML =
    '<svg width="60" height="20">' +
    '<path class="link" d="M2 2h16v16h-16z"/>' +
    '<path d="M22 2h16v16h-16z"/><path d="M42 2h16v16h-16z"/>' +
    '</svg>'
  document.head.append(style)
  document.body.append(root)
  try {
    const before = root.outerHTML
    const options = { skipFonts: true, pixelRatio: 1 }
    const canvas = await toCanvas(root, options)
    const sample = (x: number) =>
      Array.from(canvas.getContext('2d')!.getImageData(x, 10, 1, 1).data)
    const url = await toSvg(root, options)
    const doc = new DOMParser().parseFromString(
      decodeURIComponent(url.slice(url.indexOf(',') + 1)),
      'image/svg+xml',
    )
    expect(root.outerHTML).toBe(before)
    expect(doc.querySelectorAll('style')).toHaveLength(2)
    expect(doc.querySelector('[data-html-to-image-style]')).toBeNull()
    expect(sample(0)).toEqual([0, 0, 255, 255])
    expect(sample(30)).toEqual([0, 0, 0, 255])
    expect(sample(50)).toEqual([0, 0, 0, 255])
    expect(sample(10)).toEqual(
      CSS.supports('d', 'none') ? [255, 255, 255, 255] : [0, 0, 0, 255],
    )
    // An author selector can still observe a change to the path's style.
    const observer = document.createElement('style')
    observer.textContent =
      '.chart path[style*=";d:none;"] + path { fill: red !important }'
    root.append(observer)
    const observed = await toCanvas(root, options)
    expect(
      Array.from(observed.getContext('2d')!.getImageData(30, 10, 1, 1).data),
    ).toEqual([0, 0, 0, 255])
  } finally {
    root.remove()
    style.remove()
  }
})

test('CSS d:none survives childless styles when all paths are empty', async () => {
  const style = document.createElement('style')
  style.textContent = '.chart .link { d:none }'
  const root = document.createElement('div')
  root.className = 'chart'
  root.style.cssText = 'width:60px;height:20px;background:white'
  root.innerHTML =
    '<style></style><svg width="60" height="20"><style></style>' +
    '<path class="link" d="M2 2h16v16h-16z"/>' +
    '<path class="link" d="M22 2h16v16h-16z"/>' +
    '<rect x="42" y="2" width="16" height="16"/></svg>'
  document.head.append(style)
  document.body.append(root)
  try {
    const before = root.outerHTML
    const options = { pixelRatio: 1, skipFonts: true }
    const sample = (canvas: HTMLCanvasElement, x: number) =>
      Array.from(canvas.getContext('2d')!.getImageData(x, 10, 1, 1).data)
    const canvas = await toCanvas(root, options)
    const black = [0, 0, 0, 255]
    const empty = CSS.supports('d', 'none') ? [255, 255, 255, 255] : black
    expect(sample(canvas, 10)).toEqual(empty)
    expect(sample(canvas, 30)).toEqual(empty)
    expect(sample(canvas, 50)).toEqual(black)
    const url = await toSvg(root, options)
    const doc = new DOMParser().parseFromString(
      decodeURIComponent(url.slice(url.indexOf(',') + 1)),
      'image/svg+xml',
    )
    expect(root.outerHTML).toBe(before)
    expect(doc.querySelectorAll('style:empty')).toHaveLength(2)
    expect(doc.querySelector('[data-html-to-image-style]')).toBeNull()
    root.querySelector('style')!.textContent =
      '.chart path[style*=";d:none;"] + rect { fill:red!important }'
    expect(sample(await toCanvas(root, options), 50)).toEqual(black)
  } finally {
    root.remove()
    style.remove()
  }
})

test('childless styles preserve overlapping paths with CSS geometry', async () => {
  const style = document.createElement('style')
  style.textContent =
    '.chart .shown { d:path("M2 2H18V18H2Z") } .chart .link { d:none }'
  const root = document.createElement('div')
  root.className = 'chart'
  root.style.cssText = 'width:20px;height:20px;background:white'
  root.innerHTML =
    '<style></style><svg width="20" height="20">' +
    '<path class="shown" d="M0 0"/><path class="link" d="M2 2H18V18H2Z"/></svg>'
  document.head.append(style)
  document.body.append(root)
  try {
    const canvas = await toCanvas(root, { pixelRatio: 1, skipFonts: true })
    expect(
      Array.from(canvas.getContext('2d')!.getImageData(10, 10, 1, 1).data),
    ).toEqual([0, 0, 0, 255])
  } finally {
    root.remove()
    style.remove()
  }
})
