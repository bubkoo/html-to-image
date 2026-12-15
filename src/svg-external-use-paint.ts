import { readDocumentMethod, readDocumentProperty } from './document.js'
import { readDOMMethod, readDOMProperty } from './dom.js'

const namespace = 'http://www.w3.org/2000/svg'

export async function detectCrossFileSVGUse(
  document: Document,
  check: () => void,
): Promise<boolean | undefined> {
  const view = readDocumentProperty(document, 'defaultView')
  if (
    !view ||
    readDOMProperty(view, 'innerWidth') < 80 ||
    readDOMProperty(view, 'innerHeight') < 12
  )
    return undefined

  const svgBlob = (children: string) =>
    URL.createObjectURL(
      new Blob([`<svg xmlns="${namespace}">${children}</svg>`], {
        type: 'image/svg+xml',
      }),
    )
  const leaf = '<g id="leaf"><rect width="5" height="12" fill="green"/></g>'
  const inner = svgBlob(leaf)
  const marker = (name: string, href: string) =>
    `<g id="${name}"><rect width="2" height="12" fill="green"/><use x="11" href="${href}"/></g>`
  const outer = svgBlob(
    leaf +
      marker('cross', inner + '#leaf') +
      marker('same', '#leaf') +
      marker('missing', inner + '#missing'),
  )
  const root = readDocumentMethod(document, 'createElementNS')(namespace, 'svg')
  try {
    readDOMMethod(root, 'setAttribute')(
      'style',
      'position:absolute;left:0;top:0;width:80px;height:12px',
    )
    const slots = [
      outer + '#cross',
      outer + '#same',
      outer + '#missing',
      inner + '#leaf',
    ].map((href, index) => {
      const use = readDocumentMethod(document, 'createElementNS')(
        namespace,
        'use',
      ) as SVGUseElement
      readDOMMethod(use, 'setAttribute')('href', href)
      readDOMMethod(use, 'setAttribute')('x', String(index * 20))
      readDOMMethod(use, 'setAttribute')('pointer-events', 'visiblePainted')
      readDOMMethod(root, 'append')(use)
      return use
    })
    readDOMMethod(
      readDocumentProperty(document, 'documentElement'),
      'append',
    )(root)
    const hit = (slot: number, offset: number) =>
      readDocumentMethod(document, 'elementFromPoint')(
        slot * 20 + offset,
        6,
      ) === slots[slot]
    const deadline = performance.now() + 1000
    let lastMissing = false
    while (performance.now() < deadline) {
      check()
      const [cross, same, missing, direct] = slots.map((slot) =>
        readDOMProperty(readDOMMethod(slot, 'getBBox')(), 'width'),
      )
      const ready =
        same === 16 &&
        missing === 2 &&
        direct === 5 &&
        hit(1, 14) &&
        hit(2, 1) &&
        !hit(2, 14) &&
        hit(3, 2)
      if (ready && cross === 16 && hit(0, 14)) return true
      const nestedMissing = ready && cross === 2 && hit(0, 1) && !hit(0, 14)
      if (lastMissing && nestedMissing) return false
      lastMissing = nestedMissing
      // Sample again after the document can expand newly loaded instances.
      // eslint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve) => setTimeout(resolve, 16))
    }
    return undefined
  } finally {
    readDOMMethod(root, 'remove')()
    URL.revokeObjectURL(outer)
    URL.revokeObjectURL(inner)
  }
}
