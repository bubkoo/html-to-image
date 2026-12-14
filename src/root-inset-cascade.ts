import { readDocumentProperty } from './document.js'
import {
  copyDOMCollection,
  readDOMMethod,
  readDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readRootStyleRules, rootCascadeKey } from './root-margin-cascade.js'
import { elementStyle, nodeProperty, nodeRoot } from './style-parent.js'
import { getTask } from './task.js'
import type { Options } from './types.js'

const sides = ['left', 'right', 'top', 'bottom'] as const
type Side = (typeof sides)[number]
const aliases = [
  'inset-block-start',
  'inset-block-end',
  'inset-inline-start',
  'inset-inline-end',
  'inset-block',
  'inset-inline',
  'all',
]
const copiedInset =
  /^(?:left|right|top|bottom|inset(?:-(?:block|inline)(?:-(?:start|end))?)?)$/
const styleAttribute = /\[\s*(?:[^\]"']*\|)?style(?:\s|[~|^$*]?=|\])/i
const simpleSelector = /^(?:[a-z][a-z0-9-]*|\*)?(?:[.#][A-Za-z_-][\w-]*)*$/
type Rank = readonly [number, number, number, number, number]
interface Declaration {
  owner: Element
  key: string
  side: Side
  priority: string
  value: string
  rank: Rank
}

export interface RetainedInsetPlan {
  readonly sourceWinners: ReadonlyMap<Side, Declaration>
  readonly sourceInline: readonly Declaration[]
  readonly baseline: readonly {
    name: string
    value: string
    priority: string
  }[]
}

function matches(node: Element, selector: string) {
  return Reflect.apply(Element.prototype.matches, node, [selector]) as boolean
}

function styleNodes(root: Element) {
  return copyDOMCollection<Element>(
    Reflect.apply(Element.prototype.querySelectorAll, root, [
      'style,link[rel~="stylesheet" i]',
    ]),
  )
}

function readDeclaration(
  owner: Element,
  style: CSSStyleDeclaration,
  side: Side,
  selector: string,
  weight: readonly [number, number, number, number],
) {
  const value = readDOMMethod(style, 'getPropertyValue')(side)
  if (!value) return
  const priority = readDOMMethod(style, 'getPropertyPriority')(side)
  return {
    owner,
    key: rootCascadeKey(selector, side, [value], priority),
    side,
    value,
    priority,
    rank: [Number(Boolean(priority)), ...weight] as Rank,
  }
}

function hasUnresolvedInsets(style: CSSStyleDeclaration) {
  const value = readDOMMethod(style, 'getPropertyValue')
  return (
    aliases.some((name) => value(name)) ||
    (value('inset') && sides.some((name) => !value(name)))
  )
}

function inlineDeclarations(root: HTMLElement, owner: Element = root) {
  const style = elementStyle(root)
  if (hasUnresolvedInsets(style)) return
  return sides.flatMap((side) => {
    const declaration = readDeclaration(owner, style, side, '', [1, 0, 0, 0])
    return declaration ? [declaration] : []
  })
}

function rulesFor(root: Element, owner: Element, rules: CSSRuleList) {
  const declarations: Declaration[] = []
  const keys = new Set<string>()
  for (let index = 0; index < readDOMProperty(rules, 'length'); index += 1) {
    const rule = readDOMProperty(rules, index)
    if (readDOMProperty(rule, 'type') !== 1) return
    const styleRule = rule as CSSStyleRule
    const selector = readDOMProperty(styleRule, 'selectorText')
    if (
      styleAttribute.test(selector) ||
      readDOMProperty(styleRule, 'cssRules')?.length
    )
      return
    const style = readDOMProperty(styleRule, 'style')
    const value = readDOMMethod(style, 'getPropertyValue')
    if (hasUnresolvedInsets(style)) return
    if (!sides.some((side) => value(side))) continue
    if (!simpleSelector.test(selector)) return
    if (!matches(root, selector)) continue
    const weight = [
      0,
      (selector.match(/#/g) || []).length,
      (selector.match(/\./g) || []).length,
      Number(/^[a-z]/.test(selector)),
    ] as const
    for (let index = 0; index < sides.length; index += 1) {
      const side = sides[index]
      const declaration = readDeclaration(owner, style, side, selector, weight)
      if (!declaration) continue
      if (keys.has(declaration.key)) return
      keys.add(declaration.key)
      declarations.push(declaration)
    }
  }
  return declarations
}

function textRules(root: Element, owner: Element, native?: CSSRuleList) {
  const text = nodeProperty(owner, 'textContent') || ''
  if (
    readDOMProperty(owner, 'localName') !== 'style' ||
    /@import\b|\\/i.test(text)
  )
    return
  const attribute = readDOMMethod(owner, 'getAttribute')
  if (
    ![null, '', 'text/css'].includes(attribute('type')) ||
    ![null, '', 'all'].includes(attribute('media'))
  )
    return
  return readRootStyleRules(text, (rules) => {
    if (
      native &&
      (native.length !== rules.length ||
        copyDOMCollection(rules).some(
          (rule, index) =>
            rule.cssText !== readDOMProperty(native, index).cssText,
        ))
    )
      return
    return rulesFor(root, owner, rules)
  })
}

function winners(declarations: Declaration[]) {
  const result = new Map<Side, Declaration>()
  declarations.forEach((item) => {
    const previous = result.get(item.side)
    const difference =
      previous &&
      item.rank
        .map((value, index) => value - previous.rank[index])
        .find((value) => value !== 0)
    if (!difference || difference > 0) result.set(item.side, item)
  })
  return result
}

function overlaps(
  root: Element,
  rules: CSSRuleList,
  original: ReadonlyMap<Side, Declaration>,
  nested = false,
): boolean {
  return copyDOMCollection(rules).some((rule) => {
    if (readDOMProperty(rule, 'type') === 3) return true
    const group = readDOMProperty(rule as CSSGroupingRule, 'cssRules')
    if (group?.length && overlaps(root, group, original, true)) return true
    const styleRule = rule as CSSStyleRule
    const style = readDOMProperty(styleRule, 'style')
    if (!style) return false
    const value = readDOMMethod(style, 'getPropertyValue')
    const priority = readDOMMethod(style, 'getPropertyPriority')
    return (
      Array.from(original.values()).some(
        ({ side, priority: importance, rank }) =>
          !rank[1] &&
          [side, 'inset', ...aliases].some(
            (name) => value(name) && (!importance || priority(name)),
          ),
      ) &&
      (nested ||
        readDOMProperty(rule, 'type') !== 1 ||
        matches(root, readDOMProperty(styleRule, 'selectorText')))
    )
  })
}

export function clearRootInsetProperties(style: CSSStyleDeclaration) {
  const remove = readDOMMethod(style, 'removeProperty')
  remove('inset')
  remove('inset-block')
  remove('inset-inline')
}

export function prepareRetainedInsets(
  source: HTMLElement,
  clone: HTMLElement,
  children: Element[],
  options: Options,
): RetainedInsetPlan | undefined {
  const task = getTask(options)
  const owner = nodeProperty(source, 'ownerDocument')!
  const sourceInline = inlineDeclarations(source, clone)
  if (
    !task ||
    nodeRoot(source) !== owner ||
    options.style?.cssText != null ||
    !sourceInline ||
    sourceInline.some(({ priority }) => !priority) ||
    (sourceInline.length > 0 &&
      (options.onClone ||
        options.onCloneNode ||
        options.plugins?.some(({ transformClone }) => transformClone)))
  )
    return
  try {
    const sheets = new Set<CSSStyleSheet>()
    const declarations = [...sourceInline]
    for (let index = 0; index < children.length; index += 1) {
      const child = children[index]
      const original = task.getCloneSource(child) as
        HTMLStyleElement | undefined
      if (
        !original ||
        readDOMProperty(original, 'localName') !== 'style' ||
        nodeProperty(original, 'textContent') !==
          nodeProperty(child, 'textContent')
      )
        return
      const sheet = readDOMProperty(original, 'sheet')
      if (!sheet || readDOMProperty(sheet, 'disabled')) return
      const found = textRules(source, child, readDOMProperty(sheet, 'cssRules'))
      if (!found) return
      sheets.add(sheet)
      declarations.push(...found)
    }
    const sourceWinners = winners(declarations)
    if (
      !sourceWinners.size ||
      Array.from(sourceWinners.values()).some(
        ({ value }) => !/^-?\d+(?:\.\d+)?px$/.test(value),
      )
    )
      return
    const external = [
      ...copyDOMCollection(readDocumentProperty(owner, 'styleSheets')),
      ...(readDocumentProperty(owner, 'adoptedStyleSheets') || []),
    ]
    if (
      external.some(
        (sheet) =>
          !sheets.has(sheet) &&
          !readDOMProperty(sheet, 'disabled') &&
          overlaps(source, readDOMProperty(sheet, 'cssRules'), sourceWinners),
      )
    )
      return
    const style = elementStyle(clone)
    const baseline = copyDOMCollection(style)
      .filter((name) => copiedInset.test(name))
      .map((name) => ({
        name,
        value: readDOMMethod(style, 'getPropertyValue')(name),
        priority: readDOMMethod(style, 'getPropertyPriority')(name),
      }))
    clearRootInsetProperties(style)
    return { sourceWinners, sourceInline, baseline }
  } catch {
    // An inaccessible stylesheet leaves source ownership unqualified.
    return
  }
}

export function finishRetainedInsets(
  plan: RetainedInsetPlan | undefined,
  root: HTMLElement,
) {
  if (!plan) return
  const style = elementStyle(root)
  const set = readDOMMethod(style, 'setProperty')
  try {
    const authored = inlineDeclarations(root)
    const sheets = styleNodes(root).map((sheet) => textRules(root, sheet))
    if (authored && sheets.every((sheet) => sheet !== undefined)) {
      const virtualInline = plan.sourceInline.filter(
        ({ side }) => !authored.some((item) => item.side === side),
      )
      const final = winners([
        ...sheets.flatMap((sheet) => sheet || []),
        ...virtualInline,
        ...authored,
      ])
      plan.sourceWinners.forEach((old, side) => {
        const winner = final.get(side)
        if (winner && winner.owner === old.owner && winner.key === old.key) {
          // A callback reauthoring the same inline value supplies a new owner.
          if (
            old.owner !== root ||
            !authored.some((item) => item.side === side)
          )
            set(side, 'auto', old.priority)
        }
      })
      return
    }
  } catch {
    // Fall back from unsupported final CSS while preserving authored insets.
  }
  const authored = new Set(copyDOMCollection(style))
  const restored = plan.baseline
    .filter(({ name }) => !authored.has(name))
    .map(
      ({ name, value, priority }) =>
        `${name}:${value}${priority ? ' !important' : ''};`,
    )
    .join('')
  if (restored)
    writeDOMProperty(
      style,
      'cssText',
      restored + readDOMProperty(style, 'cssText'),
    )
}
