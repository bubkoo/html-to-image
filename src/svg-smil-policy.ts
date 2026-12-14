import {
  copyDOMCollection,
  readDOMMethod,
  readDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readDocumentMethod, readDocumentProperty } from './document.js'
import { uuid } from './util.js'

const namespace = 'http://www.w3.org/2000/svg'
const animations =
  'animate,animateColor,animateTransform,animateMotion,set,discard,mpath'
const selfPointerEvent =
  /^([A-Za-z_]\w*(?:-[\w-]+)?)\.(click|mouseover|mouseout)([+-]\d+(?:\.\d+)?(?:h|min|ms|s)?)?$/

export type SVGPatternSetPolicy = 'constant' | 'ignores-dashed-click'

// Only this authored sibling set has a matching native capability probe.
export function hasExternalConstantFillSet(
  original: Element,
  root: Document | DocumentFragment | Element,
): boolean {
  if (readDOMProperty(root, 'nodeType') !== Node.DOCUMENT_NODE) return false
  const svg = readDocumentProperty(root as Document, 'documentElement')
  if (
    readDOMProperty(svg, 'namespaceURI') !== namespace ||
    readDOMProperty(svg, 'localName') !== 'svg' ||
    readDOMProperty(original, 'namespaceURI') !== namespace ||
    readDOMProperty(original, 'localName') !== 'symbol' ||
    readDOMProperty(original, 'parentElement') !== svg ||
    copyDOMCollection(readDOMMethod(original, 'querySelectorAll')('*')).some(
      (element) => readDOMProperty(element, 'namespaceURI') !== namespace,
    )
  )
    return false
  const nodes = copyDOMCollection(
    readDOMMethod(root, 'querySelectorAll')(animations),
  )
  if (nodes.length !== 1) return false
  const set = nodes[0]
  const attributes = copyDOMCollection(readDOMProperty(set, 'attributes'))
  if (
    readDOMProperty(set, 'localName') !== 'set' ||
    readDOMProperty(set, 'namespaceURI') !== namespace ||
    readDOMProperty(set, 'parentElement') !== svg ||
    readDOMProperty(readDOMProperty(set, 'childNodes'), 'length') !== 0 ||
    attributes.some((attribute) =>
      readDOMProperty(attribute, 'namespaceURI'),
    ) ||
    attributes
      .map((attribute) => readDOMProperty(attribute, 'name'))
      .sort()
      .join(',') !== 'attributeName,begin,href,to' ||
    readDOMMethod(set, 'getAttribute')('attributeName') !== 'fill' ||
    readDOMMethod(set, 'getAttribute')('begin') !== '0s' ||
    !['red', 'green', 'blue', 'black', 'white'].includes(
      readDOMMethod(set, 'getAttribute')('to') || '',
    )
  )
    return false
  const href = readDOMMethod(set, 'getAttribute')('href') || ''
  if (!/^#[A-Za-z_][\w.-]*$/.test(href)) return false
  const targets = copyDOMCollection(
    readDOMMethod(root, 'querySelectorAll')('[id]'),
  ).filter(
    (element) => readDOMMethod(element, 'getAttribute')('id') === href.slice(1),
  )
  return (
    targets.length === 1 &&
    readDOMProperty(targets[0], 'namespaceURI') === namespace &&
    readDOMProperty(targets[0], 'localName') === 'rect' &&
    readDOMMethod(original, 'contains')(targets[0])
  )
}

// A separate paint document does not receive the host <use>'s pointer
// events. Every alternative must be a pointer event on the same rectangle.
export function safeConstantFillDependency(
  root: Document | Element,
  id: string,
  patternSets?: SVGPatternSetPolicy,
  isolatedHTTPDocument = false,
): boolean {
  const wholeDocument = readDOMProperty(root, 'nodeType') === Node.DOCUMENT_NODE
  const isolated = isolatedHTTPDocument && wholeDocument
  const pointerTarget = (value: string) => {
    const [first, ...alternatives] = isolated ? value.split(';') : [value]
    const match = selfPointerEvent.exec(isolated ? first.trim() : first)
    if (!match) return undefined
    const [, target, event, offset] = match
    if (isolated)
      return alternatives.every(
        (timing) => selfPointerEvent.exec(timing.trim())?.[1] === target,
      )
        ? target
        : undefined
    if (
      patternSets === 'ignores-dashed-click' &&
      event === 'click' &&
      !offset &&
      target.includes('-')
    )
      return target
    return undefined
  }
  if (
    wholeDocument &&
    copyDOMCollection(readDOMProperty(root, 'childNodes')).some((node) => {
      const type = readDOMProperty(node, 'nodeType')
      return (
        type === Node.DOCUMENT_TYPE_NODE ||
        type === Node.PROCESSING_INSTRUCTION_NODE
      )
    })
  )
    return false
  const documentRoot = wholeDocument
    ? readDocumentProperty(root as Document, 'documentElement')
    : (root as Element)
  const elements = [
    documentRoot,
    ...copyDOMCollection(readDOMMethod(documentRoot, 'querySelectorAll')('*')),
  ]
  const allowed: Record<string, readonly string[]> = {
    svg: ['xmlns', 'width', 'height', 'viewBox'],
    defs: [],
    pattern: [
      'id',
      'x',
      'y',
      'width',
      'height',
      'patternUnits',
      'patternContentUnits',
    ],
    rect: ['id', 'x', 'y', 'width', 'height', 'fill'],
    set: ['attributeName', 'begin', 'to'],
  }
  if (
    elements.some((element) => {
      const name = readDOMProperty(element, 'localName'),
        names = allowed[name]
      if (
        readDOMProperty(element, 'namespaceURI') !== namespace ||
        !Array.isArray(names)
      )
        return true
      return copyDOMCollection(readDOMProperty(element, 'attributes')).some(
        (attribute) => {
          const key = readDOMProperty(attribute, 'name'),
            value = readDOMProperty(attribute, 'value')
          if (!names.includes(key)) return true
          if (key === 'xmlns') return value !== namespace
          if (readDOMProperty(attribute, 'namespaceURI')) return true
          if (key === 'id') return !/^[A-Za-z_][\w.-]*$/.test(value)
          if (key === 'attributeName') return value !== 'fill'
          if (key === 'begin')
            return (
              value !== '0s' && value !== 'indefinite' && !pointerTarget(value)
            )
          if (key === 'fill' || key === 'to')
            return !['red', 'green', 'blue', 'black', 'white'].includes(value)
          if (key === 'patternUnits' || key === 'patternContentUnits')
            return !['userSpaceOnUse', 'objectBoundingBox'].includes(value)
          if (key === 'viewBox')
            return !/^[-\d.]+(?:[ ,]+[-\d.]+){3}$/.test(value)
          return !/^-?\d+(?:\.\d+)?$/.test(value)
        },
      )
    })
  )
    return false
  const targets = elements.filter(
    (element) => readDOMMethod(element, 'getAttribute')('id') === id,
  )
  if (
    targets.length !== 1 ||
    readDOMProperty(targets[0], 'localName') !== 'pattern'
  )
    return false
  const sets = elements.filter(
    (element) => readDOMProperty(element, 'localName') === 'set',
  )
  if (!sets.length) return true
  if (!patternSets || (sets.length !== 1 && !isolated)) return false
  const ids = new Map<string, number>()
  elements.forEach((element) => {
    const name = readDOMMethod(element, 'getAttribute')('id')
    if (name) ids.set(name, (ids.get(name) || 0) + 1)
  })
  return sets.every((set) => {
    const parent = readDOMProperty(set, 'parentElement')
    if (
      !parent ||
      readDOMProperty(parent, 'localName') !== 'rect' ||
      readDOMProperty(parent, 'parentElement') !== targets[0] ||
      readDOMProperty(readDOMProperty(set, 'childNodes'), 'length') !== 0 ||
      copyDOMCollection(readDOMProperty(set, 'attributes'))
        .map((attribute) => readDOMProperty(attribute, 'name'))
        .sort()
        .join(',') !== 'attributeName,begin,to'
    )
      return false
    const eventTarget = pointerTarget(
      readDOMMethod(set, 'getAttribute')('begin') || '',
    )
    if (!eventTarget) return sets.length === 1
    return (
      readDOMMethod(parent, 'getAttribute')('id') === eventTarget &&
      ids.get(eventTarget) === 1
    )
  })
}

/** Compare the same event-base syntax with and without an explicit offset. */
export function svgIgnoresDashedClickTiming(document: Document): boolean {
  const view = readDocumentProperty(document, 'defaultView')
  if (!view) return false
  const create = readDocumentMethod(document, 'createElementNS')
  const svg = create(namespace, 'svg')
  const target = (suffix: string, offset: string) => {
    const id = 'timing-' + uuid() + '-' + suffix
    const rect = create(namespace, 'rect')
    const animation = create(namespace, 'set') as SVGAnimationElement
    const setRect = readDOMMethod(rect, 'setAttribute')
    setRect('id', id)
    setRect('width', '2')
    setRect('height', '2')
    setRect('fill', 'green')
    const setTiming = readDOMMethod(animation, 'setAttribute')
    setTiming('attributeName', 'fill')
    setTiming('to', 'blue')
    setTiming('begin', id + '.click' + offset)
    setTiming('dur', '10s')
    readDOMMethod(rect, 'append')(animation)
    return { rect, animation }
  }
  const dashed = target('plain', '')
  const control = target('offset', '+0s')
  const color = (rect: Element) =>
    readDOMMethod(readDOMMethod(view, 'getComputedStyle')(rect), 'getPropertyValue')('fill')
  readDOMMethod(svg, 'append')(dashed.rect, control.rect)
  try {
    readDOMMethod(readDocumentProperty(document, 'documentElement'), 'append')(svg)
    readDOMMethod(svg, 'pauseAnimations')()
    readDOMMethod(svg, 'setCurrentTime')(1)
    if (
      color(dashed.rect) !== 'rgb(0, 128, 0)' ||
      color(control.rect) !== 'rgb(0, 128, 0)'
    )
      return false
    readDOMMethod(dashed.rect, 'dispatchEvent')(new MouseEvent('click', { bubbles: true }))
    readDOMMethod(control.rect, 'dispatchEvent')(new MouseEvent('click', { bubbles: true }))
    readDOMMethod(svg, 'setCurrentTime')(2)
    if (
      color(dashed.rect) !== 'rgb(0, 128, 0)' ||
      color(control.rect) !== 'rgb(0, 0, 255)' ||
      readDOMMethod(control.animation, 'getStartTime')() !== 1
    )
      return false
    try {
      readDOMMethod(dashed.animation, 'getStartTime')()
      return false
    } catch (error) {
      return (error as DOMException).name === 'InvalidStateError'
    }
  } catch {
    return false
  } finally {
    readDOMMethod(svg, 'remove')()
  }
}

// Use a dedicated trusted measurement document. It receives synthetic SVG only.
export async function detectExternalConstantFillSet(
  document: Document,
  check: () => void,
  signal?: AbortSignal,
): Promise<boolean> {
  if (signal?.aborted) throw signal.reason
  const id = uuid()
  const create = (name: string, attributes: Record<string, string> = {}) => {
    const element = readDocumentMethod(document, 'createElementNS')(
      namespace,
      name,
    )
    Object.entries(attributes).forEach(([key, value]) =>
      readDOMMethod(element, 'setAttribute')(key, value),
    )
    return element
  }
  const svg = create('svg', { width: '20', height: '40' })
  const urls: string[] = []
  const release = () => {
    readDOMMethod(svg, 'remove')()
    urls.splice(0).forEach((url) => URL.revokeObjectURL(url))
  }
  signal?.addEventListener('abort', release, { once: true })
  try {
    const symbol = (name: string, target: string, fill: string) =>
      `<symbol id="${name}" viewBox="0 0 20 40"><rect id="${target}" width="20" height="20" fill="${fill}"/><rect x="0" y="30" width="2" height="2" fill="green"/></symbol>`
    const blob = (xml: string) => {
      const url = URL.createObjectURL(
        new Blob([xml], { type: 'image/svg+xml' }),
      )
      urls.push(url)
      return url
    }
    const plain = blob(
      `<svg xmlns="${namespace}">${symbol('shape', id + 'p', 'none')}${symbol('green', id + 'g', 'green')}</svg>`,
    )
    const animated = blob(
      `<svg xmlns="${namespace}">${symbol('shape', id + 'a', 'none')}<set href="#${id}a" attributeName="fill" to="green" begin="0s"/></svg>`,
    )
    writeDOMProperty(
      readDOMProperty(svg, 'style'),
      'cssText',
      'position:absolute;left:0;top:0;width:20px;height:40px',
    )
    const local = create('g')
    const rect = create('rect', {
      id: id + 'i',
      width: '20',
      height: '20',
      fill: 'none',
    })
    readDOMMethod(local, 'append')(
      rect,
      create('rect', {
        x: '0',
        y: '30',
        width: '2',
        height: '2',
        fill: 'green',
      }),
    )
    readDOMMethod(svg, 'append')(
      local,
      create('set', {
        href: '#' + id + 'i',
        attributeName: 'fill',
        to: 'green',
        begin: '0s',
      }),
    )
    const uses = [plain + '#shape', plain + '#green', animated + '#shape'].map(
      (href) => {
        const use = create('use', { href, width: '20', height: '40' })
        readDOMMethod(readDOMProperty(use, 'style'), 'setProperty')(
          'pointer-events',
          'visiblePainted',
          'important',
        )
        readDOMMethod(svg, 'append')(use)
        return use
      },
    )
    uses.push(local)
    readDOMMethod(
      readDocumentProperty(document, 'documentElement'),
      'append',
    )(svg)
    const deadline = Date.now() + 5000
    let previous: boolean | undefined
    while (Date.now() < deadline) {
      check()
      if (signal?.aborted) throw signal.reason
      const hits = uses.map((use) => {
        uses.forEach((other) =>
          writeDOMProperty(
            readDOMProperty(other, 'style'),
            'display',
            other === use ? 'inline' : 'none',
          ),
        )
        return {
          target: readDOMMethod(
            use,
            'contains',
          )(readDocumentMethod(document, 'elementFromPoint')(10, 10)),
          sentinel: readDOMMethod(
            use,
            'contains',
          )(readDocumentMethod(document, 'elementFromPoint')(1, 31)),
        }
      })
      const qualified =
        hits.every((hit) => hit.sentinel) &&
        !hits[0].target &&
        hits[1].target &&
        hits[3].target
      if (qualified && previous === hits[2].target) return hits[2].target
      previous = qualified ? hits[2].target : undefined
      // The callback belongs to the library realm, not the sandbox document.
      // eslint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve) => setTimeout(resolve, 16))
    }
    check()
    if (signal?.aborted) throw signal.reason
    throw new Error('SVG constant-set paint controls did not become ready')
  } finally {
    signal?.removeEventListener('abort', release)
    release()
  }
}
