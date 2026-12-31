import { afterEach, expect, test } from 'vitest'
import { createRenderer, toImageData, toSvg } from '../../src'
import { embedSVGReferences } from '../../src/svg-references'
import { cloneNode } from '../../src/clone-node'
import { CaptureTask } from '../../src/task'

const attached: Element[] = []
const namespace = 'http://www.w3.org/2000/svg'

function attach<T extends Element>(node: T): T {
  document.body.append(node)
  attached.push(node)
  return node
}

function imagePixel(image: ImageData) {
  const offset = 4 * (10 * image.width + 10)
  return Array.from(image.data.slice(offset, offset + 4))
}

function scene(href: string) {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:20px;height:20px'
  const svg = document.createElementNS(namespace, 'svg')
  svg.setAttribute('width', '20')
  svg.setAttribute('height', '20')
  const use = document.createElementNS(namespace, 'use')
  use.setAttribute('href', href)
  use.setAttribute('width', '20')
  use.setAttribute('height', '20')
  svg.append(use)
  root.append(svg)
  return { root, use }
}

afterEach(() => {
  attached.splice(0).forEach((node) => node.remove())
})

test('modern href resolves an out-of-subtree symbol with a CSS-special ID', async () => {
  const sprite = attach(document.createElementNS(namespace, 'svg'))
  sprite.style.display = 'none'
  sprite.innerHTML =
    '<symbol id="icon:home" viewBox="0 0 20 20"><rect width="20" height="20" fill="red"/></symbol>'
  const { root, use } = scene('#icon:home')

  const svg = await fetch(await toSvg(root, { skipFonts: true })).then(
    (response) => response.text(),
  )
  expect(svg).toContain('id="icon:home"')
  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(imagePixel(image)).toEqual([255, 0, 0, 255])
  expect(use.getAttribute('href')).toBe('#icon:home')
})

test('legacy xlink:href uses an out-of-subtree symbol without changing the source', async () => {
  const sprite = attach(document.createElementNS(namespace, 'svg'))
  sprite.style.display = 'none'
  sprite.innerHTML =
    '<symbol id="legacy-icon" viewBox="0 0 20 20"><rect width="20" height="20" fill="blue"/></symbol>'
  const { root, use } = scene('#legacy-icon')
  use.removeAttribute('href')
  use.setAttributeNS(
    'http://www.w3.org/1999/xlink',
    'xlink:href',
    '#legacy-icon',
  )

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(imagePixel(image)).toEqual([0, 0, 255, 255])
  expect(use.getAttribute('xlink:href')).toBe('#legacy-icon')
})

test('two local uses inherit their own currentColor from the page', async () => {
  const sprite = attach(document.createElementNS(namespace, 'svg'))
  sprite.style.display = 'none'
  sprite.innerHTML =
    '<symbol id="color-context-icon" viewBox="0 0 20 20" fill="none">' +
    '<path stroke="currentColor" stroke-width="14" d="M2 10H18"/></symbol>'
  const root = attach(document.createElement('div'))
  root.style.cssText = 'display:flex;width:40px;height:20px'
  root.innerHTML =
    '<div style="color:red"><svg width="20" height="20">' +
    '<use href="#color-context-icon"/></svg></div>' +
    '<div style="color:yellow"><svg width="20" height="20">' +
    '<use xlink:href="#color-context-icon"/></svg></div>'

  const samples = (image: ImageData) =>
    [10, 30].map((x) => {
      const offset = 4 * (10 * image.width + x)
      return Array.from(image.data.slice(offset, offset + 4))
    })
  expect(
    samples(await toImageData(root, { skipFonts: true, pixelRatio: 1 })),
  ).toEqual([
    [255, 0, 0, 255],
    [255, 255, 0, 255],
  ])

  const firstUse = root.querySelector('use')
  expect(
    samples(
      await toImageData(root, {
        skipFonts: true,
        pixelRatio: 1,
        onCloneNode(original, copy) {
          if (original === firstUse) copy.style.color = 'blue'
        },
      }),
    ),
  ).toEqual([
    [0, 0, 255, 255],
    [255, 255, 0, 255],
  ])

  const stylesheet = attach(document.createElement('style'))
  stylesheet.textContent = '#color-context-icon path { stroke: black; }'
  expect(
    samples(await toImageData(root, { skipFonts: true, pixelRatio: 1 })),
  ).toEqual([
    [0, 0, 0, 255],
    [0, 0, 0, 255],
  ])
})

test('local uses inherit paint independently of their visible source shape', async () => {
  const svg = attach(document.createElementNS(namespace, 'svg'))
  svg.setAttribute('width', '120')
  svg.setAttribute('height', '40')
  svg.setAttribute('viewBox', '0 0 30 10')
  svg.innerHTML =
    '<circle id="paint-source-circle" cx="5" cy="5" r="4"/>' +
    '<use href="#paint-source-circle" x="10" fill="blue"/>' +
    '<use href="#paint-source-circle" x="20" fill="white" stroke="red"/>'

  const options = { skipFonts: true, pixelRatio: 1 }
  const sample = (image: ImageData, x: number) => {
    const offset = 4 * (20 * image.width + x)
    return Array.from(image.data.slice(offset, offset + 4))
  }
  const samples = (image: ImageData) =>
    [20, 60, 100, 116].map((x) => sample(image, x))
  expect(samples(await toImageData(svg, options))).toEqual([
    [0, 0, 0, 255],
    [0, 0, 255, 255],
    [255, 255, 255, 255],
    [255, 0, 0, 255],
  ])

  svg.style.fill = 'green'
  expect(samples(await toImageData(svg, options))).toEqual([
    [0, 128, 0, 255],
    [0, 0, 255, 255],
    [255, 255, 255, 255],
    [255, 0, 0, 255],
  ])

  const stylesheet = attach(document.createElement('style'))
  stylesheet.textContent = '#paint-source-circle { fill: purple; }'
  expect(samples(await toImageData(svg, options))).toEqual([
    [128, 0, 128, 255],
    [128, 0, 128, 255],
    [128, 0, 128, 255],
    [255, 0, 0, 255],
  ])
})

test('local uses inherit group paint without replacing explicit fills', async () => {
  const fixture = '/test/browser/fixtures/svg-group-paint.mjs'
  const { checkSVGGroupPaint } = await import(/* @vite-ignore */ fixture)
  expect(await checkSVGGroupPaint({ createRenderer })).toBe(true)
})

test.each([
  'hidden',
  'transparent',
  'visible leaf',
  'opaque group',
  'visible use',
  'fill opacity',
  'target first',
  'target last',
])('preserves an isolated currentColor stroke for %s', async (mode) => {
  const doc = attach(document.createElement('iframe')).contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:16px;height:16px;color:white;background:white'
  let paint = 'visibility="hidden"'
  const other = '<g id="other"><path stroke="currentColor" fill="none"/></g>'
  if (mode === 'visible use') paint = ''
  if (mode === 'fill opacity') paint = 'fill-opacity="0"'
  if (mode === 'transparent' || mode === 'opaque group')
    paint = 'stroke-opacity="0"'
  root.innerHTML =
    '<svg width="16" height="16" style="display:block">' +
    '<defs>' +
    (mode === 'target last' ? other : '') +
    '<g id="icon" ' +
    (mode === 'opaque group' ? 'stroke-opacity="1"' : '') +
    '><path d="M0 8H16" stroke-width="16" fill="none" stroke="currentColor" ' +
    (mode === 'visible leaf' ? 'visibility="visible"' : '') +
    '/></g>' +
    (mode === 'target first' ? other : '') +
    '</defs><use href="#icon" color="blue" ' +
    paint +
    '/></svg>'
  const image = await toImageData(root, { skipFonts: true, pixelRatio: 1 })
  expect([image.width, image.height]).toEqual([16, 16])
  const blue = [
    'visible use',
    'visible leaf',
    'opaque group',
    'fill opacity',
  ].includes(mode)
  expect(image.data.every((v, i) => v === (blue && i % 4 < 2 ? 0 : 255))).toBe(
    true,
  )
})

test.each(['visibility="hidden"', 'stroke-opacity="0"'])(
  'keeps overlapping currentColor strokes invisible with %s',
  async (paint) => {
    const doc = attach(document.createElement('iframe')).contentDocument!
    const root = doc.body.appendChild(doc.createElement('div'))
    root.style.cssText = 'width:16px;height:16px;background:white'
    // Removing only the upper stroke can expose a frozen nonzero width.
    root.innerHTML =
      '<svg width="16" height="16" style="display:block">' +
      '<defs><g id="icon"><path d="M0 8.5H16" fill="none" stroke="currentColor"/></g></defs>' +
      '<use href="#icon" stroke-width="0" color="red"/>' +
      '<use href="#icon" color="white" ' +
      paint +
      '/></svg>'
    const image = await toImageData(root, { skipFonts: true, pixelRatio: 1 })
    expect([image.width, image.height]).toEqual([16, 16])
    expect(image.data.every((v) => v === 255)).toBe(true)
  },
)

test('does not expose a frozen fill rule behind a transparent stroke', async () => {
  const doc = attach(document.createElement('iframe')).contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:16px;height:16px;background:white'
  // With evenodd, tracing the same square twice leaves the fill empty.
  root.innerHTML =
    '<svg width="16" height="16" style="display:block">' +
    '<defs><g id="icon"><path d="M0 0H16V16H0Z M0 0H16V16H0Z" ' +
    'fill="red" stroke="currentColor" stroke-width="16"/></g></defs>' +
    '<use href="#icon" color="white" fill-rule="evenodd" stroke-opacity="0"/></svg>'
  const image = await toImageData(root, { skipFonts: true, pixelRatio: 1 })
  expect([image.width, image.height]).toEqual([16, 16])
  expect(image.data.every((v) => v === 255)).toBe(true)
})

test.each(['multiple shapes', 'overlay', 'style option', 'inline group'])(
  'retains the copied stroke in a group with %s',
  async (mode) => {
    const doc = attach(document.createElement('iframe')).contentDocument!
    const root = doc.body.appendChild(doc.createElement('div'))
    root.style.cssText = 'width:16px;height:16px'
    const line = '<path d="M0 8H16" fill="none" stroke="currentColor"/>'
    root.innerHTML =
      '<svg width="16" height="16" style="display:block">' +
      '<defs><g id="icon" ' +
      (mode === 'inline group' ? 'style="stroke-opacity:1"' : '') +
      '>' +
      line +
      (mode === 'multiple shapes' ? line : '') +
      '</g></defs>' +
      (mode === 'overlay' ? '<rect width="16" height="16"/>' : '') +
      '<use href="#icon" stroke-opacity="0"/></svg>'
    const xml = decodeURIComponent(
      await toSvg(root, {
        skipFonts: true,
        style: mode === 'style option' ? { opacity: '0.5' } : undefined,
      }),
    )
    const copy = new DOMParser().parseFromString(
      xml.slice(xml.indexOf('<')),
      'image/svg+xml',
    )
    expect(
      copy.querySelector<SVGPathElement>('path')?.style.strokeOpacity,
    ).toBe('1')
  },
)

test.each(['group', 'shape'])(
  'a %s can be referenced first without changing the other instance',
  async (first) => {
    const root = attach(document.createElement('div'))
    root.style.cssText = 'width:40px;height:20px'
    const group = '<use href="#paint-set" fill="lime"/>'
    const child = '<use href="#paint-leaf" x="20" fill="blue"/>'
    root.innerHTML =
      '<svg width="40" height="20"><defs><g id="paint-set">' +
      '<rect id="paint-leaf" width="20" height="20"/></g></defs>' +
      (first === 'group' ? group + child : child + group) +
      '</svg>'
    const pixels = async () => {
      const result = await toImageData(root, { skipFonts: true, pixelRatio: 1 })
      return [10, 30].map((x) => {
        const start = (10 * result.width + x) * 4
        return Array.from(result.data.slice(start, start + 4))
      })
    }
    expect(await pixels()).toEqual([
      [0, 255, 0, 255],
      [0, 0, 255, 255],
    ])
    const sheet = attach(document.createElement('style'))
    sheet.textContent = '#paint-set rect {fill:purple}'
    expect(await pixels()).toEqual([
      [128, 0, 128, 255],
      [128, 0, 128, 255],
    ])
  },
)

test('group inspection leaves animation overrides to direct shape references', async () => {
  const svg = attach(document.createElementNS(namespace, 'svg'))
  svg.setAttribute('width', '20')
  svg.setAttribute('height', '20')
  svg.innerHTML =
    '<defs><g id="observed-group"><rect id="observed-leaf" width="20" height="20"/></g></defs>' +
    '<use href="#observed-group" fill="lime"/>'
  const error = new Error('Direct shape probe')
  svg.querySelectorAll('g, rect').forEach((node) => {
    Object.defineProperty(node, 'getAnimations', {
      get() {
        throw error
      },
    })
  })
  const options = { skipFonts: true, pixelRatio: 1 }
  expect(imagePixel(await toImageData(svg, options))).toEqual([0, 255, 0, 255])
  const direct = document.createElementNS(namespace, 'use')
  direct.setAttribute('href', '#observed-leaf')
  svg.append(direct)
  await expect(toSvg(svg, options)).rejects.toBe(error)
})

test.each(['copied', 'embedded'])(
  'keeps group styles observed by a %s sheet',
  async (sheet) => {
    const root = attach(document.createElement('div'))
    root.style.cssText = 'width:20px;height:20px;background:white'
    root.innerHTML =
      '<svg width="20" height="20" style="fill:gray"><defs>' +
      '<g id="guarded-group"><rect width="20" height="20"/></g>' +
      '</defs><use href="#guarded-group"/></svg>'
    const observer =
      '#guarded-group rect[style]:not([style*=" fill: rgb(128, 128, 128)"]){opacity:0!important}'
    if (sheet === 'copied')
      root.appendChild(document.createElement('style')).textContent = observer
    const result = await toImageData(root, {
      pixelRatio: 1,
      fontEmbedCSS: sheet === 'embedded' ? observer : undefined,
    })
    expect(imagePixel(result)).toEqual([128, 128, 128, 255])
  },
)

test.each(['namespace', 'media', 'event', 'filter', 'accessor'])(
  'preserves same-color group declarations at the %s boundary',
  async (mode) => {
    const root = attach(document.createElement('div'))
    root.style.cssText = 'width:20px;height:20px'
    root.innerHTML =
      '<svg width="20" height="20" style="fill:gray"><defs>' +
      '<g id="same-paint"><rect width="20" height="20"/></g>' +
      '</defs><use href="#same-paint" fill="lime"/></svg>'
    const shape = root.querySelector('rect')!
    if (mode === 'namespace' || mode === 'media') {
      attach(document.createElement('style')).textContent = 'body{margin:0}'
      const sheet = attach(document.createElement('style'))
      if (mode === 'media') sheet.media = 'screen'
      sheet.textContent =
        '@namespace s url("http://www.w3.org/2000/svg"); #same-paint s|rect{fill:gray}'
    } else {
      shape.style.fill = 'gray'
      if (mode === 'accessor')
        Object.defineProperty(shape, 'hasAttribute', {
          get() {
            throw new Error('Unexpected group lookup')
          },
        })
    }
    const image = await toImageData(root, {
      pixelRatio: 1,
      skipFonts: true,
      onEvent:
        mode === 'event'
          ? (e) => {
              if (e.type === 'stage' && e.stage === 'transform')
                shape.style.removeProperty('fill')
            }
          : undefined,
      filter:
        mode === 'filter'
          ? (node) => {
              if (node.localName === 'use') shape.style.removeProperty('fill')
              return true
            }
          : undefined,
    })
    if (mode === 'filter' || mode === 'event') expect(shape.style.fill).toBe('')
    expect(imagePixel(image)).toEqual([128, 128, 128, 255])
  },
)

test.each(['empty', 'nested', 'animated'])(
  'leaves the frozen paint of the %s group intact',
  async (mode) => {
    const svg = attach(document.createElementNS(namespace, 'svg'))
    svg.setAttribute('width', '20')
    svg.setAttribute('height', '20')
    svg.style.fill = 'gray'
    svg.innerHTML =
      '<g id="frozen-paint"></g><use href="#frozen-paint" fill="lime"/>'
    const group = svg.querySelector('g')!
    let animation: Animation | undefined
    if (mode === 'nested')
      group.innerHTML = '<g><rect width="20" height="20"/></g>'
    if (mode === 'animated') {
      group.innerHTML = '<rect width="20" height="20"/>'
      animation = group.firstElementChild!.animate(
        { fill: ['gray', 'gray'] },
        60000,
      )
      animation.pause()
      expect(group.getAnimations({ subtree: true })).toContain(animation)
    }
    try {
      const url = await toSvg(svg, { skipFonts: true })
      const copy = new DOMParser().parseFromString(
        decodeURIComponent(url.split(',')[1]),
        'image/svg+xml',
      )
      expect(copy.querySelector<SVGGElement>('g')!.style.fill).toBe(
        'rgb(128, 128, 128)',
      )
    } finally {
      animation?.cancel()
    }
  },
)

test('standalone reference embedding shares one local copy without a capture task', async () => {
  const definitions = attach(document.createElementNS(namespace, 'svg'))
  definitions.innerHTML = '<rect id="shared-leaf" width="8" height="8"/>'
  const source = attach(document.createElementNS(namespace, 'svg'))
  source.innerHTML =
    '<use href="#shared-leaf"/><use href="#shared-leaf" x="8"/>'
  const copy = source.cloneNode(true) as SVGSVGElement
  let copies = 0
  await embedSVGReferences(source, copy, {}, async (node) => {
    copies += 1
    return node.cloneNode(true) as Element
  })
  expect(copies).toBe(1)
  expect(copy.querySelectorAll('defs > #shared-leaf')).toHaveLength(1)
  const links = Array.from(copy.querySelectorAll('use'), (use) =>
    use.getAttribute('href'),
  )
  expect(links).toEqual(['#shared-leaf', '#shared-leaf'])
  expect(source.querySelector('defs')).toBeNull()
})

test('group paint leaves an unmapped copy child alone', async () => {
  const source = attach(document.createElementNS(namespace, 'svg'))
  source.innerHTML =
    '<g id="mapped-group"><rect width="8" height="8"/></g>' +
    '<use href="#mapped-group" fill="lime"/>'
  const copy = source.cloneNode(true) as SVGSVGElement
  const group = copy.querySelector('g')!
  const child = copy.querySelector('rect')!
  copy.style.fill = 'gray'
  group.style.fill = 'gray'
  child.style.fill = 'gray'
  const task = new CaptureTask({})
  try {
    task.registerClone(copy, source)
    task.registerClone(group, source.querySelector('g')!)
    await embedSVGReferences(source, copy, task.options, async () => null)
    expect(group.style.fill).toBe('')
    expect(child.style.fill).toBe(copy.style.fill)
  } finally {
    task.dispose()
  }
})

test('a direct use keeps frozen paint when SVG animation is present', async () => {
  const svg = attach(document.createElementNS(namespace, 'svg'))
  svg.setAttribute('width', '40')
  svg.setAttribute('height', '20')
  svg.style.fill = 'gray'
  svg.innerHTML =
    '<rect id="animated-paint" width="20" height="20"/>' +
    '<use href="#animated-paint" x="20" fill="lime"/>' +
    '<animate attributeName="fill" begin="indefinite" to="red" dur="1s"/>'
  const url = await toSvg(svg, { skipFonts: true })
  const copy = new DOMParser().parseFromString(
    decodeURIComponent(url.split(',')[1]),
    'image/svg+xml',
  )
  expect(copy.querySelector('rect')!.style.fill).toBe('rgb(128, 128, 128)')
})

test('an external SVG symbol is fetched through the resource resolver and made local', async () => {
  const reference = 'https://assets.example.test/icons.svg#icon'
  const requested: string[] = []
  const { root, use } = scene(reference)
  const options = {
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve: ({ url }: { url: string }) => {
        requested.push(url)
        return new Blob(
          [
            '<svg xmlns="http://www.w3.org/2000/svg"><symbol id="icon" viewBox="0 0 20 20"><rect width="20" height="20" fill="green"/></symbol></svg>',
          ],
          { type: 'image/svg+xml' },
        )
      },
    },
  }

  const svg = await fetch(await toSvg(root, options)).then((response) =>
    response.text(),
  )
  expect(svg).toContain('fill="green"')
  expect(svg).not.toContain(reference)
  const image = await toImageData(root, options)
  expect(imagePixel(image)).toEqual([0, 128, 0, 255])
  expect(requested).toEqual([
    'https://assets.example.test/icons.svg',
    'https://assets.example.test/icons.svg',
  ])
  expect(use.getAttribute('href')).toBe(reference)
})

test('an external symbol resolver failure reaches the caller', async () => {
  const reference = 'https://assets.example.test/icons.svg#icon'
  const { root, use } = scene(reference)
  await expect(
    toSvg(root, {
      skipFonts: true,
      resources: {
        resolve: () => {
          throw new Error('resolver failed')
        },
      },
    }),
  ).rejects.toThrow('Custom resource resolver failed')
  expect(use.getAttribute('href')).toBe(reference)
})

test('an external symbol retains sibling gradient and clip dependencies', async () => {
  const { root } = scene('https://assets.example.test/deps.svg#icon')
  const image = await toImageData(root, {
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve: () =>
        new Blob(
          [
            '<svg xmlns="http://www.w3.org/2000/svg">' +
              '<defs><linearGradient id="paint"><stop stop-color="green"/></linearGradient>' +
              '<clipPath id="clip"><rect width="12" height="20"/></clipPath></defs>' +
              '<symbol id="icon" viewBox="0 0 20 20"><rect width="20" height="20" fill="url(#paint)" clip-path="url(#clip)"/></symbol></svg>',
          ],
          { type: 'image/svg+xml' },
        ),
    },
  })
  expect(imagePixel(image)).toEqual([0, 128, 0, 255])
  const outside = 4 * (10 * image.width + 16)
  expect(Array.from(image.data.slice(outside, outside + 4))).toEqual([
    0, 0, 0, 0,
  ])
})

test('a local out-of-subtree symbol retains its sibling paint dependency', async () => {
  const sprite = attach(document.createElementNS(namespace, 'svg'))
  sprite.style.display = 'none'
  sprite.innerHTML =
    '<defs><linearGradient id="local-paint"><stop stop-color="green"/></linearGradient></defs>' +
    '<symbol id="local-dependency" viewBox="0 0 20 20"><rect width="20" height="20" fill="url(#local-paint)"/></symbol>'
  const { root } = scene('#local-dependency')
  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(imagePixel(image)).toEqual([0, 128, 0, 255])
})

test('an empty modern href does not activate the deprecated reference', async () => {
  const { root, use } = scene('')
  use.setAttributeNS(
    'http://www.w3.org/1999/xlink',
    'xlink:href',
    '#fallback-icon',
  )
  const svg = root.querySelector('svg')!
  const definition = document.createElementNS(namespace, 'defs')
  definition.innerHTML =
    '<g id="fallback-icon"><rect width="20" height="20" fill="green"/></g>'
  svg.prepend(definition)
  const native = new Image()
  native.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
  await native.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 20
  canvas.getContext('2d')!.drawImage(native, 0, 0)
  const expected = Array.from(
    canvas.getContext('2d')!.getImageData(10, 10, 1, 1).data,
  )
  expect(expected).toEqual([0, 0, 0, 0])
  use.setAttributeNS(
    'http://www.w3.org/1999/xlink',
    'xlink:href',
    'https://assets.example.test/fallback.svg#fallback-icon',
  )
  const requests: string[] = []
  const image = await toImageData(root, {
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve: ({ url }) => {
        requests.push(url)
        return new Blob(
          [
            '<svg xmlns="http://www.w3.org/2000/svg"><symbol id="fallback-icon" viewBox="0 0 20 20"><rect width="20" height="20" fill="green"/></symbol></svg>',
          ],
          { type: 'image/svg+xml' },
        )
      },
    },
  })
  expect(imagePixel(image)).toEqual(expected)
  expect(requests).toEqual([])
  expect(use.getAttribute('href')).toBe('')
})

test('an external use without a fragment preserves native root support', async () => {
  const moduleURL = '/test/browser/fixtures/svg-native-styles.mjs'
  const { readNativeSVGFixturePolicy } = await import(
    /* @vite-ignore */ moduleURL
  )
  const policy = await readNativeSVGFixturePolicy()
  const { root } = scene('https://assets.example.test/whole.svg')
  const image = await toImageData(root, {
    skipFonts: true,
    pixelRatio: 1,
    resources: {
      resolve: () =>
        new Blob(
          [
            '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="green"/></svg>',
          ],
          { type: 'image/svg+xml' },
        ),
    },
  })
  expect(imagePixel(image)).toEqual(
    policy.whole ? [0, 128, 0, 255] : [0, 0, 0, 0],
  )
})

test('encoded local paint IDs preserve native SVG pixels after URL rewriting', async () => {
  const sprite = attach(document.createElementNS(namespace, 'svg'))
  sprite.style.display = 'none'
  const paint = document.createElementNS(namespace, 'linearGradient')
  paint.id = 'paint"quote:一'
  const stop = document.createElementNS(namespace, 'stop')
  stop.setAttribute('stop-color', 'green')
  paint.append(stop)
  sprite.append(paint)
  const { root } = scene('#encoded-icon')
  const symbol = document.createElementNS(namespace, 'symbol')
  symbol.id = 'encoded-icon'
  symbol.setAttribute('viewBox', '0 0 20 20')
  const rect = document.createElementNS(namespace, 'rect')
  rect.setAttribute('width', '20')
  rect.setAttribute('height', '20')
  rect.setAttribute('fill', 'url("#' + encodeURIComponent(paint.id) + '")')
  symbol.append(rect)
  sprite.append(symbol)
  const control = document.createElementNS(namespace, 'svg')
  control.setAttribute('width', '20')
  control.setAttribute('height', '20')
  control.append(paint.cloneNode(true), symbol.cloneNode(true))
  const controlUse = document.createElementNS(namespace, 'use')
  controlUse.setAttribute('href', '#encoded-icon')
  controlUse.setAttribute('width', '20')
  controlUse.setAttribute('height', '20')
  control.append(controlUse)
  const decoded = new Image()
  decoded.src =
    'data:image/svg+xml,' +
    encodeURIComponent(new XMLSerializer().serializeToString(control))
  await decoded.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 20
  canvas.getContext('2d')!.drawImage(decoded, 0, 0)
  const native = Array.from(
    canvas.getContext('2d')!.getImageData(10, 10, 1, 1).data,
  )
  expect(
    imagePixel(await toImageData(root, { skipFonts: true, pixelRatio: 1 })),
  ).toEqual(native)
})

test('a filtered definition inside the captured subtree is not imported again', async () => {
  const { root, use } = scene('#excluded-icon')
  const defs = document.createElementNS(namespace, 'defs')
  defs.innerHTML =
    '<symbol id="excluded-icon" viewBox="0 0 20 20"><rect width="20" height="20" fill="green"/></symbol>'
  use.parentElement!.prepend(defs)
  const image = await toImageData(root, {
    skipFonts: true,
    pixelRatio: 1,
    exclude: ['defs'],
  })
  expect(imagePixel(image)).toEqual([0, 0, 0, 0])
})

test('a captured shadow subtree can import local SVG dependencies from its own tree', async () => {
  const host = attach(document.createElement('div'))
  const shadow = host.attachShadow({ mode: 'open' })
  shadow.innerHTML =
    '<svg style="display:none"><defs><linearGradient id="shadow-paint"><stop stop-color="green"/></linearGradient><symbol id="shadow-symbol" viewBox="0 0 20 20"><rect width="20" height="20" fill="url(#shadow-paint)"/></symbol></defs></svg><div style="width:20px;height:20px"><svg width="20" height="20"><use href="#shadow-symbol" width="20" height="20"/></svg></div>'
  const root = shadow.querySelector('div')!
  expect(
    imagePixel(await toImageData(root, { skipFonts: true, pixelRatio: 1 })),
  ).toEqual([0, 128, 0, 255])
})

test('empty modern SVG image href keeps its inactive legacy image inactive', async () => {
  const { root, use } = scene('')
  const imageNode = document.createElementNS(namespace, 'image')
  imageNode.setAttribute('width', '20')
  imageNode.setAttribute('height', '20')
  imageNode.setAttribute('href', '')
  const green =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="green"/></svg>',
    )
  imageNode.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', green)
  use.replaceWith(imageNode)
  const image = await toImageData(root, { skipFonts: true, pixelRatio: 1 })
  expect(imagePixel(image)).toEqual([0, 0, 0, 0])
  expect(imageNode.getAttribute('href')).toBe('')
})

test('an SVG image without a reference has no pixels and needs no resource', async () => {
  const { root, use } = scene('')
  const imageNode = document.createElementNS(namespace, 'image')
  imageNode.setAttribute('width', '20')
  imageNode.setAttribute('height', '20')
  use.replaceWith(imageNode)
  const requests: string[] = []
  const image = await toImageData(root, {
    skipFonts: true,
    pixelRatio: 1,
    resources: {
      resolve: ({ url }) => {
        requests.push(url)
        return undefined
      },
    },
  })
  expect(imagePixel(image)).toEqual([0, 0, 0, 0])
  expect(requests).toEqual([])
})

test.each([
  ['href', 'fragment'],
  ['xlink:href', 'fragment'],
  ['href', 'absolute'],
  ['xlink:href', 'relative'],
])(
  'feImage %s resolves a local definition without fetching the page (%s)',
  async (attribute, form) => {
    const { root, use } = scene('')
    const svg = use.parentElement!
    svg.innerHTML =
      '<defs><rect id="local-tile" width="20" height="20" fill="lime"/>' +
      '<filter id="local-filter" x="0" y="0" width="100%" height="100%">' +
      `<feImage ${attribute}="#local-tile" width="20" height="20"/></filter></defs>` +
      '<rect width="20" height="20" filter="url(#local-filter)"/>'
    const image = svg.querySelector('feImage')!
    if (form === 'absolute')
      image.setAttribute('href', new URL('#local-tile', document.URL).href)
    if (form === 'relative')
      image.setAttributeNS(
        'http://www.w3.org/1999/xlink',
        'xlink:href',
        location.pathname + location.search + '#local-tile',
      )
    if (attribute === 'xlink:href') {
      // Exercise a dependency outside the captured subtree as well.
      const extra = attach(document.createElementNS(namespace, 'svg'))
      extra.append(svg.querySelector('#local-tile')!)
    }
    const before = root.outerHTML
    const requests: string[] = []
    const source = await toSvg(root, {
      skipFonts: true,
      resources: {
        resolve: ({ url }) => {
          requests.push(url)
          return undefined
        },
      },
    })
    const doc = new DOMParser().parseFromString(
      decodeURIComponent(source.slice(source.indexOf(',') + 1)),
      'image/svg+xml',
    )
    const href = doc.querySelector('feImage')!.getAttribute('href')!
    expect(href.startsWith('#')).toBe(true)
    expect(doc.getElementById(href.slice(1))?.localName).toBe('rect')
    expect(requests).toEqual([])
    expect(root.outerHTML).toBe(before)
  },
)

async function filterFrame(attribute: string) {
  const host = attach(document.createElement('div'))
  host.style.cssText = 'width:20px;height:20px'
  const frame = document.createElement('iframe')
  frame.style.cssText = 'display:block;width:20px;height:20px;border:0'
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  frame.srcdoc =
    '<base href="/test/resources/images/"><style>body{margin:0}</style>' +
    '<svg width="20" height="20"><defs><filter id="frame-filter">' +
    `<feImage ${attribute}="image.png"/></filter></defs></svg>`
  host.append(frame)
  await loaded
  const body = frame.contentDocument!.body
  const source = body.querySelector('feImage')!
  return { host, frame, body, source }
}

function filterOptions(requests: string[]) {
  return {
    skipFonts: true,
    resources: {
      resolve({ url }: { url: string }) {
        requests.push(url)
        return new Blob(
          ['<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"/>'],
          { type: 'image/svg+xml' },
        )
      },
    },
  }
}

test.each(['href', 'xlink:href'])(
  'feImage %s uses the source base when exporting an iframe or its ancestor',
  async (attribute) => {
    const { host, frame, body, source } = await filterFrame(attribute)
    const expected = new URL('image.png', source.baseURI).href
    expect(expected).not.toBe(new URL('image.png', document.baseURI).href)
    const requests: string[] = []
    const options = filterOptions(requests)
    await toSvg(body, options)
    await toSvg(frame, options)
    await toSvg(host, {
      ...options,
      onClone({ root }) {
        const copy = root.querySelector('feImage')!
        expect(copy.getAttribute(attribute)).toBe('image.png')
        if (attribute === 'xlink:href')
          expect(copy.hasAttribute('href')).toBe(false)
      },
    })
    expect(requests).toEqual([expected, expected, expected])
    expect(source.getAttribute(attribute)).toBe('image.png')
  },
)

test.each(['href', 'xlink:href'])(
  'a changed feImage %s or clone base keeps the new destination',
  async (attribute) => {
    const { host, source } = await filterFrame(attribute)
    const requests: string[] = []
    const options = filterOptions(requests)
    await toSvg(host, {
      ...options,
      onCloneNode(original, copy) {
        if (original !== source) return
        if (attribute === 'href') copy.setAttribute('href', 'new.png')
        else
          copy.setAttributeNS(
            'http://www.w3.org/1999/xlink',
            attribute,
            'new.png',
          )
      },
    })
    const replacement = new URL('/replacement/', document.baseURI)
    await toSvg(host, {
      ...options,
      onClone({ root }) {
        root.ownerDocument.querySelector('base')!.href = replacement.href
      },
    })
    await toSvg(host, {
      ...options,
      plugins: [
        {
          name: 'remove-filter-input',
          transformClone({ root }) {
            root.querySelector('feImage')!.removeAttribute(attribute)
          },
        },
      ],
    })
    expect(requests).toEqual([
      new URL('new.png', document.baseURI).href,
      new URL('image.png', replacement).href,
    ])
    expect(source.getAttribute(attribute)).toBe('image.png')
  },
)

test('moving the source base after cloning does not redirect a frozen feImage', async () => {
  const { host, source } = await filterFrame('href')
  const expected = new URL('image.png', source.baseURI).href
  const requests: string[] = []
  await toSvg(host, {
    ...filterOptions(requests),
    onClone() {
      source.ownerDocument.querySelector('base')!.href = new URL(
        '/other/',
        document.baseURI,
      ).href
    },
  })
  expect(requests).toEqual([expected])
})

test('feImage keeps nonlocal and ambiguous fragments on the image path', async () => {
  const { root, use } = scene('')
  const svg = use.parentElement!
  svg.innerHTML =
    '<defs><rect id="local-tile"/><filter><feImage/></filter></defs>'
  root.id = 'html-target'
  const image = svg.querySelector('feImage')!
  const page = new URL(document.URL)
  page.hash = ''
  const requests: string[] = []
  const options = filterOptions(requests)
  const links = [
    new URL('?other#local-tile', page).href,
    page.href + '#missing',
    page.href + '#html-target',
    page.href + '#',
    page.href + '#local-%74ile',
    page.href + '#local-tile ',
    'http://[invalid#local-tile',
  ]
  for (let i = 0; i < links.length; i += 1) {
    image.setAttribute('href', links[i])
    // eslint-disable-next-line no-await-in-loop
    await toSvg(root, options)
  }
  expect(requests).toEqual(links.map((link) => link.trim()))
})

test('a relative feImage in a different document keeps its source URL', async () => {
  const frame = attach(document.createElement('iframe'))
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  frame.src = '/test/browser/umd.html?frame'
  await loaded
  const body = frame.contentDocument!.body
  body.innerHTML =
    '<svg><defs><rect id="tile"/><filter><feImage href="image.svg#tile"/></filter></defs></svg>'
  const requests: string[] = []
  await toSvg(frame, filterOptions(requests))
  expect(requests).toEqual([new URL('image.svg#tile', body.baseURI).href])
})

test('feImage does not reimport a same-page target removed by a clone hook', async () => {
  const { root, use } = scene('')
  const svg = use.parentElement!
  svg.innerHTML =
    '<defs><rect id="local-tile"/><filter><feImage/></filter></defs>'
  const href = new URL('#local-tile', document.URL).href
  svg.querySelector('feImage')!.setAttribute('href', href)
  const requests: string[] = []
  const source = await toSvg(root, {
    ...filterOptions(requests),
    onClone({ root: copy }) {
      copy.querySelector('#local-tile')!.remove()
    },
  })
  expect(requests).toEqual([href])
  expect(decodeURIComponent(source)).not.toContain('id="local-tile"')
})

test('external feImage still uses the image resolver', async () => {
  const { root, use } = scene('')
  use.parentElement!.innerHTML =
    '<defs><filter id="external-filter"><feImage href="https://example.test/tile.svg#tile"/></filter></defs>'
  const requests: string[] = []
  const source = await toSvg(root, {
    skipFonts: true,
    resources: {
      resolve: ({ url }) => {
        requests.push(url)
        return new Blob(
          [
            '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect id="tile" width="20" height="20"/></svg>',
          ],
          { type: 'image/svg+xml' },
        )
      },
    },
  })
  expect(requests).toEqual(['https://example.test/tile.svg#tile'])
  const doc = new DOMParser().parseFromString(
    decodeURIComponent(source.slice(source.indexOf(',') + 1)),
    'image/svg+xml',
  )
  expect(doc.querySelector('feImage')?.getAttribute('href')).toMatch(
    /^data:image\/svg\+xml/,
  )
})

async function checkMissingShadowImage(tag: 'div' | 'form') {
  const root = attach(document.createElement(tag))
  root.style.cssText = 'width:20px;height:20px;background:white'
  root.innerHTML =
    '<svg style="position:absolute;width:0;height:0"><defs>' +
    '<rect id="outer-tile" width="20" height="20" fill="blue"/></defs></svg><div></div>'
  if (tag === 'form') {
    // Skip the initial SVG probe to exercise the later collision lookup.
    root.style.setProperty('--paint', 'url(#unused)')
    root.insertAdjacentHTML(
      'afterbegin',
      '<input type="hidden" name="querySelector">',
    )
  }
  const shadow = root.lastElementChild!.attachShadow({ mode: 'open' })
  shadow.innerHTML =
    '<svg width="20" height="20"><defs><filter id="local-fx" x="0" y="0" width="100%" height="100%">' +
    '<feImage href="#outer-tile" width="20" height="20"/></filter></defs>' +
    '<rect width="20" height="20" filter="url(#local-fx)"/></svg>'
  const options = { skipFonts: true, pixelRatio: 1 }
  const source = await toSvg(root, options)
  const doc = new DOMParser().parseFromString(
    decodeURIComponent(source.slice(source.indexOf(',') + 1)),
    'image/svg+xml',
  )
  const href = doc.querySelector('feImage')!.getAttribute('href')!
  expect(href.startsWith('#')).toBe(true)
  expect(doc.getElementById(href.slice(1))).toBeNull()
  expect(doc.getElementById('outer-tile')).not.toBeNull()
  expect(imagePixel(await toImageData(root, options))).toEqual([
    255, 255, 255, 255,
  ])
}

test('missing shadow feImage cannot bind to the outer tree after flattening', () =>
  checkMissingShadowImage('div'))

test('checks shadow feImage collisions on a form with a field named querySelector', () =>
  checkMissingShadowImage('form'))

test('a rejected external feImage resolver remains fatal', async () => {
  const { root, use } = scene('')
  use.parentElement!.innerHTML =
    '<defs><filter id="remote-fx"><feImage href="/missing.svg#tile"/></filter></defs>'
  await expect(
    toSvg(root, {
      skipFonts: true,
      resources: {
        resolve: () => {
          throw new Error('resolver failure')
        },
      },
    }),
  ).rejects.toThrow('Custom resource resolver failed')
})

test.each([
  'fill',
  'stroke',
  'sheet',
  'adopted',
  'inline',
  'plain',
  'paths',
  'leaf-id',
  'own color',
])('keeps the paint source of a grouped %s across local uses', async (mode) => {
  const frame = attach(document.createElement('iframe'))
  const doc = frame.contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:48px;height:16px;background:white'
  const shape =
    mode === 'paths'
      ? '<path d="M0 0h8v16H0z" fill="currentColor"/>' +
        '<path d="M8 0h8v16H8z" fill="currentColor"/>'
      : mode === 'stroke'
        ? '<path d="M0 8H16" stroke-width="16" stroke="currentColor"/>'
        : '<rect width="16" height="16" fill="currentColor"' +
          (mode === 'inline' ? ' style="fill:black"' : '') +
          '/>'
  root.innerHTML =
    '<svg width="48" height="16" style="display:block">' +
    '<g id="icon">' +
    shape +
    '</g>' +
    '<use href="#icon" x="16" color="lime" fill="blue"/>' +
    '<use href="#icon" x="32" color="blue" fill="lime"/></svg>'
  if (mode === 'sheet') {
    doc.head.appendChild(doc.createElement('style')).textContent =
      '#icon rect { fill:black }'
  } else if (mode === 'adopted') {
    const sheet = new doc.defaultView!.CSSStyleSheet()
    sheet.replaceSync('#icon rect { fill:black }')
    doc.adoptedStyleSheets = [sheet]
  } else if (mode === 'leaf-id') {
    root.querySelector('rect')!.id = 'leaf'
    root.querySelector('rect')!.setAttribute('fill', 'black')
  } else if (mode === 'own color') {
    root.querySelector('rect')!.setAttribute('color', 'black')
  } else if (mode === 'plain') {
    root.querySelector('rect')!.setAttribute('fill', 'black')
  }
  const before = root.outerHTML
  const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
  const snapshot = await renderer.capture(root)
  try {
    expect(root.outerHTML).toBe(before)
    frame.remove()
    const { data, width, height } = await snapshot.toImageData()
    expect([width, height]).toEqual([48, 16])
    const dynamic = mode === 'fill' || mode === 'stroke' || mode === 'paths'
    const black = [0, 0, 0, 255]
    const bands = [
      black,
      dynamic ? [0, 255, 0, 255] : black,
      dynamic ? [0, 0, 255, 255] : black,
    ]
    expect(
      data.every(
        (value, i) =>
          value === bands[Math.floor(((i / 4) % width) / 16)][i % 4],
      ),
    ).toBe(true)
  } finally {
    snapshot.dispose()
    renderer.dispose()
  }
})

test.each(['use', 'group'])(
  'keeps the captured paint through an intermediate %s with a colored parent',
  async (type) => {
    const frame = attach(document.createElement('iframe'))
    const doc = frame.contentDocument!
    const root = doc.body.appendChild(doc.createElement('div'))
    root.style.cssText = 'width:16px;height:16px;background:white'
    root.innerHTML =
      '<svg width="16" height="16" style="display:block"><defs>' +
      '<g id="icon"><rect width="16" height="16" fill="currentColor"/></g>' +
      '<g color="red">' +
      (type === 'use'
        ? '<use id="middle" href="#icon"/>'
        : '<g id="middle"><use href="#icon"/></g>') +
      '</g></defs><use href="#middle" color="black"/></svg>'
    const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
    const snapshot = await renderer.capture(root)
    try {
      frame.remove()
      const { data, width, height } = await snapshot.toImageData()
      expect([width, height]).toEqual([16, 16])
      expect(data.every((v, i) => v === (i % 4 === 3 ? 255 : 0))).toBe(true)
    } finally {
      snapshot.dispose()
      renderer.dispose()
    }
  },
)

test.each([
  'fill',
  'stroke',
  'path',
  'sheet',
  'adopted',
  'outer',
  'inner',
  'leaf',
  'inline',
  'style',
  'authored stroke',
  'named group',
  'named leaf',
  'siblings',
  'nested',
  'empty',
])('preserves %s paint through an anonymous group in defs', async (mode) => {
  const frame = attach(document.createElement('iframe'))
  const doc = frame.contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:32px;height:16px;background:white'
  const stroke = mode.endsWith('stroke')
  const property = stroke ? 'stroke' : 'fill'
  const shape = stroke
    ? '<path d="M0 8H16" stroke-width="16" fill="none"/>'
    : mode === 'path'
      ? '<path d="M0 0h16v16H0z"/>'
      : '<rect width="16" height="16"/>'
  root.innerHTML =
    '<svg width="32" height="16" style="display:block" ' +
    property +
    '="gray"><defs><g id="icon"><g>' +
    shape +
    '</g></g></defs>' +
    '<use href="#icon" ' +
    property +
    '="lime"/><use x="16" href="#icon" ' +
    property +
    '="blue"/></svg>'
  const group = root.querySelector('g')!
  const inner = group.querySelector('g')!
  const leaf = group.querySelector('rect,path')!
  if (mode === 'outer') group.setAttribute('fill', 'gray')
  if (mode === 'inner') inner.setAttribute('fill', 'gray')
  if (mode === 'leaf') leaf.setAttribute('fill', 'gray')
  if (mode === 'inline') inner.setAttribute('style', 'fill:gray')
  if (mode === 'style') leaf.setAttribute('style', 'fill:gray')
  if (mode === 'authored stroke') inner.setAttribute('stroke', 'gray')
  if (mode === 'named group' || mode === 'named leaf') {
    const target = mode === 'named group' ? inner : leaf
    target.setAttribute('id', 'named')
    target.setAttribute('fill', 'gray')
  }
  if (mode === 'siblings' || mode === 'nested') {
    leaf.setAttribute('fill', 'gray')
    if (mode === 'siblings') inner.appendChild(leaf.cloneNode())
    else inner.innerHTML = '<g>' + inner.innerHTML + '</g>'
  }
  if (mode === 'empty') leaf.remove()
  if (mode === 'sheet') {
    doc.head.appendChild(doc.createElement('style')).textContent =
      '#icon g { fill: gray }'
  }
  if (mode === 'adopted') {
    const sheet = new doc.defaultView!.CSSStyleSheet()
    sheet.replaceSync('#icon g { fill: gray }')
    doc.adoptedStyleSheets = [sheet]
  }
  const renderer = createRenderer({ skipFonts: true, pixelRatio: 1 })
  const snapshot = await renderer.capture(root)
  try {
    frame.remove()
    const { data, width, height } = await snapshot.toImageData()
    expect([width, height]).toEqual([32, 16])
    const dynamic = ['fill', 'stroke', 'path'].includes(mode)
    const fixed = mode === 'empty' ? [255, 255, 255, 255] : [128, 128, 128, 255]
    const bands = dynamic ? [[0, 255, 0, 255], [0, 0, 255, 255]] : [fixed, fixed]
    expect(
      data.every(
        (value, i) =>
          value === bands[Math.floor(((i / 4) % width) / 16)][i % 4],
      ),
    ).toBe(true)
  } finally {
    snapshot.dispose()
    renderer.dispose()
  }
})

test.each([
  'flat',
  'nested',
  'siblings',
  'paths',
  'multiple',
  'inline use',
  'opaque',
  'explicit group',
  'explicit inner',
  'explicit shape',
  'inline shape',
  'sheet',
])('preserves %s SVG group fill opacity per instance', async (mode) => {
  const frame = attach(document.createElement('iframe'))
  const doc = frame.contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:32px;height:16px;background:yellow'
  const override = 'fill-opacity="1"'
  const group = mode === 'explicit group' ? override : ''
  const inner = mode === 'explicit inner' ? override : ''
  let leaf = mode === 'explicit shape' ? override : ''
  if (mode === 'inline shape') leaf = 'style="fill-opacity:1"'
  if (mode === 'sheet') {
    const sheet = doc.head.appendChild(doc.createElement('style'))
    sheet.textContent = 'rect { fill-opacity: 1 }'
  }
  let geometry = '<rect width="16" height="16" ' + leaf + '/>'
  if (mode === 'siblings')
    geometry =
      '<rect width="8" height="16"/><rect x="8" width="8" height="16"/>'
  if (mode === 'paths')
    geometry = '<path d="M0 0H8V16H0Z"/><path d="M8 0H16V16H8Z"/>'
  if (mode === 'nested' || mode === 'explicit inner' || mode === 'paths')
    geometry = '<g ' + inner + '>' + geometry + '</g>'
  const opacity =
    mode === 'inline use' ? 'style="fill-opacity:0"' : 'fill-opacity="0"'
  const first =
    '<use href="#icon" fill="red" ' +
    (mode === 'opaque' ? override : opacity) +
    '/>'
  const second =
    mode === 'multiple'
      ? '<use href="#icon" x="16" fill="blue" fill-opacity="0"/>'
      : ''
  root.innerHTML =
    '<svg width="32" height="16" style="display:block" fill="blue">' +
    '<defs><g id="icon" ' +
    group +
    '>' +
    geometry +
    '</g></defs>' +
    first +
    second +
    '</svg>'
  const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
  const capture = await renderer.capture(root)
  try {
    root.remove()
    const { width, height, data } = await capture.toImageData()
    expect([width, height]).toEqual([32, 16])
    const visible =
      mode.startsWith('explicit') ||
      ['opaque', 'inline shape', 'sheet'].includes(mode)
    const left = visible ? [255, 0, 0, 255] : [255, 255, 0, 255]
    const right = [255, 255, 0, 255]
    expect(
      data.every((v, i) => v === ((i / 4) % width < 16 ? left : right)[i % 4]),
    ).toBe(true)
  } finally {
    capture.dispose()
    renderer.dispose()
  }
})

test.each([
  'fraction first',
  'fraction last',
  'decorated use',
  'stroke',
  'nested use',
  'id',
  'empty',
  'text',
  'shared filter',
  'named inner',
])('keeps captured fill opacity for a group with %s', async (mode) => {
  const doc = attach(document.createElement('iframe')).contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:16px;height:16px'
  const partial = '<use href="#icon" x="16" fill-opacity=".5"/>'
  const stroke = mode === 'stroke' ? 'stroke="blue"' : ''
  let shape = '<rect width="16" height="16" ' + stroke + '/>'
  if (mode === 'named inner')
    shape =
      '<g id="mid" fill="currentColor"><rect width="16" height="16" fill="currentColor"/></g>'
  if (mode === 'empty') shape = '<g/>'
  if (mode === 'text') shape = '<g><text>visible</text></g>'
  if (mode === 'id') shape = '<rect id="leaf" width="16" height="16"/>'
  let use = '<use href="#icon" fill-opacity="0"/>'
  if (mode === 'shared filter')
    use += '<filter id="filter"><feImage href="#icon"/></filter>'
  if (mode === 'fraction first') use = partial + use
  if (mode === 'fraction last') use += partial
  if (mode === 'decorated use')
    use += '<use href="#icon" x="16" stroke="blue"/>'
  if (mode === 'nested use') use = '<g>' + use + '</g>'
  root.innerHTML =
    '<svg width="16" height="16"><defs><g id="icon">' +
    shape +
    '</g></defs>' +
    use +
    '</svg>'
  const svg = decodeURIComponent(await toSvg(root, { skipFonts: true }))
  const parsed = new DOMParser().parseFromString(
    svg.slice(svg.indexOf('<')),
    'image/svg+xml',
  )
  expect(parsed.querySelector<SVGGElement>('#icon')?.style.fillOpacity).toBe(
    '1',
  )
})

test.each(['shared', 'separate'])(
  'retains overlapping uses of %s definitions',
  async (mode) => {
    const doc = attach(document.createElement('iframe')).contentDocument!
    const root = doc.body.appendChild(doc.createElement('div'))
    root.style.cssText = 'width:16px;height:16px;background:gray'
    const shape = '<rect width="16" height="16"/>'
    const separate = mode === 'separate'
    root.innerHTML =
      '<svg width="16" height="16" style="display:block">' +
      '<defs><g id="top">' +
      shape +
      '</g></defs>' +
      (separate ? '<defs><g id="bottom">' + shape + '</g></defs>' : '') +
      '<use href="#' +
      (separate ? 'bottom' : 'top') +
      '" fill="red" visibility="hidden"/>' +
      '<use href="#top" fill="gray" fill-opacity="0"/></svg>'
    const image = await toImageData(root, { skipFonts: true, pixelRatio: 1 })
    expect([image.width, image.height]).toEqual([16, 16])
    expect(image.data.every((v, i) => v === (i % 4 === 3 ? 255 : 128))).toBe(
      true,
    )
  },
)

test.each([
  'passive',
  'source first',
  'active',
  'two hosts',
  'light duplicates',
  'slotted',
  'missing outer',
  'missing shadow',
  'missing legacy',
  'missing encoded',
  'missing literal',
  'missing no alias',
  'escaped',
  'inline',
  'keep selector',
  'keep target',
])('isolates %s SVG references across flattened shadow roots', async (mode) => {
  const doc = attach(document.createElement('iframe')).contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:16px;height:16px;background:white'
  const name = mode === 'escaped' ? 'tile.foo' : 'tile'
  const svg = (content: string, shown = true) =>
    '<svg width="' +
    (shown ? 16 : 0) +
    '" height="' +
    (shown ? 16 : 0) +
    '" style="display:block">' +
    content +
    '</svg>'
  const tile = (color: string) =>
    '<defs><rect id="' +
    name +
    '" width="16" height="16" fill="' +
    color +
    '"/></defs>'
  const use = '<use href="#' + name + '"/>'
  const missing = mode.startsWith('missing')
  const inner = mode === 'missing shadow'
  let ref = use
  if (mode === 'missing legacy') ref = '<use xlink:href="#tile"/>'
  if (mode === 'missing literal') ref = '<use/>'
  if (mode === 'missing no alias') ref = '<use href="#absent"/>'
  const target = missing && !inner ? '' : tile('lime')
  const source = svg(
    (mode === 'light duplicates' ? tile('blue') : '') +
      target +
      (inner ? '' : ref),
    !inner,
  )
  const host = '<div id="host"></div>'
  root.innerHTML = mode === 'source first' ? source + host : host + source
  const owner = root.querySelector('#host')!
  const shadow = owner.attachShadow({ mode: 'open' })
  shadow.innerHTML = svg(
    inner
      ? ref
      : tile(mode === 'keep selector' ? 'lime' : 'red') +
          (mode === 'active' ? use : ''),
    inner,
  )
  if (mode === 'two hosts') {
    const second = doc.createElement('div')
    owner.after(second)
    second.attachShadow({ mode: 'open' }).innerHTML = svg(tile('orange'), false)
  }
  if (mode === 'slotted') {
    shadow.appendChild(doc.createElement('slot'))
    owner.appendChild(root.lastElementChild!)
  }
  if (mode === 'missing literal') {
    shadow.querySelector('rect')!.id = 'tile'
    root.querySelector('use')!.setAttribute('xlink:href', '#tile')
  }
  if (mode === 'missing encoded')
    root.querySelector('use')!.setAttribute('href', '#%74ile')
  if (mode === 'keep selector') {
    const sheet = root.appendChild(doc.createElement('style'))
    sheet.textContent = 'use:not([href="#tile"]){opacity:0!important}'
  }
  if (mode === 'inline') root.querySelector('rect')!.style.fill = 'lime'
  const renderer = createRenderer({
    skipFonts: true,
    pixelRatio: 1,
    onCloneNode:
      mode === 'keep target'
        ? (original, copy) => {
            if (original.id === 'tile' && original.getRootNode() === doc)
              copy.id = 'chosen'
          }
        : undefined,
  })
  const before = root.innerHTML
  const snapshot = await renderer.capture(root)
  try {
    expect(root.innerHTML).toBe(before)
    root.remove()
    const image = await snapshot.toImageData()
    expect([image.width, image.height]).toEqual([16, 16])
    const expected = missing
      ? [255, 255, 255, 255]
      : mode === 'light duplicates'
        ? [0, 0, 255, 255]
        : [0, 255, 0, 255]
    expect(image.data.every((v, i) => v === expected[i % 4])).toBe(true)
    const source = decodeURIComponent(await snapshot.toSvg())
    const parsed = new DOMParser().parseFromString(
      source.slice(source.indexOf('<')),
      'image/svg+xml',
    )
    const href = Array.from(parsed.querySelectorAll('use'))
      .pop()!
      .getAttribute('href')!
    expect(href.startsWith('#')).toBe(true)
    if (missing) expect(parsed.getElementById(href.slice(1))).toBeNull()
    else if (mode === 'keep target') expect(href).toBe('#chosen')
    else if (['source first', 'active', 'keep selector'].includes(mode))
      expect(href).toBe('#tile')
    else expect(href).not.toBe('#' + name)
  } finally {
    snapshot.dispose()
    renderer.dispose()
  }
})

test.each([
  'transformed',
  'font styles',
  'html target',
  'rebound source',
  'already moved',
  'renamed target',
])('keeps the local SVG href for %s', async (mode) => {
  const doc = attach(document.createElement('iframe')).contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:16px;height:16px'
  root.innerHTML =
    '<div></div><svg width="16" height="16"><use href="#tile"/></svg><i></i>'
  const host = root.firstElementChild!
  if (mode === 'html target') host.id = 'tile'
  else
    host.attachShadow({ mode: 'open' }).innerHTML =
      '<svg width="0" height="0"><defs><rect id="tile" width="16" height="16"/></defs>' +
      (mode === 'already moved' ? '<use href="#tile"/>' : '') +
      '</svg>'
  if (mode === 'renamed target')
    root
      .querySelector('svg')!
      .insertAdjacentHTML(
        'afterbegin',
        '<defs><rect id="tile" width="16" height="16"/></defs>',
      )
  const use = root.querySelector('use')!
  const source = decodeURIComponent(
    await toSvg(root, {
      skipFonts: true,
      fontEmbedCSS: mode === 'font styles' ? 'use {fill:blue}' : undefined,
      plugins:
        mode === 'transformed'
          ? [{ name: 'rename', transformClone() {} }]
          : undefined,
      filter: (n) => {
        if (mode === 'renamed target' && n.localName === 'i')
          root.querySelector('rect')!.id = 'moved'
        if (mode === 'rebound source' && n.localName === 'i')
          use.setAttribute('href', '#moved')
        return true
      },
    }),
  )
  const parsed = new DOMParser().parseFromString(
    source.slice(source.indexOf('<')),
    'image/svg+xml',
  )
  expect(
    Array.from(parsed.querySelectorAll('use')).pop()!.getAttribute('href'),
  ).toBe('#tile')
  if (mode === 'rebound source') expect(use.getAttribute('href')).toBe('#moved')
})

test('isolating a shadow collision does not read the source ID again', async () => {
  const doc = attach(document.createElement('iframe')).contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:16px;height:16px'
  root.innerHTML =
    '<div></div><svg width="16" height="16"><defs><rect id="tile" width="16" height="16" fill="lime"/></defs><use href="#tile"/></svg>'
  root.firstElementChild!.attachShadow({ mode: 'open' }).innerHTML =
    '<svg width="0" height="0" style="display:block"><defs><rect id="tile" width="16" height="16" fill="red"/></defs></svg>'
  let reads = 0
  Object.defineProperty(root.querySelector('rect')!, 'id', {
    get() {
      reads += 1
      if (reads > 3) throw new Error('Unexpected source ID read')
      return 'tile'
    },
  })
  const result = await toImageData(root, { skipFonts: true, pixelRatio: 1 })
  expect([result.width, result.height]).toEqual([16, 16])
  expect(result.data.every((v, i) => v === (i % 2 === 0 ? 0 : 255))).toBe(true)
})

test.each([
  'flat',
  'nested',
  'paths',
  'second definition',
  'inline use',
  'visible group',
  'visible inner',
  'visible leaf',
  'inline leaf',
  'visible use',
  'transparent with override',
])('preserves %s visibility in a standalone SVG icon', async (mode) => {
  const frame = attach(document.createElement('iframe'))
  const doc = frame.contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:32px;height:16px;background:yellow'
  const visible = 'visibility="visible"'
  const group = mode === 'visible group' ? visible : ''
  const inner = mode === 'visible inner' ? visible : ''
  let leaf =
    mode === 'visible leaf' || mode === 'transparent with override'
      ? visible
      : ''
  // Fix the paint separately so a styled leaf tests visibility in isolation.
  if (mode === 'inline leaf') leaf = 'style="visibility:visible;fill:red"'
  const geometry =
    mode === 'paths'
      ? '<path d="M0 0H8V16H0Z"/><path d="M8 0H16V16H8Z"/>'
      : '<rect width="16" height="16" ' + leaf + '/>'
  const shape =
    mode === 'flat' ? geometry : '<g ' + inner + '>' + geometry + '</g>'
  const second = mode === 'second definition'
  let attributes = 'visibility="hidden"'
  if (mode === 'inline use') attributes = 'style="visibility:hidden"'
  if (mode === 'visible use') attributes = visible
  if (mode === 'transparent with override') attributes += ' fill-opacity="0"'
  root.innerHTML =
    '<svg width="32" height="16" style="display:block">' +
    '<defs><g id="icon" ' +
    group +
    '>' +
    shape +
    '</g>' +
    (second ? '<g id="other">' + shape + '</g>' : '') +
    '</defs><use href="#icon" fill="red" ' +
    attributes +
    '/>' +
    (second
      ? '<use href="#other" x="16" fill="blue" visibility="hidden"/>'
      : '') +
    '</svg>'
  const before = root.outerHTML
  const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
  const snapshot = await renderer.capture(root)
  try {
    expect(root.outerHTML).toBe(before)
    frame.remove()
    const { data, width, height } = await snapshot.toImageData()
    expect([width, height]).toEqual([32, 16])
    const shown = mode.startsWith('visible') || mode === 'inline leaf'
    expect(
      data.every((v, i) => {
        const red = shown && (i / 4) % width < 16
        return v === (i % 4 === 2 || (red && i % 4 === 1) ? 0 : 255)
      }),
    ).toBe(true)
  } finally {
    snapshot.dispose()
    renderer.dispose()
  }
})

test.each([
  'gradient behind',
  'rounded corner',
  'scrollbars',
  'sibling',
  'overlay',
  'mixed visibility',
  'inline margin',
  'text',
  'named use',
  'shared filter',
  'wrapper',
  'inline style',
  'style option',
  'visibility attribute',
  'authored rule',
  'missing target',
  'foreign content',
  'marker',
])('keeps the standalone SVG icon guard for %s', async (mode) => {
  const doc = attach(document.createElement('iframe')).contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:16px;height:16px;background:lime'
  if (mode === 'rounded corner') root.style.borderRadius = '4px'
  if (mode === 'scrollbars') root.style.overflow = 'scroll'
  if (mode === 'inline margin') root.style.marginLeft = '-2px'
  if (mode === 'authored rule')
    doc.head.appendChild(doc.createElement('style')).textContent =
      'rect { visibility: visible }'
  const shape = '<rect width="16" height="16"/>'
  let child = shape
  if (mode === 'inline style') child = '<rect style="visibility:visible"/>'
  if (mode === 'visibility attribute') child = '<rect visibility="visible"/>'
  if (mode === 'marker') child = '<path d="M0 0H8" marker-end="url(#m)"/>'
  let other = ''
  if (mode === 'mixed visibility') other = '<use href="#icon" x="16"/>'
  if (mode === 'missing target') other = '<use href="#absent"/>'
  if (mode === 'shared filter')
    other = '<defs><filter id="f"><feImage href="#icon"/></filter></defs>'
  if (mode === 'overlay') other = shape
  if (mode === 'foreign content') other = '<foreignObject/>'
  if (mode === 'gradient behind')
    other =
      '<defs><linearGradient id="g"><stop stop-color="lime"/></linearGradient></defs>' +
      '<rect width="16" height="16" fill="url(#g)"/>'
  const name = mode === 'named use' ? 'id="u"' : ''
  const svg =
    '<svg width="16" height="16" style="display:block">' +
    '<defs><g id="icon">' +
    child +
    '</g></defs>' +
    other +
    '<use href="#icon" fill="lime" visibility="hidden" ' +
    name +
    '/></svg>'
  root.innerHTML = mode === 'wrapper' ? '<div>' + svg + '</div>' : svg
  if (mode === 'sibling') root.appendChild(doc.createElement('div'))
  if (mode === 'text') root.append('hello')
  const xml = decodeURIComponent(
    await toSvg(root, {
      skipFonts: true,
      style: mode === 'style option' ? { opacity: '0.5' } : undefined,
    }),
  )
  const copy = new DOMParser().parseFromString(
    xml.slice(xml.indexOf('<')),
    'image/svg+xml',
  )
  expect(copy.querySelector<SVGGElement>('#icon')?.style.visibility).toBe(
    'visible',
  )
})

test('a standalone SVG icon keeps the viewport when the source is removed', async () => {
  const frame = attach(document.createElement('iframe'))
  const root = frame.contentDocument!.body
  root.innerHTML =
    '<svg width="16" height="16" style="display:block">' +
    '<defs><g id="icon"><rect width="16" height="16"/></g></defs>' +
    '<use href="#icon" visibility="hidden"/></svg>'
  const icon = root.querySelector('svg')!
  const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
  const snapshot = await renderer.capture(icon)
  try {
    frame.remove()
    const result = await snapshot.toImageData()
    expect([result.width, result.height]).toEqual([16, 16])
    expect(result.data.every((value) => value === 0)).toBe(true)
  } finally {
    snapshot.dispose()
    renderer.dispose()
  }
})

test('cloning a standalone SVG icon preserves hidden visibility without renderer defaults', async () => {
  const doc = attach(document.createElement('iframe')).contentDocument!
  const root = doc.body.appendChild(doc.createElement('div'))
  root.style.cssText = 'width:16px;height:16px;--margin-hint:1px'
  root.innerHTML =
    '<svg width="16" height="16" style="display:block">' +
    '<defs><g id="icon"><rect width="16" height="16"/></g></defs>' +
    '<use href="#icon" visibility="hidden"/></svg>'
  const task = new CaptureTask({})
  try {
    const copy = await cloneNode(root, task.options, true)
    expect(copy?.querySelector('use')?.style.visibility).toBe('hidden')
    expect(copy?.querySelector('g')?.style.visibility).toBe('')
    expect(copy?.querySelector('rect')?.style.visibility).toBe('')
  } finally {
    task.dispose()
  }
})

test.each(['image', 'feImage'])(
  'a foreign xlink prefix on %s does not request or draw an image',
  async (tag) => {
    const root = attach(document.createElement('div'))
    root.style.cssText = 'width:20px;height:20px;background:lime'
    const other = 'urn:app:other'
    const url = URL.createObjectURL(new Blob(['metadata']))
    URL.revokeObjectURL(url)
    const payload = `<${tag} width="20" height="20" xlink:href="${url}"/>`
    const content =
      tag === 'image'
        ? payload
        : `<defs><filter id="fx">${payload}</filter></defs><rect width="20" height="20" filter="url(#fx)"/>`
    const original = new DOMParser().parseFromString(
      `<svg xmlns="${namespace}" xmlns:xlink="${other}" width="20" height="20">${content}</svg>`,
      'image/svg+xml',
    )
    root.append(document.importNode(original.documentElement, true))
    const requests: string[] = []
    const renderer = createRenderer({
      skipFonts: true,
      pixelRatio: 1,
      resources: {
        resolve({ url }) {
          requests.push(url)
          return undefined
        },
      },
    })
    try {
      const capture = await renderer.capture(root)
      try {
        expect(requests).toEqual([])
        const image = await capture.toImageData()
        expect(imagePixel(image)).toEqual([0, 255, 0, 255])
        const svg = await capture.toSvg()
        const doc = new DOMParser().parseFromString(
          decodeURIComponent(svg.split(',')[1]),
          'image/svg+xml',
        )
        const copy = doc.querySelector(tag)!
        expect(copy.getAttributeNS(other, 'href')).toBe(url)
        expect(copy.getAttributeNS(null, 'href')).toBeNull()
      } finally {
        capture.dispose()
      }
    } finally {
      renderer.dispose()
    }
  },
)

test.each(['href', 'xlink:href'])(
  'a namespaced attribute spelled %s cannot override the active use target',
  async (name) => {
    const { root, use } = scene('#unused')
    const origin = document.createElementNS(namespace, 'rect')
    origin.setAttribute('id', 'actual')
    origin.setAttribute('width', '20')
    origin.setAttribute('height', '20')
    origin.setAttribute('fill', 'blue')
    const defs = document.createElementNS(namespace, 'defs')
    defs.append(origin)
    use.before(defs)
    use.removeAttribute('href')
    use.setAttributeNS('urn:meta', name, '#unrelated')
    if (name === 'href') {
      use.setAttributeNS('http://www.w3.org/1999/xlink', 'real:href', '#actual')
    } else {
      use.setAttribute('href', '#actual')
    }
    const svg = await toSvg(root, { skipFonts: true })
    const doc = new DOMParser().parseFromString(
      decodeURIComponent(svg.split(',')[1]),
      'image/svg+xml',
    )
    const copy = doc.querySelector('use')!
    expect(copy.getAttributeNS(null, 'href')).toBe('#actual')
    expect(copy.getAttributeNS('urn:meta', 'href')).toBe('#unrelated')
    expect(use.getAttributeNS('urn:meta', 'href')).toBe('#unrelated')
  },
)

test('ordinary SVG images keep the short circuit for an explicit href', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:20px;height:20px'
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')!
  context.fillStyle = 'blue'
  context.fillRect(0, 0, canvas.width, canvas.height)
  root.innerHTML =
    `<svg width="20" height="20"><image width="20" height="20" href="${canvas.toDataURL()}"/></svg>`
  const unexpected = () => {
    throw new Error('unexpected namespaced image method')
  }
  Object.defineProperty(root.querySelector('image')!, 'getAttributeNS', {
    get: unexpected,
  })
  const image = await toImageData(root, {
    skipFonts: true,
    pixelRatio: 1,
    onClone({ root: copy }) {
      Object.defineProperty(copy.querySelector('image')!, 'setAttributeNS', {
        get: unexpected,
      })
    },
  })
  expect(imagePixel(image)).toEqual([0, 0, 255, 255])
})

test('cloning without a capture task preserves paint template references', async () => {
  const root = attach(document.createElement('div'))
  root.innerHTML =
    '<svg><defs><linearGradient id="tile" class="source"/>' +
    '<linearGradient id="paint" href="#tile"/></defs></svg>'
  const copy = await cloneNode(root, { skipFonts: true }, true)
  const href = copy!.querySelector('#paint')!.getAttribute('href')!
  expect(href).toMatch(/^#.+/)
  expect(copy!.querySelector(href)!.classList.contains('source')).toBe(true)
  expect(root.querySelector('#paint')!.getAttribute('href')).toBe('#tile')
})

test.each(['linearGradient', 'radialGradient', 'pattern'])(
  'missing paint templates stay unresolved across shadow boundaries for %s',
  async (name) => {
    const pattern = name === 'pattern'
    const attributes = pattern
      ? ' width="16" height="16" patternUnits="userSpaceOnUse"'
      : ''
    const red = pattern
      ? '<rect width="16" height="16" fill="red"/>'
      : '<stop stop-color="red"/><stop offset="1" stop-color="red"/>'
    const template =
      '<svg width="0" height="0" style="display:block"><defs>' +
      `<${name} id="tile"${attributes}>${red}</${name}>` +
      '</defs></svg>'
    const href = name === 'radialGradient' ? 'xlink:href' : 'href'
    const visible =
      '<svg width="16" height="16" style="display:block"><defs>' +
      `<${name} id="paint" class="alias" ${href}="#tile"${attributes}/>` +
      '</defs><rect width="16" height="16" fill="url(#paint) lime"/></svg>'
    const root = attach(document.createElement('div'))
    root.style.cssText = 'width:16px;height:16px;background:white'
    const shadow = root
      .appendChild(document.createElement('div'))
      .attachShadow({ mode: 'open' })
    const inside = name !== 'radialGradient'
    shadow.innerHTML = inside ? visible : template
    root.insertAdjacentHTML('beforeend', inside ? template : visible)
    const before = [root.innerHTML, shadow.innerHTML]
    const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
    const capture = await renderer.capture(root)
    try {
      expect([root.innerHTML, shadow.innerHTML]).toEqual(before)
      root.remove()
      const image = await capture.toImageData()
      const expected = pattern ? [0, 255, 0, 255] : [255, 255, 255, 255]
      expect([image.width, image.height]).toEqual([16, 16])
      expect(image.data.every((v, i) => v === expected[i % 4])).toBe(true)
      const source = decodeURIComponent(await capture.toSvg())
      const doc = new DOMParser().parseFromString(
        source.slice(source.indexOf('<')),
        'image/svg+xml',
      )
      const ref = doc.querySelector('.alias')!.getAttribute(href)!
      expect(ref).toMatch(/^#.+/)
      expect(doc.getElementById(ref.slice(1))).toBeNull()
      expect(doc.getElementById('tile')).not.toBeNull()
    } finally {
      capture.dispose()
      renderer.dispose()
    }
  },
)

test.each(['template', 'reference'])(
  'preserves a cloned gradient when its %s changes trees',
  async (part) => {
    const root = attach(document.createElement('div'))
    root.style.cssText = 'width:16px;height:16px;background:white'
    root.innerHTML =
      '<svg width="16" height="16" style="display:block"><defs>' +
      '<linearGradient id="tile"><stop stop-color="lime"/></linearGradient>' +
      '<linearGradient id="paint" href="#tile"/></defs>' +
      '<rect width="16" height="16" fill="url(#paint) blue"/></svg>'
    const other = attach(document.createElement('div')).attachShadow({
      mode: 'open',
    })
    const moved = root.querySelector(part === 'template' ? '#tile' : '#paint')!
    const options = { pixelRatio: 1, skipFonts: true }
    // WebKit can vary within a solid gradient. Compare every channel
    // against an independent capture with the original tree intact.
    const control = await toImageData(root, options)
    expect(control.data.some((v, i) => i % 4 === 0 && v === 0)).toBe(true)
    expect(control.data.some((v, i) => i % 4 === 1 && v === 255)).toBe(true)
    const image = await toImageData(root, {
      ...options,
      onEvent(event) {
        if (event.type === 'stage' && event.stage === 'resources')
          other.appendChild(moved)
      },
    })
    expect(moved.getRootNode()).toBe(other)
    expect([image.width, image.height]).toEqual([16, 16])
    expect(image.data).toEqual(control.data)
  },
)
