import {
  copyDOMCollection,
  hasDOMProperty,
  queryCaptureRoot,
  readDOMMethod,
  readDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readDocumentMethod, readDocumentProperty } from './document.js'
import { serializeStyle } from './style-serialization.js'

type Pseudo = '::before' | '::after' | null
const fields = [
  'animation-name',
  'animation-duration',
  'animation-delay',
  'animation-play-state',
  'animation-iteration-count',
  'animation-direction',
  'animation-fill-mode',
  'animation-timing-function',
] as const
type Field = (typeof fields)[number]
type Values = Record<Field, { value: string; priority: string }>
type Frame = { offset: number; transform: string }
interface Snapshot {
  name: string
  pseudo: Pseudo
  time: number
  duration: number
  delay: number
  fill: string
  frames: Frame[]
}
interface Rule {
  kind: 'style' | 'keyframes'
  selector: string
  base: string
  pseudo: Pseudo
  values: Partial<Values>
  text: string
  name: string
}
interface Sheet {
  copy: Element
  text: string
  rules?: Rule[]
}
interface Target {
  copy: HTMLElement
  snapshot: Snapshot
  sourceTransform: string
  baseline?: Values
  helper?: HTMLStyleElement
  helperSelector?: string
  helperText?: string
  helperRules?: Rule[]
}
let serial = 0
const unsupported = Object.freeze({ kind: 'unsupported-css-animation' })
const reject = (): never => {
  throw unsupported
}
const get = <T>(
  prototype: object,
  key: string,
  receiver: object,
): T | undefined => {
  const getter = Object.getOwnPropertyDescriptor(prototype, key)?.get
  return getter ? (Reflect.apply(getter, receiver, []) as T) : undefined
}
const property = (style: CSSStyleDeclaration, name: string) =>
  readDOMMethod(style, 'getPropertyValue')(name)
const inline = (copy: HTMLElement) => readDOMProperty(copy, 'style')
function values(style: CSSStyleDeclaration): Values {
  const result = {} as Values
  fields.forEach((name) => {
    result[name] = {
      value: String(property(style, name)),
      priority: String(readDOMMethod(style, 'getPropertyPriority')(name)),
    }
  })
  return result
}
function time(value: string): number {
  const match = /^([-+]?(?:\d+\.?\d*|\.\d+))(ms|s)$/.exec(value)
  if (!match) return reject()
  const result = Number(match[1]) * (match[2] === 's' ? 1000 : 1)
  return Number.isFinite(result) ? result : reject()
}
function fieldValue(field: Field, value: string): string {
  if (
    !value ||
    /\b(?:var|env)\(/i.test(value) ||
    /^(?:inherit|initial|unset|revert|revert-layer)$/i.test(value) ||
    value.includes(',')
  )
    return reject()
  if (field === 'animation-duration' || field === 'animation-delay') time(value)
  return value
}

// Every allowed compound excludes a newly inserted attribute-free STYLE.
// Structural/state/functional selectors outside an attribute-only :not are
// deliberately unknown. This is a bounded grammar, not a selector rewriter.
function selector(value: string): { base: string; pseudo: Pseudo } {
  if (value.includes('\\')) return reject()
  let pseudo: Pseudo = null
  if (value.endsWith('::before')) pseudo = '::before'
  else if (value.endsWith('::after')) pseudo = '::after'
  const base = pseudo ? value.slice(0, -pseudo.length) : value
  const parts: string[] = []
  let part = ''
  let quote = ''
  let bracket = 0
  let paren = 0
  for (let index = 0; index < base.length; index += 1) {
    const char = base[index]
    if (quote) {
      part += char
      if (char === quote) quote = ''
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      part += char
      continue
    }
    if (char === '[') bracket += 1
    if (char === ']') bracket -= 1
    if (!bracket && char === '(') paren += 1
    if (!bracket && char === ')') paren -= 1
    if (!bracket && !paren && char === ',') return reject()
    if (!bracket && !paren && /[\s>+~]/.test(char)) {
      if (part) parts.push(part)
      part = ''
      continue
    }
    part += char
  }
  if (part) parts.push(part)
  if (quote || bracket || paren || !parts.length) return reject()
  parts.forEach((compound) => {
    const masked = compound
      .replace(/\[([^\]]+)\]/g, (_text, body: string) => {
        const attribute = /^\s*([\w-]+)/.exec(body)?.[1]
        if (!attribute || attribute.toLowerCase() === 'style') return reject()
        return '.attribute'
      })
      .replace(/:not\(\.attribute\)/g, '')
    if (!/^(?:[A-Za-z][\w-]*|\*)?(?:[.#][\w-]+)*$/.test(masked)) return reject()
    const type = /^[A-Za-z][\w-]*/.exec(masked)?.[0]
    // HTML clone.matches() folds type case; final XML SVG matching need not.
    if (type && type !== type.toLowerCase()) return reject()
    if (type?.toLowerCase() === 'style' || (!type && !/[.#]/.test(masked)))
      return reject()
  })
  return { base, pseudo }
}
function parse(text: string): Rule[] {
  // The first domain needs no CSS escapes. Reject before attaching STYLE so
  // escaped @import cannot bypass the lexical resource preflight.
  if (text.includes('\\')) return reject()
  if (
    /@(?:import|layer|supports|media|property|scope|container|namespace|starting-style|font-face)\b/i.test(
      text,
    )
  )
    return reject()
  const doc = readDOMMethod(
    readDocumentProperty(document, 'implementation'),
    'createHTMLDocument',
  )()
  const parser = readDocumentMethod(doc, 'createElement')('style')
  writeDOMProperty(parser, 'textContent', text)
  readDOMMethod(readDocumentProperty(doc, 'head'), 'append')(parser)
  try {
    const sheet = readDOMProperty(parser, 'sheet')
    if (!sheet) return reject()
    const result: Rule[] = []
    Array.from(readDOMProperty(sheet, 'cssRules')).forEach((rule) => {
      if (readDOMProperty(rule, 'type') === CSSRule.KEYFRAMES_RULE) {
        const keyframes = rule as CSSKeyframesRule
        Array.from(readDOMProperty(keyframes, 'cssRules')).forEach((frame) => {
          const style = readDOMProperty(frame as CSSKeyframeRule, 'style')
          if (
            !/^translateX\([-+]?(?:\d+\.?\d*|\.\d+)px\)$/.test(
              property(style, 'transform'),
            ) ||
            Array.from(style).some((name) => name !== 'transform')
          )
            return reject()
        })
        result.push({
          kind: 'keyframes',
          name: String(readDOMProperty(keyframes, 'name')),
          text: String(readDOMProperty(rule, 'cssText')),
          selector: '',
          base: '',
          pseudo: null,
          values: {},
        })
        return
      }
      if (readDOMProperty(rule, 'type') !== CSSRule.STYLE_RULE) return reject()
      const styleRule = rule as CSSStyleRule & { cssRules?: CSSRuleList }
      if (readDOMProperty(styleRule, 'cssRules')?.length) return reject()
      const style = readDOMProperty(styleRule, 'style')
      if (property(style, 'all')) return reject()
      const sel = String(readDOMProperty(styleRule, 'selectorText')),
        parsed = selector(sel)
      const declarations: Partial<Values> = {}
      fields.forEach((field) => {
        const value = property(style, field)
        if (value)
          declarations[field] = {
            value: fieldValue(field, String(value)),
            priority: String(
              readDOMMethod(style, 'getPropertyPriority')(field),
            ),
          }
      })
      result.push({
        kind: 'style',
        selector: sel,
        ...parsed,
        values: declarations,
        text: String(readDOMProperty(rule, 'cssText')),
        name: '',
      })
    })
    return result
  } finally {
    readDOMMethod(parser, 'remove')()
  }
}
function stylesheetLink(node: Element): boolean {
  return String(readDOMMethod(node, 'getAttribute')('rel') || '')
    .toLowerCase()
    .split(/[\t\n\f\r ]+/)
    .includes('stylesheet')
}
function sheetText(node: Element): string {
  const tag = readDOMProperty(node, 'localName')
  const media = readDOMMethod(node, 'getAttribute')('media')
  const type = readDOMMethod(node, 'getAttribute')('type')
  if (
    (media && media.trim() !== 'all') ||
    (type && type.trim().toLowerCase() !== 'text/css')
  )
    return reject()
  if (readDOMProperty(node as HTMLStyleElement, 'disabled')) return reject()
  if (tag === 'style') return String(readDOMProperty(node, 'textContent') || '')
  if (tag !== 'link' || !stylesheetLink(node)) return reject()
  const href = readDOMMethod(node, 'getAttribute')('href') || ''
  if (/[?#]/.test(href)) return reject()
  const match = /^data:text\/css(?:;charset=utf-8)?,([\s\S]*)$/i.exec(href)
  if (!match) return reject()
  const text = decodeURIComponent(match[1])
  if (
    !/;charset=utf-8,/i.test(href) &&
    Array.from(text).some((char) => char.charCodeAt(0) > 127)
  )
    return reject()
  return text
}
function readSnapshot(
  animation: Animation,
  effect: KeyframeEffect,
  pseudo: Pseudo,
): Snapshot {
  const name = get<string>(CSSAnimation.prototype, 'animationName', animation)
  const timing = readDOMMethod(effect, 'getTiming')()
  const computed = readDOMMethod(effect, 'getComputedTiming')()
  const rawFrames = readDOMMethod(effect, 'getKeyframes')()
  const duration = readDOMProperty(timing, 'duration'),
    delay = readDOMProperty(timing, 'delay')
  const current = readDOMProperty(animation, 'currentTime')
  const progress = readDOMProperty(computed, 'progress')
  if (
    !name ||
    typeof current !== 'number' ||
    !Number.isFinite(current) ||
    typeof duration !== 'number' ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    typeof delay !== 'number' ||
    !Number.isFinite(delay) ||
    progress == null ||
    progress <= 0 ||
    progress >= 1 ||
    readDOMProperty(timing, 'direction') !== 'normal' ||
    readDOMProperty(timing, 'iterations') !== 1 ||
    readDOMProperty(timing, 'iterationStart') !== 0 ||
    readDOMProperty(timing, 'endDelay') !== 0 ||
    readDOMProperty(timing, 'easing') !== 'linear' ||
    get<string>(KeyframeEffect.prototype, 'composite', effect) !== 'replace'
  )
    return reject()
  // Exactly one iteration with iterationStart=0: iteration accumulation has
  // no preceding iteration to accumulate, including engines without the getter.
  const frames: Frame[] = []
  for (let i = 0; i < readDOMProperty(rawFrames, 'length'); i += 1) {
    const raw = readDOMProperty(rawFrames, i)
    const offset = readDOMProperty(raw, 'computedOffset'),
      transform = readDOMProperty(raw, 'transform')
    if (
      Object.keys(raw).some(
        (key) =>
          ![
            'offset',
            'computedOffset',
            'easing',
            'composite',
            'transform',
          ].includes(key),
      ) ||
      typeof offset !== 'number' ||
      !Number.isFinite(offset) ||
      typeof transform !== 'string' ||
      !/^translateX\([-+]?(?:\d+\.?\d*|\.\d+)px\)$/.test(transform) ||
      readDOMProperty(raw, 'easing') !== 'linear' ||
      !['auto', 'replace'].includes(String(readDOMProperty(raw, 'composite')))
    )
      return reject()
    frames.push({ offset, transform })
  }
  if (
    frames.some(
      (frame, index) => index > 0 && frame.offset <= frames[index - 1].offset,
    ) ||
    !frames.some((frame) => frame.offset === 0) ||
    !frames.some((frame) => frame.offset === 1)
  )
    return reject()
  // None of the dictionaries/arrays/Animation/Effect above escape this call.
  return {
    name: String(name),
    pseudo,
    time: current,
    duration,
    delay,
    fill: String(readDOMProperty(timing, 'fill')),
    frames,
  }
}
function path(root: Element, target: Element): number[] {
  const result: number[] = []
  let current = target
  const visited = new Set<Element>()
  while (current !== root) {
    if (visited.has(current)) return reject()
    visited.add(current)
    const parent = get<Element | null>(Node.prototype, 'parentElement', current)
    if (!parent) return reject()
    result.unshift(
      copyDOMCollection(
        get<HTMLCollection>(Element.prototype, 'children', parent)!,
      ).indexOf(current),
    )
    current = parent
  }
  return result
}
function at(root: Element, indices: number[]): HTMLElement {
  let current = root
  indices.forEach((index) => {
    const child = get<HTMLCollection>(Element.prototype, 'children', current)?.[
      index
    ]
    if (!child) return reject()
    current = child
  })
  return current as HTMLElement
}

// Copy only data that XMLSerializer observes, never custom-element registry/is
// slots, listeners, observers, prototypes, or JS properties. Parsing/importing
// an existing node can carry registry state, even when its document is inert.
function literalCopy(svg: SVGElement, privateNonce: string): SVGElement {
  // HTML serialization exposes hidden customized-built-in is values that
  // Firefox XMLSerializer can synthesize even after removeAttribute('is').
  const html = get<string>(Element.prototype, 'outerHTML', svg)
  if (html == null || /\sis\s*=/i.test(html)) return reject()
  type Attribute = { namespace: string | null; name: string; value: string }
  type Literal =
    | { parent: number; text: string }
    | {
        parent: number
        namespace: string
        name: string
        attributes: Attribute[]
      }
  const literals: Literal[] = []
  const pending: { node: Node; parent: number }[] = [{ node: svg, parent: -1 }]
  while (pending.length) {
    const { node, parent } = pending.pop()!
    const type = get<number>(Node.prototype, 'nodeType', node)
    if (type === Node.TEXT_NODE) {
      const text = get<string>(Node.prototype, 'nodeValue', node)!
      if (text.includes(privateNonce) || /\battr\(\s*style\b/i.test(text))
        return reject()
      literals.push({ parent, text })
      continue
    }
    if (type !== Node.ELEMENT_NODE) return reject()
    const element = node as Element
    const namespace = get<string | null>(
      Element.prototype,
      'namespaceURI',
      element,
    )
    const local = get<string>(Element.prototype, 'localName', element)!
    if (
      !['http://www.w3.org/1999/xhtml', 'http://www.w3.org/2000/svg'].includes(
        namespace || '',
      ) ||
      local.includes('-') ||
      ['template', 'script'].includes(local.toLowerCase())
    )
      return reject()
    const prefix = get<string | null>(Element.prototype, 'prefix', element)
    const attributes: Attribute[] = []
    const list = get<NamedNodeMap>(Element.prototype, 'attributes', element)!
    copyDOMCollection(list).forEach((attr) => {
      const localName = get<string>(Attr.prototype, 'localName', attr)!
      const attrPrefix = get<string | null>(Attr.prototype, 'prefix', attr)
      if (localName === 'is' && !attrPrefix) return reject()
      const attrNamespace = get<string | null>(
        Attr.prototype,
        'namespaceURI',
        attr,
      )!
      const raw = get<string>(Attr.prototype, 'value', attr)!
      if (raw.includes(privateNonce) || /\battr\(\s*style\b/i.test(raw))
        return reject()
      // The literal is about to be reparsed into a private document.
      const value =
        localName === 'style' &&
        !attrPrefix &&
        !attrNamespace &&
        hasDOMProperty('style', element)
          ? serializeStyle(inline(element as HTMLElement), raw)
          : raw
      if (value.includes(privateNonce) || /\battr\(\s*style\b/i.test(value))
        return reject()
      attributes.push({
        namespace: attrNamespace,
        name: attrPrefix ? `${attrPrefix}:${localName}` : localName,
        value,
      })
    })
    const index = literals.length
    literals.push({
      parent,
      namespace: namespace!,
      name: prefix ? `${prefix}:${local}` : local,
      attributes,
    })
    const children = get<NodeListOf<ChildNode>>(
      Node.prototype,
      'childNodes',
      node,
    )!
    for (let i = children.length - 1; i >= 0; i -= 1)
      pending.push({ node: children[i], parent: index })
  }
  // The new document has never been exposed to callbacks, unlike cloneDocument.
  const doc = readDOMMethod(
    readDocumentProperty(document, 'implementation'),
    'createHTMLDocument',
  )()
  const baseURI = String(
    readDocumentProperty(
      get<Document>(Node.prototype, 'ownerDocument', svg)!,
      'baseURI',
    ),
  )
  const base = readDocumentMethod(doc, 'createElement')('base')
  readDOMMethod(base, 'setAttribute')('href', baseURI)
  readDOMMethod(readDocumentProperty(doc, 'head'), 'append')(base)
  const copies: Node[] = []
  literals.forEach((literal) => {
    let copy: Node
    if ('text' in literal)
      copy = readDocumentMethod(doc, 'createTextNode')(literal.text)
    else {
      const element = readDocumentMethod(doc, 'createElementNS')(
        literal.namespace,
        literal.name,
      )
      literal.attributes.forEach((attr) =>
        readDOMMethod(element, 'setAttributeNS')(
          attr.namespace,
          attr.name,
          attr.value,
        ),
      )
      copy = element
    }
    copies.push(copy)
    if (literal.parent >= 0)
      readDOMMethod(copies[literal.parent], 'appendChild')(copy)
  })
  return copies[0] as SVGElement
}

export class CSSAnimationSnapshots {
  private target?: Target
  private sheets: Sheet[] = []
  private blocked = false
  private prepared = false
  private closed = false

  rememberStylesheet(source: Element, copy: Element) {
    if (this.closed) return
    const tag = readDOMProperty(source, 'localName')
    if (tag !== 'style' && tag !== 'link') return
    if (tag === 'link' && !stylesheetLink(source)) return
    try {
      this.sheets.push({ copy, text: sheetText(source) })
    } catch {
      this.blocked = true
    }
  }

  observe(
    source: HTMLElement,
    copy: HTMLElement,
    style: CSSStyleDeclaration,
    selected?: readonly string[],
    pseudo: Pseudo = null,
  ) {
    if (this.closed) return
    if (
      !property(style, 'animation-name') ||
      property(style, 'animation-name') === 'none'
    )
      return
    try {
      if (
        selected != null ||
        readDOMProperty(source, 'namespaceURI') !==
          'http://www.w3.org/1999/xhtml' ||
        readDOMProperty(source, 'localName') !==
          readDOMProperty(copy, 'localName') ||
        readDOMProperty(source, 'localName').includes('-') ||
        readDOMProperty(source, 'localName') === 'form' ||
        readDOMMethod(source, 'getRootNode')() !==
          readDOMProperty(source, 'ownerDocument') ||
        readDOMProperty(source, 'assignedSlot') ||
        typeof CSSAnimation === 'undefined' ||
        !Object.getOwnPropertyDescriptor(KeyframeEffect.prototype, 'target')
          ?.get ||
        !Object.getOwnPropertyDescriptor(
          KeyframeEffect.prototype,
          'pseudoElement',
        )?.get
      )
        return reject()
      const animations = readDOMMethod(
        source,
        'getAnimations',
      )({ subtree: true })
      let found: Snapshot | undefined
      for (let i = 0; i < readDOMProperty(animations, 'length'); i += 1) {
        const animation = readDOMProperty(animations, i),
          effect = readDOMProperty(animation, 'effect')
        if (
          !effect ||
          get<Element | null>(KeyframeEffect.prototype, 'target', effect) !==
            source ||
          get<string | null>(
            KeyframeEffect.prototype,
            'pseudoElement',
            effect,
          ) !== pseudo
        )
          continue
        if (found) return reject()
        found = readSnapshot(animation, effect as KeyframeEffect, pseudo)
      }
      if (!found) return
      if (this.target) return reject()
      this.target = {
        copy,
        snapshot: found,
        sourceTransform: String(property(style, 'transform')),
      }
    } catch {
      this.blocked = true
    }
  }

  rememberPseudo(
    copy: HTMLElement,
    pseudo: Pseudo,
    helper: HTMLStyleElement,
    helperSelector: string,
  ) {
    if (this.closed) return
    if (this.target?.copy !== copy || this.target.snapshot.pseudo !== pseudo)
      return
    this.target.helper = helper
    this.target.helperSelector = helperSelector
  }

  sealBaseline(copy: HTMLElement) {
    if (this.closed) return
    const target = this.target
    if (!target || target.copy !== copy) return
    try {
      if (target.snapshot.pseudo) {
        if (!target.helper) return reject()
        target.helperText = String(
          readDOMProperty(target.helper, 'textContent') || '',
        )
        target.helperRules = parse(target.helperText)
        const rule = target.helperRules.find(
          (r) => r.selector === target.helperSelector,
        )
        if (!rule || fields.some((field) => !rule.values[field]))
          return reject()
        target.baseline = rule.values as Values
      } else {
        if (property(inline(copy), 'transform') !== target.sourceTransform)
          return reject()
        target.baseline = values(inline(copy))
        if (fields.some((field) => !target.baseline![field].value))
          return reject()
      }
    } catch {
      this.blocked = true
    }
  }

  prepareSources(
    root: HTMLElement,
    sourceOf: (copy: Element) => Element | undefined,
  ) {
    const target = this.target
    if (this.closed || this.blocked || !target) return
    try {
      const source = sourceOf(target.copy)
      if (!source || !target.baseline) return reject()
      const candidates = new Map<Field, string>()
      this.sheets.forEach((sheet) => {
        sheet.rules = parse(sheet.text)
        sheet.rules.forEach((rule) => {
          if (rule.kind === 'keyframes') {
            if (rule.name !== target.snapshot.name) return reject()
            return
          }
          if (
            rule.pseudo !== target.snapshot.pseudo ||
            !Object.keys(rule.values).length
          )
            return
          // An originally inactive source rule could be activated by a hook.
          // Its values must not be blindly replaced with the winner's snapshot.
          if (!readDOMMethod(source, 'matches')(rule.base)) return reject()
          fields.forEach((field) => {
            const declaration = rule.values[field]
            if (!declaration) return
            const value = declaration.value
            if (
              field === 'animation-name' &&
              value !== target.snapshot.name &&
              value !== 'none'
            )
              return reject()
            const canonical =
              field === 'animation-duration' || field === 'animation-delay'
                ? String(time(value))
                : value
            if (candidates.has(field) && candidates.get(field) !== canonical)
              return reject()
            candidates.set(field, canonical)
          })
        })
      })
      if (!readDOMMethod(root, 'contains')(target.copy)) return reject()
      this.prepared = true
    } catch {
      this.blocked = true
    }
  }

  get eligible() {
    return !this.closed && !!this.target && !this.blocked && this.prepared
  }

  transform(svg: SVGElement, check: () => void): SVGElement | undefined {
    check()
    try {
      if (!this.eligible) return undefined
      let result: SVGElement | undefined
      try {
        result = this.makeCopy(svg)
      } catch {
        /* Unknown means unchanged legacy SVG. */
      }
      check()
      return result
    } finally {
      this.clear()
    }
  }

  private makeCopy(svg: SVGElement): SVGElement {
    const target = this.target!
    const dto = target.snapshot,
      baseline = target.baseline!
    // First production domain excludes an existing private layout layer; do not
    // reorder legacy scroll rules or attempt to interpret their all resets.
    if (
      copyDOMCollection(readDOMProperty(svg, 'children')).some(
        (n) => readDOMProperty(n, 'localName') === 'style',
      )
    )
      return reject()
    const fo = copyDOMCollection(readDOMProperty(svg, 'children')).find(
      (n) => readDOMProperty(n, 'localName') === 'foreignObject',
    )
    const root = fo && readDOMProperty(fo, 'firstElementChild')
    if (!root || !readDOMMethod(root, 'contains')(target.copy)) return reject()
    const targetPath = path(root, target.copy)
    const nonce = `hti_animation_${serial++}_${Math.random().toString(36).slice(2)}`
    const prefix = `--${nonce}-`,
      name = `${nonce}_frames`
    const privateField = (field: Field) => prefix + field.slice(10)
    const snapshot: Record<Field, string> = {
      'animation-name': name,
      'animation-duration': `${dto.duration}ms`,
      'animation-delay': `${dto.delay - dto.time}ms`,
      'animation-play-state': 'paused',
      'animation-iteration-count': '1',
      'animation-direction': 'normal',
      'animation-fill-mode': dto.fill,
      'animation-timing-function': 'linear',
    }
    const mapped = (field: Field, value: string, unchanged: boolean) => {
      if (field === 'animation-name' && value === 'none') return 'none'
      if (unchanged) return snapshot[field]
      if (field === 'animation-delay') {
        time(value)
        return value
      }
      if (field === 'animation-play-state' && value === 'paused') return value
      if (field === 'animation-duration' && time(value) === dto.duration)
        return value
      return reject()
    }
    const mirrored: string[] = [],
      seen = new Set<Element>()
    const finalSheets = copyDOMCollection(
      queryCaptureRoot(root, 'querySelectorAll', 'style,link'),
    )
    finalSheets.forEach((copy) => {
      if (
        readDOMProperty(copy, 'localName') === 'link' &&
        !stylesheetLink(copy)
      )
        return
      const text = sheetText(copy)
      if (text.includes(prefix) || text.includes(name)) return reject()
      const rules = parse(text),
        owner = this.sheets.find((sheet) => sheet.copy === copy)
      const initial =
        owner?.rules ||
        (copy === target.helper ? target.helperRules : undefined)
      if (
        initial &&
        (initial.length !== rules.length ||
          initial.some(
            (r, i) =>
              r.kind !== rules[i].kind || r.selector !== rules[i].selector,
          ))
      )
        return reject()
      seen.add(copy)
      rules.forEach((rule, index) => {
        const original = initial?.[index]
        if (rule.kind === 'keyframes') {
          if (
            !original ||
            original.text !== rule.text ||
            rule.name !== dto.name
          )
            return reject()
          return
        }
        if (
          original &&
          fields.some((field) => original.values[field] && !rule.values[field])
        )
          return reject()
        if (rule.pseudo !== dto.pseudo) return
        if (
          original &&
          Object.keys(rule.values).length &&
          !readDOMMethod(target.copy, 'matches')(rule.base)
        )
          return reject()
        if (!readDOMMethod(target.copy, 'matches')(rule.base)) return
        const declarations: string[] = []
        fields.forEach((field) => {
          const item = rule.values[field]
          if (!item) return
          const prior = original?.values[field]
          const unchanged =
            !!prior &&
            prior.value === item.value &&
            prior.priority === item.priority
          declarations.push(
            `${privateField(field)}:${mapped(field, item.value, unchanged)}${item.priority ? '!important' : ''};`,
          )
        })
        if (declarations.length)
          mirrored.push(`${rule.selector}{${declarations.join('')}}`)
      })
    })
    if (
      this.sheets.some((sheet) => !seen.has(sheet.copy)) ||
      (target.helper && !seen.has(target.helper))
    )
      return reject()
    if (
      dto.pseudo &&
      (!target.helperSelector ||
        !readDOMMethod(
          target.copy,
          'matches',
        )(selector(target.helperSelector).base))
    )
      return reject()
    const inlineValues = dto.pseudo ? undefined : values(inline(target.copy))
    const finalInline: Values = {} as Values
    if (inlineValues)
      fields.forEach((field) => {
        const item = inlineValues[field],
          prior = baseline[field]
        fieldValue(field, item.value)
        finalInline[field] = {
          value: mapped(
            field,
            item.value,
            item.value === prior.value && item.priority === prior.priority,
          ),
          priority: item.priority,
        }
      })
    const keyframes = `@keyframes ${name}{${dto.frames.map((f) => `${f.offset * 100}%{transform:${f.transform};animation-timing-function:linear;}`).join('')}}`
    const targetSelector = `:root>foreignObject>${['*:nth-child(1)', ...targetPath.map((i) => `*:nth-child(${i + 1})`)].join('>')}`
    const important = dto.pseudo
      ? `@layer ${nonce}{${targetSelector}${dto.pseudo}{${fields.map((field) => `${field}:var(${privateField(field)})!important;`).join('')}}}`
      : ''
    // No original clone writes occur before or after the literal copy.
    const copy = literalCopy(svg, nonce)
    const doc = get<Document>(Node.prototype, 'ownerDocument', copy)!
    const copyFO = copyDOMCollection(readDOMProperty(copy, 'children')).find(
      (n) => readDOMProperty(n, 'localName') === 'foreignObject',
    )!
    const copiedTarget = at(
      readDOMProperty(copyFO, 'firstElementChild')!,
      targetPath,
    )
    if (inlineValues) {
      const style = inline(copiedTarget)
      fields.forEach((field) =>
        readDOMMethod(style, 'setProperty')(
          privateField(field),
          finalInline[field].value,
          finalInline[field].priority,
        ),
      )
      fields.forEach((field) =>
        readDOMMethod(style, 'setProperty')(
          field,
          `var(${privateField(field)})`,
          'important',
        ),
      )
    }
    const style = readDocumentMethod(doc, 'createElementNS')(
      'http://www.w3.org/2000/svg',
      'style',
    )
    writeDOMProperty(
      style,
      'textContent',
      `${important}\n${keyframes}\n${mirrored.join('\n')}`,
    )
    readDOMMethod(copy, 'insertBefore')(
      style,
      readDOMProperty(copy, 'firstChild'),
    )
    return copy
  }

  clear() {
    this.closed = true
    this.target = undefined
    this.sheets = []
    this.prepared = false
    this.blocked = true
  }
}
