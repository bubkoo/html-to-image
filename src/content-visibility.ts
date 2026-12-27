import {
  readDOMMethod,
  readDOMProperty,
  readRuleStyle,
  writeDOMProperty,
} from './dom.js'
import { readDocumentProperty } from './document.js'
import { elementProperty, elementStyle, nodeProperty } from './style-parent.js'

const cv = 'content-visibility'
const contain = 'contain'
const html = 'http://www.w3.org/1999/xhtml'

export interface ContentVisibilityPlan {
  readonly sources: WeakMap<Element, boolean>
  readonly targets: HTMLElement[]
  readonly nonce: string
  disposed: boolean
}

function elements(root: Element): Element[] {
  const result: Element[] = []
  const pending: Node[] = [root]
  while (pending.length) {
    const node = pending.pop()!
    if (nodeProperty(node, 'nodeType') === Node.ELEMENT_NODE)
      result.push(node as Element)
    const children: Node[] = []
    let child = nodeProperty(node, 'firstChild')
    while (child) {
      children.push(child)
      child = nodeProperty(child, 'nextSibling')
    }
    for (let i = children.length - 1; i >= 0; i -= 1) pending.push(children[i])
  }
  return result
}

function property(style: CSSStyleDeclaration, name: string) {
  return readDOMMethod(style, 'getPropertyValue')(name).trim().toLowerCase()
}

// checkVisibility checks ancestors, not the auto element itself. A positive
// descendant is a witness that this source's contents are not being skipped.
// Missing capability, empty/text-only content or only negative witnesses is
// unknown; none of those cases is permission to materialize skipped contents.
function markActiveContents(
  nodes: readonly Element[],
  candidates: ReadonlySet<Element>,
  plan: ContentVisibilityPlan,
) {
  const check = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'checkVisibility',
  )?.value
  if (typeof check !== 'function') return
  const descendantVisible = new WeakMap<Element, boolean>()
  // One postorder pass reuses descendant witnesses for nested auto roots.
  // Each element is probed once, including a completely skipped subtree.
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    const node = nodes[i]
    const descendant = descendantVisible.get(node) === true
    if (candidates.has(node)) plan.sources.set(node, descendant)
    let optionRead = false
    const options = {
      get contentVisibilityAuto() {
        optionRead = true
        return true
      },
    }
    let visible = false
    try {
      visible = Boolean(Reflect.apply(check, node, [options])) && optionRead
    } catch {
      // An unavailable individual observation supplies no positive witness.
    }
    if (i && (descendant || visible)) {
      const parent = nodeProperty(node, 'parentElement')
      if (parent) descendantVisible.set(parent, true)
    }
  }
}

/** Synchronous source reads only; the returned plan owns no source nodes. */
export function prepareContentVisibility(
  source: HTMLElement,
): ContentVisibilityPlan {
  const plan: ContentVisibilityPlan = {
    sources: new WeakMap(),
    targets: [],
    nonce: Math.random().toString(36).slice(2),
    disposed: false,
  }
  const nodes = elements(source)
  const candidates = new Set<Element>()
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i]
    if (elementProperty(node, 'namespaceURI') !== html) continue
    try {
      const owner = nodeProperty(node, 'ownerDocument')!
      const view = readDocumentProperty(owner, 'defaultView')
      if (!view) continue
      const style = readDOMMethod(view, 'getComputedStyle')(node)
      if (
        property(style, cv) === 'auto' &&
        !['none', 'contents'].includes(property(style, 'display'))
      )
        candidates.add(node)
    } catch {
      // Unavailable source state stays outside this optional normalization.
    }
  }
  if (candidates.size) markActiveContents(nodes, candidates, plan)
  return plan
}

/** Bind after internal style copying, before onCloneNode; do not seed styles. */
export function bindContentVisibility(
  plan: ContentVisibilityPlan | undefined,
  source: Element,
  clone: HTMLElement,
  selected?: readonly string[],
) {
  // Selection controls computed-style copying, not authored inline semantics.
  // The final declaration preflight below decides whether lowering is safe.
  void selected
  if (
    !plan ||
    plan.disposed ||
    !plan.sources.get(source) ||
    elementProperty(clone, 'namespaceURI') !== html ||
    !elementStyle(clone)
  )
    return
  plan.targets.push(clone)
}

type Field = typeof cv | typeof contain
interface Declaration {
  start: number
  end: number
  field: Field
  value: string
  priority: string
}
interface Rule {
  end: number
  branches: string[]
  declarations: Declaration[]
}
interface Sheet {
  node: Element
  text: string
  rules: Rule[]
}

// Preserve source offsets and every unrelated byte (including resource URLs).
// Escapes/at-rules/resets/style-attribute observation remain outside this domain.
function skeleton(text: string): string | undefined {
  if (text.includes('\\')) return
  let plain = '',
    quote = '',
    comment = false
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i],
      next = text[i + 1]
    if (comment) {
      plain += ' '
      if (char === '*' && next === '/') {
        comment = false
        plain += ' '
        i += 1
      }
      continue
    }
    if (quote) {
      plain += ' '
      if (char === quote) quote = ''
      continue
    }
    if (char === '/' && next === '*') {
      comment = true
      plain += '  '
      i += 1
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      plain += ' '
      continue
    }
    plain += char
  }
  if (
    quote ||
    comment ||
    plain.includes('@') ||
    /\[[^\]]*\bstyle\b|\battr\s*\(\s*style\b/i.test(plain)
  )
    return
  return plain
}

function branches(selector: string): string[] | undefined {
  const plain = skeleton(selector)
  if (plain == null) return
  const result: string[] = []
  let start = 0,
    round = 0,
    square = 0
  for (let i = 0; i <= plain.length; i += 1) {
    const char = plain[i]
    if (char === '(') round += 1
    if (char === ')') round -= 1
    if (char === '[') square += 1
    if (char === ']') square -= 1
    if ((char === ',' && !round && !square) || i === plain.length) {
      const value = selector.slice(start, i).trim()
      if (!value) return
      result.push(value)
      start = i + 1
    }
  }
  return round || square ? undefined : result
}

function parseSheet(node: Element): Sheet | undefined {
  try {
    return parseLiteralSheet(node)
  } catch {
    // Parser availability and caller policy (including Trusted Types) are
    // preflight capabilities. Unknown must not make ordinary capture reject.
    return
  }
}

function parseLiteralSheet(node: Element): Sheet | undefined {
  const text = nodeProperty(node, 'textContent') || ''
  const plain = skeleton(text)
  if (plain == null) return
  const media = readDOMMethod(node, 'getAttribute')('media') || ''
  const type = readDOMMethod(node, 'getAttribute')('type') || ''
  if (
    (media && media.toLowerCase() !== 'all') ||
    (type && type.toLowerCase() !== 'text/css')
  )
    return
  const marks: number[] = []
  for (let i = 0; i < plain.length; i += 1)
    if (plain[i] === '{' || plain[i] === '}') marks.push(i)
  if (marks.length % 2) return
  const xml = new DOMParser().parseFromString(
    '<svg xmlns="http://www.w3.org/2000/svg"/>',
    'image/svg+xml',
  )
  const parser = readDOMMethod(xml, 'createElementNS')(
    'http://www.w3.org/2000/svg',
    'style',
  ) as SVGStyleElement
  writeDOMProperty(parser, 'textContent', text)
  readDOMMethod(readDOMProperty(xml, 'documentElement'), 'appendChild')(parser)
  try {
    const sheet = readDOMProperty(parser, 'sheet')
    if (
      !sheet ||
      readDOMProperty(readDOMProperty(sheet, 'cssRules'), 'length') !==
        marks.length / 2
    )
      return
    const rules: Rule[] = []
    let previous = 0
    for (let n = 0; n < marks.length; n += 2) {
      const open = marks[n],
        close = marks[n + 1]
      if (plain[open] !== '{' || plain[close] !== '}') return
      const parsed = readDOMProperty(
        readDOMProperty(sheet, 'cssRules'),
        n / 2,
      ) as CSSStyleRule
      if (readDOMProperty(parsed, 'type') !== 1) return
      const css = readRuleStyle(parsed)
      if (property(css, 'all')) return
      const selector = text.slice(previous, open).trim()
      const selectors = branches(selector)
      if (!selectors) return
      const declarations: Declaration[] = []
      let start = open + 1,
        round = 0,
        square = 0
      for (let i = start; i <= close; i += 1) {
        const char = plain[i]
        if (char === '(') round += 1
        if (char === ')') round -= 1
        if (char === '[') square += 1
        if (char === ']') square -= 1
        if ((char !== ';' || round || square) && i !== close) continue
        const colon = plain.indexOf(':', start)
        if (colon >= start && colon < i) {
          const field = plain.slice(start, colon).trim().toLowerCase()
          if (field === 'all') return
          if (field === cv || field === contain) {
            const rawValue = plain.slice(colon + 1, i).trim()
            const priority = /!\s*important\s*$/i.test(rawValue)
              ? 'important'
              : ''
            const value = rawValue
              .replace(/!\s*important\s*$/i, '')
              .trim()
              .toLowerCase()
            if (
              (field === cv &&
                !['auto', 'visible', 'hidden'].includes(value)) ||
              (field === contain && !withAutoContainment(value))
            )
              return
            declarations.push({
              start,
              end: char === ';' ? i + 1 : i,
              field,
              value,
              priority,
            })
          }
        }
        start = i + 1
      }
      if (
        round ||
        square ||
        [cv, contain].some(
          (field) =>
            Boolean(property(css, field)) !==
            declarations.some((d) => d.field === field),
        )
      )
        return
      if (
        declarations.length &&
        readDOMProperty(parsed, 'selectorText').includes('::')
      )
        return
      rules.push({ end: close + 1, branches: selectors, declarations })
      previous = close + 1
    }
    if (plain.slice(previous).trim()) return
    return { node, text, rules }
  } finally {
    readDOMMethod(parser, 'remove')()
  }
}

function finalSheets(root: HTMLElement): Sheet[] | undefined {
  const result: Sheet[] = []
  const nodes = elements(root)
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i]
    const local = elementProperty(node, 'localName').toLowerCase()
    if (local === 'link') {
      const rel = readDOMMethod(node, 'getAttribute')('rel') || ''
      if (rel.toLowerCase().split(/\s+/).includes('stylesheet')) return
    }
    if (local === 'style') {
      const parsed = parseSheet(node)
      if (!parsed) return
      result.push(parsed)
    }
  }
  return result
}

function targetPath(root: Element, target: Element): string | undefined {
  const parts: number[] = []
  let node = target
  while (node !== root) {
    const parent = nodeProperty(node, 'parentElement')
    if (!parent) return
    const children = elementProperty(parent, 'children')
    let found = -1
    for (let i = 0; i < readDOMProperty(children, 'length'); i += 1)
      if (readDOMProperty(children, i) === node) found = i + 1
    if (found < 0) return
    parts.unshift(found)
    node = parent
  }
  return (
    '*|*:root > *|foreignObject > *|*:nth-child(1)' +
    parts.map((part) => ` > *|*:nth-child(${part})`).join('')
  )
}

function withAutoContainment(value: string): string | undefined {
  const expanded =
    value === 'strict'
      ? 'size layout style paint'
      : value === 'content'
        ? 'layout style paint'
        : value
  const tokens = !expanded || expanded === 'none' ? [] : expanded.split(/\s+/)
  if (
    tokens.some(
      (token) =>
        !['size', 'inline-size', 'layout', 'style', 'paint'].includes(token),
    ) ||
    (tokens.includes('size') && tokens.includes('inline-size'))
  )
    return
  const result = new Set([...tokens, 'layout', 'style', 'paint'])
  return ['size', 'inline-size', 'layout', 'style', 'paint']
    .filter((token) => result.has(token))
    .join(' ')
}

const privateDeclarations = (
  field: Field,
  value: string,
  priority: string,
  prefix: string,
) => {
  const important = priority ? ' !important' : ''
  return field === cv
    ? `${prefix}v:${value === 'auto' ? 'visible' : value}${important};${prefix}s:var(${prefix}${value === 'auto' ? 'a' : 'c'})${important};`
    : `${prefix}c:${value || 'none'}${important};${prefix}a:${withAutoContainment(value)}${important};`
}

/** After all hooks/resources: lower only proven active targets, using native cascade. */
export function finishContentVisibility(
  plan: ContentVisibilityPlan | undefined,
  root: HTMLElement,
) {
  if (!plan || plan.disposed) return
  try {
    const contains = Object.getOwnPropertyDescriptor(
      Node.prototype,
      'contains',
    )?.value
    if (typeof contains !== 'function' || !plan.targets.length) return
    const targets = plan.targets.filter((target) =>
      Reflect.apply(contains, root, [target]),
    )
    if (!targets.length) return
    const sheets = finalSheets(root)
    if (!sheets) return
    // Preflight the entire transaction before changing any copied declaration.
    const inline = targets.map((target) => {
      const style = elementStyle(target)
      return {
        target,
        style,
        visibility: property(style, cv),
        containment: property(style, contain),
        cvPriority: readDOMMethod(style, 'getPropertyPriority')(cv),
        containPriority: readDOMMethod(style, 'getPropertyPriority')(contain),
      }
    })
    if (
      inline.some(
        (value) =>
          property(value.style, 'all') ||
          (value.visibility &&
            !['auto', 'visible', 'hidden'].includes(value.visibility)) ||
          !withAutoContainment(value.containment),
      )
    )
      return
    const relevant = sheets.filter((sheet) =>
      sheet.rules.some((rule) => rule.declarations.length),
    )
    if (!relevant.length) {
      inline.forEach((value) => {
        if (value.visibility !== 'auto') return
        readDOMMethod(value.style, 'setProperty')(
          cv,
          'visible',
          value.cvPriority,
        )
        readDOMMethod(value.style, 'setProperty')(
          contain,
          withAutoContainment(value.containment)!,
          value.containPriority,
        )
      })
      return
    }
    const nonce = `--hti-cv-${plan.nonce}-`
    if (
      (nodeProperty(root, 'textContent') || '').includes(nonce) ||
      elements(root).some((node) => {
        const attrs = elementProperty(node, 'attributes')
        for (let i = 0; i < readDOMProperty(attrs, 'length'); i += 1)
          if (
            (
              nodeProperty(readDOMProperty(attrs, i), 'nodeValue') || ''
            ).includes(nonce)
          )
            return true
        return false
      })
    )
      return
    const paths = targets.map((target) => targetPath(root, target))
    if (paths.some((path) => !path)) return
    const prefixes = targets.map((_, index) => `${nonce}${index}-`)
    const output = relevant.map((sheet) => {
      const edits: { start: number; end: number; text: string }[] = []
      sheet.rules.forEach((rule) => {
        const restores: string[] = []
        rule.declarations.forEach((declaration) => {
          edits.push({
            start: declaration.start,
            end: declaration.end,
            text: prefixes
              .map((prefix) =>
                privateDeclarations(
                  declaration.field,
                  declaration.value,
                  declaration.priority,
                  prefix,
                ),
              )
              .join(''),
          })
          restores.push(
            sheet.text
              .slice(declaration.start, declaration.end)
              .trim()
              .replace(/;?$/, ';'),
          )
        })
        if (restores.length)
          edits.push({
            start: rule.end,
            end: rule.end,
            text: `${rule.branches.map((branch) => `${branch}:not(:where(${paths.join(',')}))`).join(',')}{${restores.join('')}}`,
          })
      })
      let text = sheet.text
      edits
        .sort((a, b) => b.start - a.start)
        .forEach((edit) => {
          text = text.slice(0, edit.start) + edit.text + text.slice(edit.end)
        })
      return { node: sheet.node, text }
    })
    // First zero-specificity defaults reproduce non-inheritance; every source
    // or new callback rule keeps its original priority, selector and order.
    const defaults = paths
      .map((path, index) => {
        const prefix = prefixes[index]
        return `:where(${path}){${prefix}v:visible;${prefix}c:none;${prefix}a:layout style paint;${prefix}s:var(${prefix}c);${cv}:var(${prefix}v);${contain}:var(${prefix}s)}`
      })
      .join('')
    output[0].text = defaults + output[0].text
    output.forEach((sheet) =>
      writeDOMProperty(sheet.node, 'textContent', sheet.text),
    )
    inline.forEach((value, index) => {
      readDOMMethod(value.style, 'removeProperty')(cv)
      readDOMMethod(value.style, 'removeProperty')(contain)
      const declarations =
        (value.visibility
          ? privateDeclarations(
              cv,
              value.visibility,
              value.cvPriority,
              prefixes[index],
            )
          : '') +
        (value.containment
          ? privateDeclarations(
              contain,
              value.containment,
              value.containPriority,
              prefixes[index],
            )
          : '')
      // Append through CSSOM without touching unrelated properties or URLs.
      const pairs = declarations.split(';').filter(Boolean)
      pairs.forEach((pair) => {
        const colon = pair.indexOf(':')
        const priority = / !important$/.test(pair) ? 'important' : ''
        readDOMMethod(value.style, 'setProperty')(
          pair.slice(0, colon),
          pair.slice(colon + 1).replace(/ !important$/, ''),
          priority,
        )
      })
    })
  } finally {
    disposeContentVisibility(plan)
  }
}

export function disposeContentVisibility(
  plan: ContentVisibilityPlan | undefined,
) {
  if (plan) {
    plan.disposed = true
    plan.targets.length = 0
  }
}
