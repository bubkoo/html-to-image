import { copyDOMCollection, readDOMMethod, readDOMProperty } from './dom.js'
import { elementProperty, elementStyle } from './style-parent.js'

const html = 'http://www.w3.org/1999/xhtml'

export interface SolidBand {
  readonly end: number
  readonly color: string
}

const ordinaryStyle = {
  display: 'block',
  'writing-mode': 'horizontal-tb',
  direction: 'ltr',
  float: 'none',
  'align-self': 'auto',
  'justify-self': 'auto',
  'min-width': '0px',
  'min-height': '0px',
  'max-width': 'none',
  'max-height': 'none',
  'aspect-ratio': 'auto',
  visibility: 'visible',
  opacity: '1',
  'mix-blend-mode': 'normal',
  'content-visibility': 'visible',
  content: 'normal',
  contain: 'none',
  'container-type': 'normal',
  'position-anchor': ['auto', 'normal'],
  'position-area': 'none',
  'position-try-fallbacks': 'none',
  'z-index': 'auto',
  transform: 'none',
  translate: 'none',
  rotate: 'none',
  scale: 'none',
  perspective: 'none',
  'offset-path': 'none',
  filter: 'none',
  'backdrop-filter': 'none',
  clip: 'auto',
  'clip-path': 'none',
  'mask-image': 'none',
  'mask-border-source': 'none',
  '-webkit-mask-box-image-source': 'none',
  '-webkit-box-reflect': 'none',
  'background-image': 'none',
  'background-clip': 'border-box',
  '-webkit-background-clip': 'border-box',
  'border-image-source': 'none',
  'box-shadow': 'none',
  'outline-style': 'none',
  'animation-name': 'none',
  'border-top-left-radius': '0px',
  'border-top-right-radius': '0px',
  'border-bottom-left-radius': '0px',
  'border-bottom-right-radius': '0px',
}

const defaults = Object.entries(ordinaryStyle)
const unpaintedEdges = ['top', 'right', 'bottom', 'left'].flatMap((side) => [
  `margin-${side}`,
  `padding-${side}`,
  `border-${side}-width`,
])

function plainBox(node: Element, tag: 'div' | 'body' = 'div') {
  if (
    elementProperty(node, 'namespaceURI') !== html ||
    elementProperty(node, 'localName') !== tag
  )
    return
  const has = readDOMMethod(node, 'hasAttribute')
  if (has('hidden') || has('popover')) return
  const value = readDOMMethod(
    elementStyle(node as HTMLElement),
    'getPropertyValue',
  )
  if (
    value('display') !== 'block' ||
    value('all') ||
    !['', 'none', 'auto'].includes(value('appearance')) ||
    !['', '1', 'normal'].includes(value('zoom')) ||
    defaults.some(([name, initial]) => {
      const text = value(name)
      return !!text && ![initial].flat().includes(text)
    }) ||
    unpaintedEdges.some((name) => !['', '0px'].includes(value(name)))
  )
    return
  // Even borderless boxes can clip their background to a border shape.
  // Zero insets still cover the entire box, including on tall rows.
  if (!['', 'none', 'inset(0px)', 'inset(0%)'].includes(value('border-shape')))
    return
  return value
}

// A positioned background can cover normal-flow content in a later
// foreignObject in WebKit. Only reorder fully opaque, pixel-aligned fills.
// Glyphs and translucent fills can round differently on a canvas.
export function hasSolidBodyBlocks(body: HTMLElement) {
  try {
    if (!readDOMProperty(body, 'firstElementChild')) return false
    const value = plainBox(body, 'body')
    if (
      !value ||
      value('position') !== 'static' ||
      ['overflow-x', 'overflow-y'].some((name) => value(name) !== 'visible') ||
      !['', 'normal', 'nowrap'].includes(value('white-space')) ||
      !['', 'collapse'].includes(value('white-space-collapse')) ||
      ['column-count', 'column-width'].some(
        (name) => !['', 'auto'].includes(value(name)),
      )
    )
      return false
    return copyDOMCollection(readDOMProperty(body, 'childNodes')).every(
      (node) => {
        const type = readDOMProperty(node, 'nodeType')
        if (type === Node.COMMENT_NODE) return true
        if (type === Node.TEXT_NODE)
          return /^[\t\n\f\r ]*$/.test(
            readDOMProperty(node, 'textContent') || '',
          )
        if (type !== Node.ELEMENT_NODE || readDOMProperty(node, 'firstChild'))
          return false
        const block = plainBox(node as Element)
        return (
          !!block &&
          block('position') === 'static' &&
          ['overflow-x', 'overflow-y'].every(
            (name) => block(name) === 'visible',
          ) &&
          ['width', 'height'].every((name) =>
            /^[1-9]\d*px$/.test(block(name)),
          ) &&
          /^rgb\(\d+, \d+, \d+\)$/.test(block('background-color'))
        )
      },
    )
  } catch {
    // An optional stacking correction must not reject a capture.
    return false
  }
}

/** Record opaque, contiguous rows whose edges land on the capture's pixel grid. */
export function solidBandRegions(
  root: Element,
  width: number,
  height: number,
  outputHeight: number,
) {
  if (
    ![width, height, outputHeight].every(Number.isSafeInteger) ||
    outputHeight <= 0
  )
    return

  const children = readDOMProperty(root, 'children')
  const count = readDOMProperty(children, 'length')
  if (!count) return

  const value = plainBox(root)
  if (
    !value ||
    value('width') !== `${width}px` ||
    value('height') !== `${height}px` ||
    ['top', 'right', 'bottom', 'left'].some(
      (name) => !['', 'auto', '0px'].includes(value(name)),
    ) ||
    ['overflow-x', 'overflow-y'].some((name) => value(name) !== 'hidden')
  )
    return

  // The browser can paint a resize handle over the last solid row.
  if (!['', 'none'].includes(value('resize'))) return

  const first = plainBox(readDOMProperty(children, 0))
  if (!first) return
  const position = first('position')
  const absolute = position === 'absolute'
  if (!absolute && position !== 'static') return
  const rootPosition = value('position')
  if (rootPosition !== 'relative' && (absolute || rootPosition !== 'static'))
    return

  if (
    !absolute &&
    ['column-count', 'column-width'].some(
      (name) => !['', 'auto'].includes(value(name)),
    )
  )
    return
  const nodes = readDOMProperty(root, 'childNodes')
  if (
    count !== readDOMProperty(nodes, 'length') &&
    (absolute ||
      !['', 'normal', 'nowrap'].includes(value('white-space')) ||
      !['', 'collapse'].includes(value('white-space-collapse')) ||
      Array.from(nodes).some((node) => {
        const type = readDOMProperty(node, 'nodeType')
        return (
          type !== Node.ELEMENT_NODE &&
          type !== Node.COMMENT_NODE &&
          (type !== Node.TEXT_NODE ||
            !/^[\t\n\f\r ]*$/.test(readDOMProperty(node, 'textContent') || ''))
        )
      }))
  )
    return

  const bands: SolidBand[] = []
  let top = 0
  for (let index = 0; index < count; index += 1) {
    const child = readDOMProperty(children, index)
    if (readDOMProperty(child, 'firstChild')) return
    const row = index === 0 ? first : plainBox(child)
    if (
      !row ||
      row('position') !== position ||
      row('width') !== `${width}px` ||
      (absolute && (row('left') !== '0px' || row('top') !== `${top}px`)) ||
      ['overflow-x', 'overflow-y'].some(
        (name) => !['', 'visible'].includes(row(name)),
      )
    )
      return
    const size = row('height')
    const color = row('background-color')
    if (!/^[1-9]\d*px$/.test(size) || !/^rgb\(\d+, \d+, \d+\)$/.test(color))
      return
    top += parseInt(size, 10)
    const end = (top * outputHeight) / height
    if (top > height || !Number.isInteger(end)) return
    bands.push({ end, color })
  }
  return top === height ? bands : undefined
}
