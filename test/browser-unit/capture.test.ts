import { afterEach, expect, test, vi } from 'vitest'
import { createRenderer, toBlob, toCanvas, toImageData, toJpeg, toSvg } from '../../src'

import { setJpegDpi } from '../../src/jpeg-dpi'

const nodes: Element[] = []

function attach<T extends HTMLElement>(node: T): T {
  document.body.append(node)
  nodes.push(node)
  return node
}

function pixel(image: ImageData, x: number, y: number) {
  const offset = 4 * (y * image.width + x)
  return Array.from(image.data.slice(offset, offset + 4))
}

afterEach(() => {
  nodes.splice(0).forEach((node) => node.remove())
})

test('a nested scroller exports its visible viewport without moving the source', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'width:40px;height:40px;padding:0;margin:0'
  const panel = document.createElement('div')
  panel.style.cssText =
    'width:40px;height:40px;overflow:auto;padding:0;margin:0'
  panel.innerHTML =
    '<div style="height:40px;background:red"></div>' +
    '<div style="height:40px;background:green"></div>'
  root.append(panel)
  attach(root)
  panel.scrollTop = 40

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 20, 20)).toEqual([0, 128, 0, 255])
  expect(panel.scrollTop).toBe(40)
})

test('Issue #594 standalone panel keeps rows 5–8 in a 2x canvas', async () => {
  const scene = attach(document.createElement('div'))
  scene.style.cssText =
    'width:430px;height:320px;box-sizing:border-box;padding:18px;border:1px solid #aaa;background:white;font:18px Arial,sans-serif'
  const label = document.createElement('strong')
  label.textContent = 'Example list panel'
  const description = document.createElement('p')
  description.textContent = 'Scrolled down to rows 5–8'
  const panel = document.createElement('div')
  panel.style.cssText = 'height:200px;overflow:auto;border:2px solid #526787'
  for (let index = 0; index < 8; index += 1) {
    const row = document.createElement('div')
    row.style.cssText = `height:50px;box-sizing:border-box;padding:15px;background:${
      index < 4 ? '#ffdfdf' : '#d8f5df'
    }`
    row.textContent = `Row ${index + 1}`
    panel.append(row)
  }
  scene.append(label, description, panel)
  panel.scrollTop = 200
  const sceneRect = scene.getBoundingClientRect()
  const panelRect = panel.getBoundingClientRect()
  const x = Math.round((panelRect.left - sceneRect.left + 200) * 2)
  const y = Math.round((panelRect.top - sceneRect.top + 25) * 2)

  const canvas = await toCanvas(scene, { pixelRatio: 2, skipFonts: true })
  expect([canvas.width, canvas.height]).toEqual([860, 640])
  expect(
    Array.from(canvas.getContext('2d')!.getImageData(x, y, 1, 1).data),
  ).toEqual([216, 245, 223, 255])
  expect(panel.scrollTop).toBe(200)
})

test('two nested scrollers preserve their combined visible viewport', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:40px;height:40px;padding:0;margin:0'
  const outer = document.createElement('div')
  outer.style.cssText = 'width:40px;height:40px;overflow:auto'
  const top = document.createElement('div')
  top.style.cssText = 'width:40px;height:40px;background:red'
  const inner = document.createElement('div')
  inner.style.cssText = 'width:40px;height:40px;overflow:auto'
  const blue = document.createElement('div')
  blue.style.cssText = 'width:40px;height:40px;background:blue'
  const green = document.createElement('div')
  green.style.cssText = 'width:40px;height:40px;background:green'
  inner.append(blue, green)
  outer.append(top, inner)
  root.append(outer)
  outer.scrollTop = 40
  inner.scrollTop = 40

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 20, 20)).toEqual([0, 128, 0, 255])
  expect([outer.scrollTop, inner.scrollTop]).toEqual([40, 40])
})

test('a sticky header stays visible while scrolled content advances', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:40px;height:40px;padding:0;margin:0'
  const panel = document.createElement('div')
  panel.style.cssText = 'width:40px;height:40px;overflow:auto'
  const header = document.createElement('div')
  header.style.cssText =
    'position:sticky;top:0;width:40px;height:10px;background:red'
  const first = document.createElement('div')
  first.style.cssText = 'width:40px;height:40px;background:blue'
  const second = document.createElement('div')
  second.style.cssText = 'width:40px;height:40px;background:green'
  panel.append(header, first, second)
  root.append(panel)
  panel.scrollTop = 40
  expect(Math.round(header.getBoundingClientRect().top)).toBe(
    Math.round(panel.getBoundingClientRect().top),
  )

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 20, 5)).toEqual([255, 0, 0, 255])
  expect(pixel(image, 20, 20)).toEqual([0, 128, 0, 255])
  expect(panel.scrollTop).toBe(40)
})

test.each([0, 8])(
  'a sticky child after a spacer keeps its %ipx top offset',
  async (top) => {
    const root = attach(document.createElement('div'))
    root.style.cssText = 'width:40px;height:40px;overflow:hidden'
    const panel = document.createElement('div')
    panel.style.cssText = 'width:40px;height:40px;overflow:auto'
    const spacer = document.createElement('div')
    spacer.style.cssText = 'width:40px;height:40px;background:blue'
    const header = document.createElement('div')
    header.style.cssText = `position:sticky;top:${top}px;width:40px;height:10px;background:red`
    const content = document.createElement('div')
    content.style.cssText = 'width:40px;height:80px;background:green'
    panel.append(spacer, header, content)
    root.append(panel)
    panel.scrollTop = 50
    expect(Math.round(header.getBoundingClientRect().top)).toBe(
      Math.round(panel.getBoundingClientRect().top) + top,
    )

    const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
    expect(pixel(image, 20, top + 5)).toEqual([255, 0, 0, 255])
    expect(pixel(image, 20, 20)).toEqual([0, 128, 0, 255])
    expect(panel.scrollTop).toBe(50)
  },
)

test.each(['first', 'last'])(
  'a %s container-fixed child scrolls while a later sticky header stays visible',
  async (placement) => {
    const root = attach(document.createElement('div'))
    root.style.cssText = 'width:40px;height:40px;overflow:hidden'
    const panel = document.createElement('div')
    panel.style.cssText =
      'width:40px;height:40px;overflow:auto;transform:translate(0,0)'
    const spacer = document.createElement('div')
    spacer.style.cssText = 'width:40px;height:40px;background:blue'
    const header = document.createElement('div')
    header.style.cssText =
      'position:sticky;top:8px;width:40px;height:10px;background:red'
    const content = document.createElement('div')
    content.style.cssText = 'width:40px;height:80px;background:green'
    const fixed = document.createElement('div')
    fixed.style.cssText =
      'position:fixed;top:0;left:0;width:40px;height:4px;background:blue'
    const hidden = document.createElement('div')
    hidden.style.display = 'none'
    if (placement === 'first')
      panel.append(hidden, fixed, spacer, header, content)
    else panel.append(spacer, header, content, fixed)
    root.append(panel)
    panel.scrollTop = 50

    const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
    expect(pixel(image, 20, 2)).toEqual([0, 128, 0, 255])
    expect(pixel(image, 20, 13)).toEqual([255, 0, 0, 255])
    expect(pixel(image, 20, 20)).toEqual([0, 128, 0, 255])
    expect(panel.scrollTop).toBe(50)
    expect(fixed.style.transform).toBe('')
  },
)

test('an RTL horizontal scroller keeps its negative visible offset', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:40px;height:40px;overflow:hidden'
  const panel = document.createElement('div')
  panel.style.cssText =
    'width:40px;height:40px;overflow:auto;display:flex;direction:rtl'
  ;['red', 'green'].forEach((color) => {
    const child = document.createElement('div')
    child.style.cssText = `width:40px;height:40px;flex:none;background:${color}`
    panel.append(child)
  })
  root.append(panel)
  panel.scrollLeft = -40

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 20, 20)).toEqual([0, 128, 0, 255])
  expect(panel.scrollLeft).toBe(-40)
})

test('a fixed child stays visible while normal scrolled content advances', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:40px;height:40px;overflow:hidden'
  const panel = document.createElement('div')
  panel.style.cssText = 'width:40px;height:40px;overflow:auto'
  const fixed = document.createElement('div')
  fixed.style.cssText =
    'position:fixed;top:0;left:0;width:40px;height:8px;background:blue'
  const first = document.createElement('div')
  first.style.cssText = 'width:40px;height:40px;background:red'
  const second = document.createElement('div')
  second.style.cssText = 'width:40px;height:40px;background:green'
  panel.append(fixed, first, second)
  root.append(panel)
  panel.scrollTop = 40

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 20, 4)).toEqual([0, 0, 255, 255])
  expect(pixel(image, 20, 20)).toEqual([0, 128, 0, 255])
  expect(panel.scrollTop).toBe(40)
  expect(fixed.style.transform).toBe('')

  fixed.style.zIndex = '2'
  const explicitLayer = await toImageData(root, {
    pixelRatio: 1,
    skipFonts: true,
  })
  expect(pixel(explicitLayer, 20, 4)).toEqual([0, 0, 255, 255])
  expect(pixel(explicitLayer, 20, 20)).toEqual([0, 128, 0, 255])
  expect(fixed.style.zIndex).toBe('2')
})

test('a fixed child can remain visible outside its scroller viewport', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:40px;height:80px;background:white'
  const panel = document.createElement('div')
  panel.style.cssText = 'width:40px;height:40px;overflow:auto'
  const fixed = document.createElement('div')
  fixed.style.cssText =
    'position:fixed;top:50px;left:0;width:40px;height:8px;background:blue'
  const first = document.createElement('div')
  first.style.cssText = 'width:40px;height:40px;background:red'
  const second = document.createElement('div')
  second.style.cssText = 'width:40px;height:40px;background:green'
  panel.append(fixed, first, second)
  root.append(panel)
  panel.scrollTop = 40

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 20, 20)).toEqual([0, 128, 0, 255])
  expect(pixel(image, 20, 54)).toEqual([0, 0, 255, 255])
  expect(panel.scrollTop).toBe(40)
})

test('SVG foreignObject children are individually filterable', async () => {
  const root = attach(document.createElement('div'))
  root.innerHTML =
    '<svg width="16" height="12">' +
    '<foreignObject class="keep" width="8" height="12"><div xmlns="http://www.w3.org/1999/xhtml">visible</div></foreignObject>' +
    '<foreignObject class="omit" x="8" width="8" height="12"><div xmlns="http://www.w3.org/1999/xhtml">secret</div></foreignObject>' +
    '</svg>'

  const dataURL = await toSvg(root, {
    skipFonts: true,
    filter: (node) => !node.classList?.contains('omit'),
  })
  const source = await fetch(dataURL).then((response) => response.text())
  const svg = new DOMParser().parseFromString(source, 'image/svg+xml')
  expect(svg.querySelectorAll('foreignObject.keep')).toHaveLength(1)
  expect(svg.querySelector('foreignObject.omit')).toBeNull()
  expect(svg.documentElement.textContent).toContain('visible')
  expect(svg.documentElement.textContent).not.toContain('secret')
})

test('a custom element with an open shadow root renders its content', async () => {
  const tag = 'html-to-image-browser-shadow'
  if (!customElements.get(tag)) {
    customElements.define(
      tag,
      class extends HTMLElement {
        constructor() {
          super()
          this.attachShadow({ mode: 'open' })
        }
      },
    )
  }
  const host = attach(document.createElement(tag))
  host.style.cssText = 'display:block;width:40px;height:20px'
  host.shadowRoot!.innerHTML =
    '<div style="width:40px;height:20px;background:rgb(0,128,0)">shadow content</div>'

  const image = await toImageData(host, { pixelRatio: 1, skipFonts: true })
  expect([image.width, image.height]).toEqual([40, 20])
  expect(pixel(image, 38, 18)).toEqual([0, 128, 0, 255])
  expect(host.shadowRoot!.textContent).toContain('shadow content')
})

test('a shadow slot renders fallback content until a node is assigned', async () => {
  const host = attach(document.createElement('div'))
  host.style.cssText = 'display:block;width:40px;height:20px'
  const shadow = host.attachShadow({ mode: 'open' })
  shadow.innerHTML =
    '<slot><div id="fallback" style="width:40px;height:20px;background:green;font:10px/12px sans-serif">fallback</div></slot>'

  const fallback = await toImageData(host, {
    pixelRatio: 1,
    skipFonts: true,
  })
  // Sample the background below the text, away from the fallback glyphs.
  expect(pixel(fallback, 20, 18)).toEqual([0, 128, 0, 255])

  const assigned = document.createElement('div')
  assigned.id = 'assigned'
  assigned.style.cssText = 'width:40px;height:20px;background:red'
  host.append(assigned)
  const assignedSvg = await fetch(await toSvg(host, { skipFonts: true })).then(
    (response) => response.text(),
  )
  expect(assignedSvg).toContain('id="assigned"')
  expect(assignedSvg).not.toContain('id="fallback"')
  const output = await toImageData(host, { pixelRatio: 1, skipFonts: true })
  expect(pixel(output, 20, 10)).toEqual([255, 0, 0, 255])
  expect(shadow.querySelector('#fallback')).not.toBeNull()
})

test('a same-origin iframe renders one copy of its body across browsers', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:40px;height:20px'
  const frame = document.createElement('iframe')
  frame.style.cssText = 'display:block;width:40px;height:20px;border:0'
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  frame.srcdoc =
    '<style>body{margin:0}</style>' +
    '<div id="frame-content" style="width:40px;height:20px;background:green"></div>'
  root.append(frame)
  await loaded

  const svgUrl = await toSvg(root, { skipFonts: true })
  const svgText = await fetch(svgUrl).then((response) => response.text())
  expect(
    new DOMParser()
      .parseFromString(svgText, 'image/svg+xml')
      .querySelectorAll('#frame-content'),
  ).toHaveLength(1)
  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 20, 10)).toEqual([0, 128, 0, 255])
  expect(
    frame.contentDocument?.body.querySelectorAll('#frame-content'),
  ).toHaveLength(1)
})

test('a scrolled same-origin iframe exports its visible viewport', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:40px;height:20px'
  const frame = document.createElement('iframe')
  frame.style.cssText = 'display:block;width:40px;height:20px;border:0'
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  frame.srcdoc =
    '<style>html,body{margin:0}</style>' +
    '<div style="width:40px;height:20px;background:red"></div>' +
    '<div style="width:40px;height:20px;background:green"></div>'
  root.append(frame)
  await loaded
  frame.contentWindow!.scrollTo(0, 20)
  expect(frame.contentWindow!.scrollY).toBe(20)

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 20, 10)).toEqual([0, 128, 0, 255])
  expect(frame.contentWindow!.scrollY).toBe(20)
})

test('a horizontally scrolled iframe preserves its body layout', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:40px;height:20px'
  const frame = document.createElement('iframe')
  frame.style.cssText = 'display:block;width:40px;height:20px;border:0'
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  frame.srcdoc =
    '<style>html,body{margin:0}body{width:80px;display:flex}</style>' +
    '<div style="width:40px;height:20px;flex:none;background:red"></div>' +
    '<div style="width:40px;height:20px;flex:none;background:green"></div>'
  root.append(frame)
  await loaded
  frame.contentWindow!.scrollTo(40, 0)
  expect(frame.contentWindow!.scrollX).toBe(40)

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 20, 10)).toEqual([0, 128, 0, 255])
  expect(frame.contentWindow!.scrollX).toBe(40)
})

test('a fixed child in a scrolled iframe stays over visible content', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:60px;height:40px;display:flex'
  const spacer = document.createElement('div')
  spacer.style.cssText = 'width:20px;height:40px;flex:none'
  const frame = document.createElement('iframe')
  frame.style.cssText =
    'display:block;width:40px;height:40px;border:0;flex:none'
  const loaded = new Promise<void>((resolve) => {
    frame.onload = () => resolve()
  })
  frame.srcdoc =
    '<style>html,body{margin:0}</style>' +
    '<div style="position:fixed;top:0;left:0;width:40px;height:8px;background:blue"></div>' +
    '<div style="width:40px;height:40px;background:red"></div>' +
    '<div style="width:40px;height:40px;background:green"></div>'
  root.append(spacer, frame)
  await loaded
  frame.contentWindow!.scrollTo(0, 40)
  expect(frame.contentWindow!.scrollY).toBe(40)

  const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
  expect(pixel(image, 10, 4)).toEqual([0, 0, 0, 0])
  expect(pixel(image, 40, 4)).toEqual([0, 0, 255, 255])
  expect(pixel(image, 40, 20)).toEqual([0, 128, 0, 255])
  expect(frame.contentWindow!.scrollY).toBe(40)

  frame.style.transform = 'translateX(2px)'
  const transformed = await toImageData(root, {
    pixelRatio: 1,
    skipFonts: true,
  })
  expect(pixel(transformed, 42, 4)).toEqual([0, 0, 255, 255])
  expect(pixel(transformed, 42, 20)).toEqual([0, 128, 0, 255])
  expect(frame.style.transform).toBe('translateX(2px)')
})

test('duplicate Content-Type values still embed image and CSS resources', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:40px;height:20px;display:flex'
  const image = document.createElement('img')
  image.src = 'asset:foreground'
  image.width = 20
  image.height = 20
  const background = document.createElement('div')
  background.style.cssText =
    'width:20px;height:20px;background-image:url(asset:background)'
  root.append(image, background)

  const output = await toImageData(root, {
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve: ({ url }) =>
        new Blob(
          [
            `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="${
              url.endsWith('foreground') ? 'red' : 'green'
            }"/></svg>`,
          ],
          { type: 'image/svg+xml, image/svg+xml' },
        ),
    },
  })
  expect(pixel(output, 10, 10)).toEqual([255, 0, 0, 255])
  expect(pixel(output, 30, 10)).toEqual([0, 128, 0, 255])
  expect(image.src).toBe('asset:foreground')
  expect(background.style.backgroundImage).toContain('asset:background')
})

test.each([null, ''])(
  'an image without a source URL keeps its styled box (src: %s)',
  async (src) => {
    const root = attach(document.createElement('div'))
    root.style.cssText = 'width:60px;height:40px;background:red'
    const image = document.createElement('img')
    image.alt = ''
    image.style.cssText =
      'display:block;width:40px;height:40px;background:green'
    if (src !== null) image.setAttribute('src', src)
    root.append(image)
    const requests: string[] = []
    const output = await toImageData(root, {
      pixelRatio: 1,
      skipFonts: true,
      resources: {
        resolve({ url }) {
          requests.push(url)
          return undefined
        },
      },
    })
    expect(requests).toEqual([])
    expect(pixel(output, 34, 34)).toEqual([0, 128, 0, 255])
    expect(pixel(output, 50, 34)).toEqual([255, 0, 0, 255])
    expect(image.getAttribute('src')).toBe(src)
  },
)

test('a failed image request uses the configured placeholder without changing the source', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:20px;height:20px'
  const image = document.createElement('img')
  image.width = 20
  image.height = 20
  image.src = '/base/test/resources/missing-for-placeholder.png'
  root.append(image)
  const placeholder = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="red"/></svg>',
  )}`

  const output = await toImageData(root, {
    pixelRatio: 1,
    skipFonts: true,
    imagePlaceholder: placeholder,
  })
  expect(pixel(output, 10, 10)).toEqual([255, 0, 0, 255])
  expect(image.getAttribute('src')).toBe(
    '/base/test/resources/missing-for-placeholder.png',
  )
})

test('per-node clone callback changes output pixels but leaves the source alone', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:40px;height:20px;background:red'
  const image = await toImageData(root, {
    pixelRatio: 1,
    skipFonts: true,
    onCloneNode: (original, copy) => {
      if (original === root) (copy as HTMLElement).style.background = 'green'
    },
  })
  expect(pixel(image, 20, 10)).toEqual([0, 128, 0, 255])
  expect(root.style.background).toBe('red')
})

test('large clones let browser tasks run between copied nodes', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:4px;height:300px'
  for (let i = 0; i < 300; i += 1) {
    const child = document.createElement('div')
    child.style.cssText = 'width:4px;height:1px;background:green'
    root.append(child)
  }

  let timerFired = false
  let timerStarted = false
  let observedDuringClone = false
  const dataURL = await toSvg(root, {
    skipFonts: true,
    onCloneNode: (original) => {
      if (original === root.firstElementChild && !timerStarted) {
        timerStarted = true
        setTimeout(() => {
          timerFired = true
        }, 0)
      } else if (timerStarted && timerFired) {
        observedDuringClone = true
      }
    },
  })

  expect(timerStarted).toBe(true)
  expect(observedDuringClone).toBe(true)
  const svg = new DOMParser().parseFromString(
    await fetch(dataURL).then((response) => response.text()),
    'image/svg+xml',
  )
  expect(svg.querySelectorAll('div')).toHaveLength(301)
  expect(root.children).toHaveLength(300)
})

test('clone time slice rejects invalid values', async () => {
  const root = attach(document.createElement('div'))
  await expect(toSvg(root, { cloneTimeSliceMs: -1 })).rejects.toThrow(
    /cloneTimeSliceMs/,
  )
  await expect(toSvg(root, { cloneTimeSliceMs: Infinity })).rejects.toThrow(
    /cloneTimeSliceMs/,
  )
})

test('clone time slicing can be disabled for a stable source', async () => {
  const root = attach(document.createElement('div'))
  for (let i = 0; i < 300; i += 1) {
    root.append(document.createElement('div'))
  }

  let timerFired = false
  let observedDuringClone = false
  await toSvg(root, {
    skipFonts: true,
    cloneTimeSliceMs: 0,
    onCloneNode: (original) => {
      if (original === root.firstElementChild) {
        setTimeout(() => {
          timerFired = true
        }, 0)
      } else if (timerFired) {
        observedDuringClone = true
      }
    },
  })

  expect(observedDuringClone).toBe(false)
  expect(root.children).toHaveLength(300)
})

test.each([16, 0])(
  'resource preparation respects cloneTimeSliceMs=%i before serialization',
  async (cloneTimeSliceMs) => {
    const root = attach(document.createElement('div'))
    root.style.cssText = 'width:20px;height:20px;background:green'
    const controller = new AbortController()
    const reason = new Error('cancel at the resource boundary')
    const nativeMessageChannel = window.MessageChannel
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0)
    vi.stubGlobal(
      'MessageChannel',
      class extends nativeMessageChannel {
        constructor() {
          super()
          this.port1.addEventListener(
            'message',
            () => controller.abort(reason),
            { once: true },
          )
        }
      },
    )
    let serialized = false
    try {
      const snapshot = toSvg(root, {
        cloneTimeSliceMs,
        signal: controller.signal,
        skipFonts: true,
        onEvent(event) {
          if (event.type !== 'stage') return
          if (event.stage === 'resources') clock.mockReturnValue(20)
          if (event.stage === 'serialize') serialized = true
        },
      })
      if (cloneTimeSliceMs) await expect(snapshot).rejects.toBe(reason)
      else await expect(snapshot).resolves.toMatch(/^data:image\/svg\+xml/)
      expect(serialized).toBe(cloneTimeSliceMs === 0)
    } finally {
      clock.mockRestore()
      vi.unstubAllGlobals()
    }
  },
)

test('per-node style selection overrides the global computed-style list', async () => {
  const sheet = document.createElement('style')
  sheet.textContent = '.style-child { background: green; color: blue }'
  document.head.append(sheet)
  nodes.push(sheet)
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:40px;height:20px'
  const child = document.createElement('div')
  child.className = 'style-child'
  child.style.cssText = 'width:40px;height:20px'
  root.append(child)

  const dataURL = await toSvg(root, {
    skipFonts: true,
    includeStyleProperties: ['color'],
    stylePropertiesForNode: (original) =>
      original === child ? ['background-color'] : undefined,
  })
  const source = await fetch(dataURL).then((response) => response.text())
  const svg = new DOMParser().parseFromString(source, 'image/svg+xml')
  const copy = svg.querySelector('.style-child') as HTMLElement
  expect(copy.style.backgroundColor).toBe('rgb(0, 128, 0)')
  expect(copy.style.color).toBe('')
  expect(child.style.backgroundColor).toBe('')
  expect(child.style.color).toBe('')
})

test('sets JPEG print density in blob and data URL exports', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:32px;height:20px;background:#2266aa'
  const options = { pixelRatio: 2, skipFonts: true, quality: 0.9 }

  const original = (await toBlob(root, { ...options, type: 'image/jpeg' }))!
  const jpeg = (await toBlob(root, {
    ...options,
    type: 'image/jpeg',
    jpegDpi: 300,
  }))!
  expect(original.type).toBe('image/jpeg')
  expect(jpeg.type).toBe('image/jpeg')

  const originalBytes = new Uint8Array(await original.arrayBuffer())
  const jpegBytes = new Uint8Array(await jpeg.arrayBuffer())
  expect(String.fromCharCode(...jpegBytes.slice(6, 10))).toBe('JFIF')
  expect(jpegBytes.slice(13, 18)).toEqual(new Uint8Array([1, 1, 44, 1, 44]))
  expect(jpegBytes.slice(18)).toEqual(originalBytes.slice(18))

  const app0End = 4 + new DataView(originalBytes.buffer).getUint16(4)
  const noJfif = new Blob([original.slice(0, 2), original.slice(app0End)], {
    type: 'image/jpeg',
  })
  const withJfif = (await setJpegDpi(noJfif, 300))!
  const inserted = new Uint8Array(await withJfif.arrayBuffer())
  expect(inserted.slice(13, 18)).toEqual(jpegBytes.slice(13, 18))
  expect(inserted.slice(20)).toEqual(originalBytes.slice(app0End))

  const renderer = createRenderer({ ...options, jpegDpi: 300 })
  try {
    const capture = await renderer.capture(root)
    const url = await capture.toJpeg({ jpegDpi: 144 })
    const data = new Uint8Array(await (await fetch(url)).arrayBuffer())
    expect(data.slice(13, 18)).toEqual(new Uint8Array([1, 0, 144, 0, 144]))
    const image = new Image()
    image.src = url
    await image.decode()
    expect([image.naturalWidth, image.naturalHeight]).toEqual([64, 40])
    const png = await capture.toBlob({ type: 'image/png' })
    expect(png?.type).toBe('image/png')
  } finally {
    renderer.dispose()
  }
})

test('rejects an out-of-range JPEG print density', async () => {
  const root = attach(document.createElement('div'))
  root.style.cssText = 'width:12px;height:12px;background:blue'
  await expect(
    toJpeg(root, { pixelRatio: 1, skipFonts: true, jpegDpi: 65536 }),
  ).rejects.toThrow(RangeError)
})
