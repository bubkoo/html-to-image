import { readDocumentMethod, readDocumentProperty } from './document.js'
import {
  copyDOMCollection,
  readDOMMethod,
  readDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { rewriteSVGStyleURLs } from './svg-style-imports.js'
import { uuid } from './util.js'

const namespace = 'http://www.w3.org/2000/svg'

export function explicitSVGFill(value: string) {
  const urls: string[] = []
  const marker = '__hti_direct_pattern__'
  const prefix = `url("${marker}")`
  const marked = rewriteSVGStyleURLs(value, (url) => {
    urls.push(url)
    return marker
  }).trim()
  if (urls.length !== 1 || !marked.startsWith(prefix)) return undefined
  const fallback = marked.slice(prefix.length).trim()
  if (
    !/\\|\b(?:var|attr|env|currentcolor)\b/i.test(fallback) &&
    (fallback === 'none' ||
      readDOMMethod(CSS, 'supports')('color', fallback)) &&
    readDOMMethod(CSS, 'supports')('fill', value)
  )
    return { url: urls[0], fallback }
  return undefined
}

// A direct fill and a <use> read the same trusted Blob. A loaded, painted
// <use> distinguishes a disabled paint edge from a blocked Blob resource.
export async function detectDirectSVGPatternPaint(
  document: Document,
  check: () => void,
): Promise<boolean | undefined> {
  const view = readDocumentProperty(document, 'defaultView')
  if (
    !view ||
    readDOMProperty(view, 'innerWidth') < 30 ||
    readDOMProperty(view, 'innerHeight') < 6
  )
    return undefined

  const pattern = (id: string) =>
    `<pattern id="${id}" patternUnits="userSpaceOnUse" width="6" height="6"><rect width="6" height="6" fill="green"/></pattern>`
  const external = uuid(),
    local = uuid()
  const root = readDocumentMethod(document, 'createElementNS')(namespace, 'svg')
  const url = URL.createObjectURL(
    new Blob(
      [
        `<svg xmlns="${namespace}"><defs>${pattern(external)}</defs><g id="solid"><rect width="6" height="6" fill="green"/></g></svg>`,
      ],
      { type: 'image/svg+xml' },
    ),
  )
  try {
    readDOMMethod(root, 'setAttribute')(
      'style',
      'position:absolute!important;left:0!important;top:0!important;width:30px!important;height:6px!important',
    )
    writeDOMProperty(
      root,
      'innerHTML',
      `<defs>${pattern(local)}</defs>` +
        [
          `url(${url}#${external}) none`,
          `url(#${local}) none`,
          'none',
          `url(${url}#missing) none`,
        ]
          .map(
            (fill, i) =>
              `<rect x="${i * 6}" width="6" height="6" fill="${fill}" pointer-events="visiblePainted"/>`,
          )
          .join('') +
        `<use x="24" href="${url}#solid" pointer-events="visiblePainted"/>`,
    )
    const tiles = copyDOMCollection(readDOMProperty(root, 'children')).slice(1)
    readDOMMethod(
      readDocumentProperty(document, 'documentElement'),
      'append',
    )(root)
    const deadline = Date.now() + 1000
    let previous: boolean | undefined | null = null
    while (Date.now() < deadline) {
      check()
      const hits = tiles.map(
        (tile, i) =>
          readDocumentMethod(document, 'elementFromPoint')(i * 6 + 3, 3) ===
          tile,
      )
      if (hits[1] && hits[4]) {
        const result = hits[2] || hits[3] ? undefined : hits[0]
        if (result === previous) return result
        previous = result
      } else previous = null
      // The resource control must be painted on successive samples.
      // eslint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve) => setTimeout(resolve, 16))
    }
    check()
    return undefined
  } finally {
    readDOMMethod(root, 'remove')()
    URL.revokeObjectURL(url)
  }
}
