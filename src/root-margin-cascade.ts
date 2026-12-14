import { getRootLayerContext } from './root-layer-context.js'
import { resolveNestedSelector } from './css-nesting.js'
import { readDOMMethod, readDOMProperty, writeDOMProperty } from './dom.js'
import {
  elementProperty,
  elementStyle,
  nodeProperty,
  nodeRoot,
} from './style-parent.js'
const physical = [
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
] as const
type Property = (typeof physical)[number]
interface TargetInput {
  source: Element
  properties: readonly Property[]
}
interface TargetDTO {
  key: number
  properties: readonly Property[]
}
interface Declaration {
  start: number
  end: number
  property: string
  priority: string
  values: readonly { property: Property; value: string }[]
}
interface Rule {
  start: number
  end: number
  selector: string
  canonical: string
  restoreSelector?: string
  declarations: Declaration[]
}
interface MarginDTO {
  id: number
  key: string
  selector: string
  branches: readonly string[]
  priority: string
  properties: readonly Property[]
  matches: readonly (readonly number[])[]
}
interface StyleDTO {
  text: string
  margins: readonly MarginDTO[]
  rules: readonly Rule[]
  layered: boolean
  nested: boolean
}
interface ParsedStyles {
  rules: Rule[]
  layered: boolean
  nested: boolean
}
interface BoundTarget {
  key: number
  clone: HTMLElement
  properties: Property[]
}
interface BoundStyle {
  clone: Element
  dto: StyleDTO
}
export interface MarginCascadePlan {
  readonly sourceTargets: WeakMap<Element, TargetDTO>
  readonly sourceStyles: WeakMap<Element, StyleDTO>
  readonly targets: BoundTarget[]
  readonly styles: BoundStyle[]
  readonly margins: readonly MarginDTO[]
  readonly inputs: readonly StyleDTO[]
  readonly layerContext: string | undefined
  readonly nonce: string
  disposed: boolean
}
/** Quotes/comments/functions are opaque, including every URL. */
function boundaries(text: string, from: number, to: number, wanted: string) {
  const found: number[] = []
  let quote = '',
    comment = false,
    round = 0,
    square = 0
  for (let i = from; i < to; i += 1) {
    const c = text[i],
      next = text[i + 1]
    if (comment) {
      if (c === '*' && next === '/') {
        comment = false
        i += 1
      }
      continue
    }
    if (c === '\\') {
      i += 1
      continue
    }
    if (quote) {
      if (c === quote) quote = ''
      continue
    }
    if (c === '/' && next === '*') {
      comment = true
      i += 1
      continue
    }
    if (c === '"' || c === "'") {
      quote = c
      continue
    }
    if (c === '(') round += 1
    if (c === ')') round -= 1
    if (c === '[') square += 1
    if (c === ']') square -= 1
    if (!round && !square && wanted.includes(c)) found.push(i)
  }
  return quote || comment || round || square ? undefined : found
}
const trivia = (value: string) => value.replace(/\/\*[\s\S]*?\*\//g, '').trim()
export const rootCascadeKey = (
  selector: string,
  property: string,
  values: readonly string[],
  priority: string,
) => [selector, property, ...values, priority].join('\0')
const keyFor = (selector: string, declaration: Declaration) =>
  rootCascadeKey(
    selector,
    declaration.property,
    declaration.values.map(({ value }) => value),
    declaration.priority,
  )
const scalar = (value: string) => {
  const match = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(px)?$/i.exec(value)
  const number = match ? Number(match[1]) : NaN
  return match && Number.isFinite(number) && (match[2] || number === 0)
    ? `${number}px`
    : undefined
}
const method = <T extends object>(
  prototype: object,
  name: string,
  receiver: T,
  args: unknown[],
) => {
  const call = Object.getOwnPropertyDescriptor(prototype, name)?.value
  return typeof call === 'function'
    ? Reflect.apply(call, receiver, args)
    : undefined
}
const matches = (node: Element, selector: string) =>
  Boolean(method(Element.prototype, 'matches', node, [selector]))
const contains = (root: Element, node: Element) =>
  Boolean(method(Node.prototype, 'contains', root, [node]))
function parse(text: string): ParsedStyles | undefined {
  try {
    return parseRules(text)
  } catch {
    // An unavailable parser is outside this optional normalization domain.
    return
  }
}
export function readRootStyleRules<T>(
  text: string,
  read: (rules: CSSRuleList) => T,
): T | undefined {
  const xml = new DOMParser().parseFromString(
    '<svg xmlns="http://www.w3.org/2000/svg"/>',
    'image/svg+xml',
  )
  const style = readDOMMethod(xml, 'createElementNS')(
    'http://www.w3.org/2000/svg',
    'style',
  ) as SVGStyleElement
  writeDOMProperty(style, 'textContent', text)
  readDOMMethod(readDOMProperty(xml, 'documentElement'), 'appendChild')(style)
  try {
    const sheet = readDOMProperty(style, 'sheet')
    if (sheet) return read(readDOMProperty(sheet, 'cssRules'))
  } finally {
    readDOMMethod(style, 'remove')()
  }
}
function parseRules(text: string): ParsedStyles | undefined {
  return readRootStyleRules(text, (nativeRules) => {
    const result: Rule[] = []
    let layered = false,
      nested = false
    const visit = (
      nativeRules: CSSRuleList,
      from: number,
      to: number,
      parent?: string,
    ): boolean => {
      const marks = boundaries(text, from, to, '{};')
      if (!marks) return false
      let previous = from,
        index = 0,
        n = 0
      while (n < marks.length) {
        const open = marks[n]
        const parsed = readDOMProperty(nativeRules, index++)
        if (!parsed) return false
        const selector = text.slice(previous, open).trim()
        const header = trivia(selector)
        if (text[open] === ';') {
          if (
            !/^@layer\s/i.test(header) ||
            !/^@layer\s/i.test(readDOMProperty(parsed, 'cssText')) ||
            readDOMProperty(parsed as CSSGroupingRule, 'cssRules')
          )
            return false
          layered = true
          previous = open + 1
          n += 1
          continue
        }
        if (text[open] !== '{') return false
        let depth = 1,
          end = n + 1
        while (end < marks.length && depth) {
          if (text[marks[end]] === '{') depth += 1
          if (text[marks[end]] === '}') depth -= 1
          if (depth) end += 1
        }
        if (depth) return false
        const close = marks[end]
        if (/^@layer(?:\s|$)/i.test(header)) {
          if (parent) return false
          const children = readDOMProperty(
            parsed as CSSGroupingRule,
            'cssRules',
          ) as CSSRuleList | undefined
          if (!children || !visit(children, open + 1, close)) return false
          layered = true
        } else {
          if (
            !header ||
            header.startsWith('@') ||
            (!parent && selector.includes('/*')) ||
            readDOMProperty(parsed, 'type') !== 1
          )
            return false
          const authored = readDOMProperty(
            parsed as CSSStyleRule,
            'selectorText',
          )
          const canonical = parent
            ? resolveNestedSelector(authored, parent)
            : authored
          // Inline baseline removal is observable by literal style-attribute rules.
          if (/\[\s*(?:[^\]"']*\|)?style(?:\s|[~|^$*]?=|\])/i.test(canonical))
            return false
          const css = readDOMProperty(parsed as CSSStyleRule, 'style')
          const children = readDOMProperty(
            parsed as CSSStyleRule & { cssRules?: CSSRuleList },
            'cssRules',
          )
          const hasChildren =
            children && readDOMProperty(children, 'length') > 0
          const unsafeSelector =
            /:((?!first-of-type\b)[\w-])/.test(authored) ||
            /(^|[\s>+~])([A-Z][\w-]*)/.test(authored) ||
            /\[\s*[A-Z]/.test(authored)
          if (
            marks
              .slice(n + 1, end)
              .some((at) => text[at] === '{' || text[at] === '}')
          ) {
            // Only declaration-free, static style containers are qualified.
            // Mixed declarations/CSSNestedDeclarations and group rules remain
            // outside this bounded parser; native CSSOM must agree with spans.
            const relations = boundaries(
              authored,
              0,
              authored.length,
              ',>+~ \n\t\r\f',
            )
            if (
              !hasChildren ||
              readDOMProperty(css, 'length') ||
              unsafeSelector ||
              !relations ||
              relations.length ||
              !visit(children, open + 1, close, canonical)
            )
              return false
            nested = true
            previous = close + 1
            n = end + 1
            continue
          }
          if (hasChildren) return false
          if (readDOMMethod(css, 'getPropertyValue')('all')) return false
          if (
            [
              'margin-block-start',
              'margin-block-end',
              'margin-inline-start',
              'margin-inline-end',
            ].some((p) => readDOMMethod(css, 'getPropertyValue')(p))
          )
            return false
          const semis = boundaries(text, open + 1, close, ';')
          if (!semis) return false
          const declarations: Declaration[] = [],
            covered = new Set<string>()
          let start = open + 1
          let expandedShorthand = false
          let escapedProperty = false
          {
            const items0 = [...semis, close]
            for (let index0 = 0; index0 < items0.length; index0++) {
              const end = items0[index0]
              const colons = boundaries(text, start, end, ':')
              if (!colons) return false
              if (colons.length) {
                const colon = colons[0],
                  property = trivia(text.slice(start, colon)).toLowerCase()
                escapedProperty ||= property.includes('\\')
                if (
                  property === 'margin' ||
                  physical.includes(property as Property)
                ) {
                  if (text.slice(start, end).includes('/*')) return false
                  const raw = trivia(text.slice(colon + 1, end))
                  const priority = /!\s*important\s*$/i.test(raw)
                    ? 'important'
                    : ''
                  const authored = raw.replace(/!\s*important\s*$/i, '').trim()
                  const uniform = scalar(authored)
                  const properties =
                    property === 'margin' ? physical : [property as Property]
                  if (!uniform) {
                    const components = authored.split(/\s+/)
                    if (
                      property !== 'margin' ||
                      components.length > physical.length ||
                      !components.every(scalar)
                    )
                      return false
                    expandedShorthand = true
                  }
                  const values: { property: Property; value: string }[] = []
                  // The native parser supplies the shorthand's actual longhands.
                  // Reject overlapping declarations so these values have one owner.
                  for (let index = 0; index < properties.length; index += 1) {
                    const side = properties[index]
                    if (covered.has(side)) return false
                    const value =
                      uniform ||
                      scalar(readDOMMethod(css, 'getPropertyValue')(side))
                    if (
                      !value ||
                      (!uniform &&
                        readDOMMethod(css, 'getPropertyPriority')(side) !==
                          priority)
                    )
                      return false
                    covered.add(side)
                    values.push({ property: side, value })
                  }
                  declarations.push({
                    start,
                    end: end < close ? end + 1 : end,
                    property,
                    priority,
                    values,
                  })
                }
              }
              start = end + 1
            }
          }
          // Escaped properties can hide a second shorthand longhand owner.
          if (expandedShorthand && escapedProperty) return false
          if (
            physical.some(
              (p) =>
                Boolean(readDOMMethod(css, 'getPropertyValue')(p)) !==
                covered.has(p),
            )
          )
            return false
          if (declarations.length && unsafeSelector) return false

          result.push({
            start: previous,
            end: close + 1,
            selector: parent ? canonical : selector,
            canonical,
            restoreSelector: parent ? selector : undefined,
            declarations,
          })
        }
        previous = close + 1
        n = end + 1
      }
      return (
        index === readDOMProperty(nativeRules, 'length') &&
        !trivia(text.slice(previous, to))
      )
    }
    return visit(nativeRules, 0, text.length) && !(nested && layered)
      ? { rules: result, layered, nested }
      : undefined
  })
}
export function prepareMarginCascade(
  root: HTMLElement,
  inputs: readonly TargetInput[],
): MarginCascadePlan | undefined {
  // These adapters change element identity/type before user hooks.
  if (
    ['canvas', 'video', 'iframe'].includes(elementProperty(root, 'localName'))
  )
    return
  const sourceRoot = nodeRoot(root)
  const owner = nodeProperty(root, 'ownerDocument')!
  if (
    !sourceRoot ||
    nodeProperty(sourceRoot, 'nodeType') !== Node.DOCUMENT_NODE ||
    readDOMProperty(owner, 'compatMode') !== 'CSS1Compat'
  )
    return
  const styles = method(Element.prototype, 'querySelectorAll', root, [
    'style,link',
  ]) as NodeListOf<Element>
  // Do not create a parser for ordinary roots without a retained important
  // margin. Source CSSOM is inspected synchronously and is never kept in DTOs.
  let hasImportant = false
  try {
    for (let index = 0; index < readDOMProperty(styles, 'length'); index += 1) {
      const sourceStyle = readDOMProperty(styles, index)
      if (elementProperty(sourceStyle, 'localName') !== 'style') return
      const type = readDOMMethod(sourceStyle, 'getAttribute')('type')
      const media = readDOMMethod(sourceStyle, 'getAttribute')('media')
      if (
        (type && type.toLowerCase() !== 'text/css') ||
        (media && media.toLowerCase() !== 'all')
      )
        return
      const sheet = readDOMProperty(sourceStyle as HTMLStyleElement, 'sheet')
      if (!sheet || readDOMProperty(sheet, 'disabled')) return
      const inspect = (rules: CSSRuleList): boolean => {
        for (
          let index = 0;
          index < readDOMProperty(rules, 'length');
          index += 1
        ) {
          const rule = readDOMProperty(rules, index)
          if (readDOMProperty(rule, 'type') === 1) {
            const declaration = readDOMProperty(rule as CSSStyleRule, 'style')
            if (
              physical.some(
                (property) =>
                  readDOMMethod(
                    declaration,
                    'getPropertyPriority',
                  )(property) === 'important',
              )
            )
              hasImportant = true
            const children = readDOMProperty(
              rule as CSSStyleRule & { cssRules?: CSSRuleList },
              'cssRules',
            )
            if (children && readDOMProperty(children, 'length')) {
              if (readDOMProperty(declaration, 'length') || !inspect(children))
                return false
            }
          } else {
            if (!/^@layer(?:\s|\{)/i.test(readDOMProperty(rule, 'cssText')))
              return false
            const children = readDOMProperty(
              rule as CSSGroupingRule,
              'cssRules',
            ) as CSSRuleList | undefined
            if (children && !inspect(children)) return false
          }
        }
        return true
      }
      if (!inspect(readDOMProperty(sheet, 'cssRules'))) return
    }
  } catch {
    return
  }
  if (!hasImportant) return
  const sourceTargets = new WeakMap<Element, TargetDTO>(),
    sourceStyles = new WeakMap<Element, StyleDTO>()
  const all: MarginDTO[] = [],
    seen = new Set<string>()
  const rootId = method(Element.prototype, 'getAttribute', root, ['id']) as
    string | null
  let anchor =
    rootId && /^[A-Za-z_][A-Za-z0-9_-]*$/.test(rootId)
      ? '#' + rootId
      : undefined
  if (anchor) {
    const identified = method(Document.prototype, 'querySelectorAll', owner, [
      anchor,
    ]) as NodeListOf<Element>
    if (readDOMProperty(identified, 'length') !== 1) anchor = undefined
  }
  let id = 0
  const styleInputs: StyleDTO[] = []
  inputs.forEach((input, index) =>
    sourceTargets.set(input.source, {
      key: index,
      properties: input.properties,
    }),
  )
  for (let s = 0; s < readDOMProperty(styles, 'length'); s += 1) {
    const style = readDOMProperty(styles, s)
    if (elementProperty(style, 'localName') !== 'style') return
    const type = readDOMMethod(style, 'getAttribute')('type')
    const media = readDOMMethod(style, 'getAttribute')('media')
    if (
      (type && type.toLowerCase() !== 'text/css') ||
      (media && media.toLowerCase() !== 'all')
    )
      return
    const text = nodeProperty(style, 'textContent') || '',
      parsed = parse(text)
    if (!parsed) return
    const rules = parsed.rules
    const margins: MarginDTO[] = []
    {
      const items1 = rules
      for (let index1 = 0; index1 < items1.length; index1++) {
        const rule = items1[index1]
        const items2 = rule.declarations
        for (let index2 = 0; index2 < items2.length; index2++) {
          const declaration = items2[index2]
          const key = keyFor(rule.canonical, declaration)
          // A duplicate cannot later be assigned source ownership by its value.
          if (seen.has(`${s}\0${key}`)) return
          seen.add(`${s}\0${key}`)
          const branchesAt = boundaries(
            rule.selector,
            0,
            rule.selector.length,
            ',',
          )
          if (!branchesAt) return
          const branches: string[] = []
          let start = 0
          {
            const items3 = [...branchesAt, rule.selector.length]
            for (let index3 = 0; index3 < items3.length; index3++) {
              const end = items3[index3]
              branches.push(rule.selector.slice(start, end).trim())
              start = end + 1
            }
          }
          // Detaching cannot be mistaken for an author activating a new rule.
          // Ancestor-dependent selectors need a unique captured-root anchor.
          for (
            let branchIndex = 0;
            branchIndex < branches.length;
            branchIndex += 1
          ) {
            const branch = branches[branchIndex]
            const relations = boundaries(
              branch,
              0,
              branch.length,
              '>+~ \n\t\r\f',
            )
            if (!relations) return
            if (relations.length) {
              const branchAnchor =
                anchor && rule.restoreSelector ? `:is(${anchor})` : anchor
              if (!branchAnchor || !branch.startsWith(branchAnchor)) return
              const rest = branch.slice(relations[0]).trimStart()
              if (rest.startsWith('+') || rest.startsWith('~')) return
              const afterId = branch[branchAnchor.length]
              if (afterId && /[A-Za-z0-9_-]/.test(afterId)) return
            } else if (branch.includes(':first-of-type')) return
          }
          const matched = branches.map((branch) =>
            inputs
              .map((input, index) =>
                matches(input.source, branch) ? index : -1,
              )
              .filter((index) => index >= 0),
          )
          const item: MarginDTO = {
            id: ++id,
            key,
            selector: rule.selector,
            branches,
            priority: declaration.priority,
            properties: declaration.values.map(({ property }) => property),
            matches: matched,
          }
          margins.push(item)
          all.push(item)
        }
      }
    }
    const dto = {
      text,
      margins,
      rules,
      layered: parsed.layered,
      nested: parsed.nested,
    }
    sourceStyles.set(style, dto)
    styleInputs.push(dto)
  }
  if (!all.some((item) => item.priority === 'important')) return
  const layerContext = getRootLayerContext(root)
  // Nested layer replay needs a separate proof. Keep both unknown external
  // layer context and any layer/nesting combination on the original path.
  if (
    styleInputs.some((input) => input.nested) &&
    (styleInputs.some((input) => input.layered) || layerContext !== '')
  )
    return
  if (layerContext === undefined && styleInputs.some((input) => input.layered))
    return
  return {
    sourceTargets,
    sourceStyles,
    targets: [],
    styles: [],
    margins: all,
    inputs: styleInputs,
    layerContext,
    nonce: Math.random().toString(36).slice(2),
    disposed: false,
  }
}
export function bindMarginStyle(
  plan: MarginCascadePlan | undefined,
  source: Element,
  clone: HTMLElement,
) {
  const dto = plan?.sourceStyles.get(source)
  if (plan && !plan.disposed && dto) plan.styles.push({ clone, dto })
}
export function bindMarginTarget(
  plan: MarginCascadePlan | undefined,
  source: Element,
  clone: HTMLElement,
  properties: readonly Property[],
) {
  const dto = plan?.sourceTargets.get(source)
  if (!plan || plan.disposed || !dto) return false
  const known = plan.targets.find((target) => target.clone === clone)
  if (known)
    properties.forEach((p) => {
      if (!known.properties.includes(p)) known.properties.push(p)
    })
  else plan.targets.push({ key: dto.key, clone, properties: [...properties] })
  return true
}
function path(root: Element, target: Element): string | undefined {
  const parts: number[] = []
  let node = target
  while (node !== root) {
    const parent = nodeProperty(node, 'parentElement')
    if (!parent) return
    const children = elementProperty(parent, 'children')
    let index = -1
    for (let i = 0; i < readDOMProperty(children, 'length'); i += 1)
      if (readDOMProperty(children, i) === node) index = i + 1
    if (index < 0) return
    parts.unshift(index)
    node = parent
  }
  return (
    '*|*:root > *|foreignObject > *|*:nth-child(1)' +
    parts.map((index) => ` > *|*:nth-child(${index})`).join('')
  )
}
const suffix = (selector: string, paths: readonly string[]) => {
  const commas = boundaries(selector, 0, selector.length, ',')!
  const result: string[] = []
  let start = 0
  {
    const items4 = [...commas, selector.length]
    for (let index4 = 0; index4 < items4.length; index4++) {
      const end = items4[index4]
      result.push(
        `${selector.slice(start, end).trim()}:not(:where(${paths.join(',')}))`,
      )
      start = end + 1
    }
  }
  return result.join(',')
}
const channel = (
  plan: MarginCascadePlan,
  target: BoundTarget,
  property: Property,
  kind: string,
) => `--hti-${plan.nonce}-${target.key}-${property}-${kind}`
function restoreInline(plan: MarginCascadePlan) {
  {
    const items5 = plan.targets
    for (let index5 = 0; index5 < items5.length; index5++) {
      const target = items5[index5]
      const style = elementStyle(target.clone)
      {
        const items6 = target.properties
        for (let index6 = 0; index6 < items6.length; index6++) {
          const property = items6[index6]
          const logical =
            property === 'margin-top'
              ? 'margin-block-start'
              : property === 'margin-bottom'
                ? 'margin-block-end'
                : property === 'margin-left'
                  ? 'margin-inline-start'
                  : 'margin-inline-end'
          if (
            !readDOMMethod(style, 'getPropertyValue')(property) &&
            !readDOMMethod(style, 'getPropertyValue')(logical) &&
            !readDOMMethod(style, 'getPropertyValue')('margin')
          )
            readDOMMethod(style, 'setProperty')(property, '0px')
        }
      }
    }
  }
}
/** Run after resource embedding; only clone refs/primitive source DTOs are owned. */
export function finishMarginCascade(
  plan: MarginCascadePlan | undefined,
  root: HTMLElement,
) {
  if (!plan || plan.disposed) return
  try {
    if (nodeProperty(root, 'isConnected')) {
      restoreInline(plan)
      return
    }
    const targets = plan.targets.filter((target) =>
      contains(root, target.clone),
    )
    const styles = plan.styles.filter((style) => contains(root, style.clone))
    if (!targets.length || !styles.length) {
      restoreInline(plan)
      return
    }
    const paths = new Map<BoundTarget, string>()
    {
      const items7 = targets
      for (let index7 = 0; index7 < items7.length; index7++) {
        const target = items7[index7]
        const value = path(root, target.clone)
        if (!value) {
          restoreInline(plan)
          return
        }
        paths.set(target, value)
      }
    }
    let layered = plan.inputs.some((input) => input.layered)
    let nested = plan.inputs.some((input) => input.nested)
    const output: {
      style: Element
      text: string
    }[] = []
    {
      const items8 = styles
      for (let index8 = 0; index8 < items8.length; index8++) {
        const bound = items8[index8]
        const text = nodeProperty(bound.clone, 'textContent') || '',
          parsed = parse(text)
        if (!parsed) {
          restoreInline(plan)
          return
        }
        const rules = parsed.rules
        layered ||= parsed.layered
        nested ||= parsed.nested
        const prior = new Map(bound.dto.margins.map((item) => [item.key, item]))
        const counts = new Map<string, number>()
        {
          const items9 = rules
          for (let index9 = 0; index9 < items9.length; index9++) {
            const rule = items9[index9]
            const items10 = rule.declarations
            for (let index10 = 0; index10 < items10.length; index10++) {
              const declaration = items10[index10]
              const key = keyFor(rule.canonical, declaration)
              counts.set(key, (counts.get(key) || 0) + 1)
            }
          }
        }
        if (
          Array.from(counts).some(
            ([key, count]) => prior.has(key) && count !== 1,
          )
        ) {
          restoreInline(plan)
          return
        }
        const edits: {
          start: number
          end: number
          value: string
        }[] = []
        {
          const items11 = rules
          for (let index11 = 0; index11 < items11.length; index11++) {
            const rule = items11[index11]
            const restores: string[] = []
            {
              const items12 = rule.declarations
              for (let index12 = 0; index12 < items12.length; index12++) {
                const declaration = items12[index12]
                const old = prior.get(keyFor(rule.canonical, declaration))
                if (!old) continue // New/changed author declaration stays literal.
                const declarations: string[] = []
                {
                  const items13 = declaration.values
                  for (let index13 = 0; index13 < items13.length; index13++) {
                    const { property, value } = items13[index13]
                    const affected = targets.filter((target) =>
                      target.properties.includes(property),
                    )
                    if (!affected.length) {
                      declarations.push(
                        `${property}:${value}${declaration.priority ? '!important' : ''};`,
                      )
                      continue
                    }
                    {
                      const items14 = affected
                      for (
                        let index14 = 0;
                        index14 < items14.length;
                        index14++
                      ) {
                        const target = items14[index14]
                        const initial = channel(
                            plan,
                            target,
                            property,
                            'initial',
                          ),
                          active = channel(plan, target, property, 'active')
                        declarations.push(
                          `${active}:calc(${value} * min(1,max(calc(var(${initial},0) - ${old.id}),calc(${old.id} - var(${initial},0)))))${declaration.priority ? '!important' : ''};`,
                        )
                      }
                    }
                    restores.push(
                      `${suffix(
                        rule.restoreSelector || rule.selector,
                        affected.map((target) => paths.get(target)!),
                      )}{${property}:${value}${declaration.priority ? '!important' : ''}}`,
                    )
                  }
                }
                edits.push({
                  start: declaration.start,
                  end: declaration.end,
                  value: declarations.join(''),
                })
              }
            }
            if (restores.length)
              edits.push({
                start: rule.end,
                end: rule.end,
                value: restores.join(''),
              })
          }
        }
        edits.sort((a, b) => b.start - a.start)
        let next = text
        {
          const items15 = edits
          for (let index15 = 0; index15 < items15.length; index15++) {
            const edit = items15[index15]
            next = next.slice(0, edit.start) + edit.value + next.slice(edit.end)
          }
        }
        output.push({ style: bound.clone, text: next })
      }
    }
    if (
      (layered && plan.layerContext === undefined) ||
      (nested && (layered || plan.layerContext !== ''))
    ) {
      restoreInline(plan)
      return
    }
    const helpers: string[] = [],
      reset: string[] = []
    {
      const items16 = targets
      for (let index16 = 0; index16 < items16.length; index16++) {
        const target = items16[index16]
        const items17 = target.properties
        for (let index17 = 0; index17 < items17.length; index17++) {
          const property = items17[index17]
          const initial = channel(plan, target, property, 'initial'),
            active = channel(plan, target, property, 'active'),
            targetPath = paths.get(target)!
          reset.push(
            layered
              ? `:where(${targetPath}){${property}:var(${active},0px)}`
              : `:where(${targetPath}){${initial}:0;${active}:0px;${property}:var(${active})}`,
          )
          {
            const items18 = plan.margins
            for (let index18 = 0; index18 < items18.length; index18++) {
              const old = items18[index18]
              if (old.properties.includes(property)) {
                old.branches.forEach((branch, index) => {
                  if (old.matches[index].includes(target.key))
                    helpers.push(
                      `:is(${branch},:where(${targetPath})){${initial}:${old.id}${old.priority ? '!important' : ''}}`,
                    )
                })
              }
            }
          }
        }
      }
    }
    // No new DOM node/attribute; helper channels are private to these rules.
    if (layered) {
      // Replay only source identity channels in a private layer tree. This lets
      // the browser preserve named/anonymous layer order and !important reversal
      // without adding or reordering any of the author's layers.
      const baseline = plan.inputs
        .map((input) => {
          let text = input.text
          for (let index = input.rules.length - 1; index >= 0; index -= 1) {
            const rule = input.rules[index]
            const replacement: string[] = []
            for (
              let declarationIndex = 0;
              declarationIndex < rule.declarations.length;
              declarationIndex += 1
            ) {
              const declaration = rule.declarations[declarationIndex]
              const old = input.margins.find(
                (item) => item.key === keyFor(rule.canonical, declaration),
              )!
              for (
                let targetIndex = 0;
                targetIndex < targets.length;
                targetIndex += 1
              ) {
                const target = targets[targetIndex]
                for (
                  let propertyIndex = 0;
                  propertyIndex < target.properties.length;
                  propertyIndex += 1
                ) {
                  const property = target.properties[propertyIndex]
                  if (!old.properties.includes(property)) continue
                  old.branches.forEach((branch, branchIndex) => {
                    if (old.matches[branchIndex].includes(target.key))
                      replacement.push(
                        `:is(${branch},:where(${paths.get(target)!})){${channel(plan, target, property, 'initial')}:${old.id}${old.priority ? '!important' : ''}}`,
                      )
                  })
                }
              }
            }
            text =
              text.slice(0, rule.start) +
              replacement.join('') +
              text.slice(rule.end)
          }
          return text
        })
        .join('')
      output[0].text =
        `@layer hti-${plan.nonce}-reset{${reset.join('')}}` +
        plan.layerContext +
        output[0].text +
        `@layer hti-${plan.nonce}-source{${plan.layerContext}${baseline}}`
    } else output[0].text = reset.join('') + output[0].text + helpers.join('')
    {
      const items19 = output
      for (let index19 = 0; index19 < items19.length; index19++) {
        const item = items19[index19]
        writeDOMProperty(item.style, 'textContent', item.text)
      }
    }
  } finally {
    plan.disposed = true
    plan.targets.length = 0
    plan.styles.length = 0
  }
}
export function disposeMarginCascade(plan: MarginCascadePlan | undefined) {
  if (plan) {
    plan.disposed = true
    plan.targets.length = 0
    plan.styles.length = 0
  }
}
