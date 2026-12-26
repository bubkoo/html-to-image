import { expect, test } from 'vitest'
import { toImageData, toSvg } from '../../src'

const options = { skipFonts: true, pixelRatio: 1 }

async function parse(root: HTMLElement) {
  const data = await toSvg(root, options)
  const xml = decodeURIComponent(data.slice(data.indexOf(',') + 1))
  const svg = new DOMParser().parseFromString(xml, 'image/svg+xml')
  expect(svg.querySelector('parsererror')).toBeNull()
  return svg
}

test.each([':class', '@click', '[class.live]', 'x-bind:class', 'x:a:b'])(
  'captures HTML with the directive attribute %s',
  async (name) => {
    const container = document.createElement('div')
    container.innerHTML = `<div ${name}="active"><i ${name}="active"></i></div>`
    const root = container.firstElementChild as HTMLElement
    root.style.width = '20px'
    const style = document.createElement('style')
    style.textContent = `i[${CSS.escape(name)}="active"] { display:block;width:20px;height:20px;background:red }`
    document.body.append(style, root)
    try {
      const before = root.outerHTML
      const svg = await parse(root)
      expect(svg.querySelector('i')!.hasAttribute(name)).toBe(false)
      const image = await toImageData(root, {
        ...options,
        onClone({ root: copy }) {
          expect(copy.getAttribute(name)).toBe('active')
          expect(copy.firstElementChild!.getAttribute(name)).toBe('active')
        },
      })
      expect([image.width, image.height]).toEqual([20, 20])
      expect(Array.from(image.data.slice(0, 4))).toEqual([255, 0, 0, 255])
      expect(root.outerHTML).toBe(before)
    } finally {
      root.remove()
      style.remove()
    }
  },
)

test('keeps valid attributes, namespace declarations and values intact', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'width:20px;height:20px'
  root.innerHTML = `<div xmlns:app="urn:app"><span app:state="ok" xml:lang="en"
    aria-label="@click" data-状态="x:attr" title=":class"></span></div>
    <svg><use @click="go" xlink:href="#shape"></use><rect id="shape" width="8" height="8"/></svg>`
  root.setAttributeNS('urn:other', 'other:state', 'ready')
  document.body.append(root)
  try {
    const svg = await parse(root)
    const span = svg.querySelector('span')!
    expect(span.getAttributeNS('urn:app', 'state')).toBe('ok')
    expect(
      span.getAttributeNS('http://www.w3.org/XML/1998/namespace', 'lang'),
    ).toBe('en')
    expect(span.getAttribute('aria-label')).toBe('@click')
    expect(span.getAttribute('data-状态')).toBe('x:attr')
    expect(span.getAttribute('title')).toBe(':class')
    expect(svg.querySelector('div')!.getAttributeNS('urn:other', 'state')).toBe(
      'ready',
    )
    expect(
      svg
        .querySelector('use')!
        .getAttributeNS('http://www.w3.org/1999/xlink', 'href'),
    ).toBe('#shape')
  } finally {
    root.remove()
  }
})

test('resolves prefixes in the final snapshot without leaking between siblings', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'width:20px;height:20px'
  root.innerHTML = `<div><b app:flag="bound"></b></div>
    <form app:flag="unbound"><input name="getAttributeNames"><input name="removeAttributeNS"><input name="namespaceURI"></form>`
  document.body.append(root)
  try {
    const source = await toSvg(root, {
      ...options,
      onClone({ root: copy }) {
        copy.firstElementChild!.setAttributeNS(
          'http://www.w3.org/2000/xmlns/',
          'xmlns:app',
          'urn:local',
        )
        copy.insertAdjacentHTML('beforeend', '<span @click="late"></span>')
      },
    })
    const xml = decodeURIComponent(source.slice(source.indexOf(',') + 1))
    const svg = new DOMParser().parseFromString(xml, 'image/svg+xml')
    expect(svg.querySelector('parsererror')).toBeNull()
    expect(svg.querySelector('b')!.getAttributeNS('urn:local', 'flag')).toBe(
      'bound',
    )
    expect(svg.querySelector('form')!.hasAttribute('app:flag')).toBe(false)
    expect(svg.querySelector('span')!.hasAttribute('@click')).toBe(false)
  } finally {
    root.remove()
  }
})
