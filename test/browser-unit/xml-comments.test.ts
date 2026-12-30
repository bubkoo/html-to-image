import { expect, test, vi } from 'vitest'
import { toImageData, toSvg } from '../../src'
import { svgToDataURL } from '../../src/util'

test('HTML comments cannot invalidate the exported SVG', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'width:20px;height:20px;background:red'
  root.append(document.createElement('span'))
  const valid = document.createComment('ordinary comment')
  const invalid = document.createComment('bad -- XML comment')
  root.append(valid, invalid)
  document.body.append(root)

  try {
    const options = { skipFonts: true, pixelRatio: 1 }
    const serialized = await fetch(await toSvg(root, options)).then(
      (response) => response.text(),
    )
    const svg = new DOMParser().parseFromString(serialized, 'image/svg+xml')
    expect(svg.querySelector('parsererror')).toBeNull()
    expect(serialized).not.toContain('<!--')
    const image = await toImageData(root, options)
    expect(Array.from(image.data.slice(0, 4))).toEqual([255, 0, 0, 255])
    expect(root.childNodes[1]).toBe(valid)
    expect(root.childNodes[2]).toBe(invalid)
  } finally {
    root.remove()
  }
})

test.each(['v-if -- end', 'tail-', 'x-\u0001-y', 'x-\u0001'])(
  'a clone hook can insert the HTML comment %j without changing the clone',
  async (data) => {
    const root = document.body.appendChild(document.createElement('div'))
    root.style.cssText = 'width:16px;height:16px;background:lime'
    const comment = document.createComment(data)
    const mutations: MutationRecord[] = []
    const observer = new MutationObserver((items) => mutations.push(...items))
    try {
      const svg = await toSvg(root, {
        skipFonts: true,
        onClone({ root: copy }) {
          copy.append(
            document.createComment('a-b'),
            comment,
            document.createComment('x\u0001y'),
          )
          observer.observe(copy, {
            childList: true,
            subtree: true,
            characterData: true,
          })
        },
      })
      const xml = decodeURIComponent(svg.slice(svg.indexOf(',') + 1))
      const doc = new DOMParser().parseFromString(xml, 'image/svg+xml')
      expect(doc.querySelector('parsererror')).toBeNull()
      expect(xml).toContain('<!--a-b--><!----><!--xy-->')
      expect(comment.data).toBe(data)
      expect(comment.parentNode).not.toBeNull()
      expect([...mutations, ...observer.takeRecords()]).toEqual([])
      expect(root.childNodes).toHaveLength(0)
    } finally {
      observer.disconnect()
      root.remove()
    }
  },
)

test('templates and adjacent comments inserted by a plugin stay in document order', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  root.style.cssText = 'width:16px;height:16px;background:lime'
  try {
    const svg = await toSvg(root, {
      skipFonts: true,
      plugins: [
        {
          name: 'comments',
          transformClone({ root: copy }) {
            const template = document.createElement('template')
            template.content.append(
              document.createComment('bad -- comment'),
              document.createComment('safe'),
            )
            copy.append(
              template,
              document.createComment('end-'),
              document.createComment('after'),
            )
          },
        },
      ],
    })
    const xml = decodeURIComponent(svg.slice(svg.indexOf(',') + 1))
    expect(xml).toContain('<!----><!--safe--></template><!----><!--after-->')
    expect(xml).not.toContain('bad -- comment')
  } finally {
    root.remove()
  }
})

test.each(['processing instruction', 'CDATA', 'comment', 'template'])(
  'leaves ambiguous %s comment boundaries alone',
  async (kind) => {
    const root = document.body.appendChild(document.createElement('div'))
    root.style.cssText = 'width:16px;height:16px;background:lime'
    try {
      let expected = ''
      const svg = await toSvg(root, {
        skipFonts: true,
        onClone({ root: copy }) {
          const data = 'not -- a comment'
          const text = '<!--' + data + '-->'
          const template = document.createElement('template')
          if (kind === 'comment') {
            copy.append(document.createComment('valid-->\u0001<!--next'))
            expected = '<!--valid--><!--next-->'
            return
          }
          // XMLSerializer visits template.content, not ordinary children.
          template.append(document.createComment(data))
          copy.append(template)
          if (kind === 'template') {
            copy.append(document.createComment('visible'))
            expected = '<!--visible-->'
          } else {
            const xml = document.implementation.createDocument(null, '', null)
            copy.append(
              kind === 'CDATA'
                ? xml.createCDATASection(text)
                : xml.createProcessingInstruction('note', text),
            )
            expected = text
          }
        },
      })
      const xml = decodeURIComponent(svg.slice(svg.indexOf(',') + 1))
      expect(xml).toContain(expected)
      expect(
        new DOMParser()
          .parseFromString(xml, 'image/svg+xml')
          .querySelector('parsererror'),
      ).toBeNull()
    } finally {
      root.remove()
    }
  },
)

test('an invalid comment still separates split surrogate halves', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  root.style.cssText = 'width:16px;height:16px'
  try {
    const svg = await toSvg(root, {
      skipFonts: true,
      onClone({ root: copy }) {
        const comment = document.createComment('bad -- comment')
        Object.defineProperty(comment, 'nodeValue', {
          get() {
            throw new Error('Unexpected comment getter')
          },
        })
        copy.append('\uD83D', comment, '\uDE00')
      },
    })
    const xml = decodeURIComponent(svg.slice(svg.indexOf(',') + 1))
    expect(xml).toContain('\uFFFD<!---->\uFFFD')
  } finally {
    root.remove()
  }
})

test('serialization preserves legal comment bytes without a transform', async () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.append(document.createComment('a-b'), document.createComment(''))
  const xml = new XMLSerializer().serializeToString(svg)
  const url = await svgToDataURL(svg)
  expect(decodeURIComponent(url.slice(url.indexOf(',') + 1))).toBe(xml)
})

test('keeps legal comments when optional tree traversal is unavailable', async () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.append(document.createComment('legal'))
  const original = new XMLSerializer().serializeToString(svg)
  const walk = vi
    .spyOn(Document.prototype, 'createTreeWalker')
    .mockImplementation(() => {
      throw new Error('walker unavailable')
    })
  try {
    const url = await svgToDataURL(svg)
    expect(decodeURIComponent(url.slice(url.indexOf(',') + 1))).toBe(original)
  } finally {
    walk.mockRestore()
  }
})

test('propagates a serialization failure before comment repair', async () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.append(document.createComment('bad -- comment'))
  const reason = new Error('serializer unavailable')
  const serialize = vi
    .spyOn(XMLSerializer.prototype, 'serializeToString')
    .mockImplementation(() => {
      throw reason
    })
  try {
    await expect(svgToDataURL(svg)).rejects.toBe(reason)
  } finally {
    serialize.mockRestore()
  }
})
