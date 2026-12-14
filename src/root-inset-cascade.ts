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
const logicalSides = [
  'inset-block-start',
  'inset-block-end',
  'inset-inline-start',
  'inset-inline-end',
] as const
const mixedSides = [...sides, ...logicalSides] as const
type SideGroup = typeof sides | typeof logicalSides | typeof mixedSides
type Side = (typeof mixedSides)[number]
const flowProperties = [
  'writing-mode',
  'direction',
  'text-orientation',
  '-webkit-writing-mode',
  '-webkit-text-orientation',
] as const
type WritingFlow = ReadonlyMap<string, string>
const insetShorthands = ['inset', 'inset-inline', 'inset-block', 'all']
const aliases = [...logicalSides, 'inset-block', 'inset-inline', 'all']
const allInsets = [...sides, 'inset', ...aliases]
interface RuleScope {
  readonly layers: Map<string, number> | undefined
  readonly allowLogical: boolean
  readonly flow?: WritingFlow
  sideGroup?: SideGroup
  changesFlow?: boolean
}
interface InsetAliasPlan {
  readonly aliases: readonly ReadonlyMap<Side, Side>[]
  readonly flow: WritingFlow
}
const copiedInset =
  /^(?:left|right|top|bottom|inset(?:-(?:block|inline)(?:-(?:start|end))?)?)$/
const styleAttribute = /\[\s*(?:[^\]"']*\|)?style(?:\s|[~|^$*]?=|\])/i
const simpleSelector = /^(?:[a-z][a-z0-9-]*|\*)?(?:[.#][A-Za-z_-][\w-]*)*$/
const layerRule = /^@layer(?:\s|\{)/i
const layerName = /^-?[a-z_][\w-]*$/i
const fixedInset = /^-?\d+(?:\.\d+)?px$/
type Rank = readonly [number, number, number, number, number, number]
interface Layer {
  name: string
  order: number
}
interface Declaration {
  owner: Element
  key: string
  side: Side
  priority: string
  value: string
  rank: Rank
}

interface InsetCascade {
  readonly aliases?: ReadonlyMap<Side, Side>
  readonly sourceWinners: ReadonlyMap<Side, Declaration>
}

export interface RetainedInsetPlan {
  readonly layered: boolean
  readonly sideGroup: SideGroup
  readonly flow?: WritingFlow
  readonly cascades: readonly InsetCascade[]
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
  layer?: Layer,
) {
  const value = readDOMMethod(style, 'getPropertyValue')(side)
  if (!value) return
  const priority = readDOMMethod(style, 'getPropertyPriority')(side)
  const [inline, ...specificity] = weight
  // Unlayered declarations follow the named layers. Important order reverses.
  const order = layer?.order ?? Number.MAX_SAFE_INTEGER
  return {
    owner,
    key: rootCascadeKey(selector, side, [layer?.name || '', value], priority),
    side,
    value,
    priority,
    rank: [
      Number(Boolean(priority)),
      inline,
      priority ? -order : order,
      ...specificity,
    ] as Rank,
  }
}

function hasUnresolvedInsets(style: CSSStyleDeclaration) {
  const value = readDOMMethod(style, 'getPropertyValue')
  return (
    aliases.some((name) => value(name)) ||
    (value('inset') && sides.some((name) => !value(name)))
  )
}

function orderedInsets(style: CSSStyleDeclaration) {
  return copyDOMCollection(style).filter((name): name is Side =>
    mixedSides.includes(name as Side),
  )
}

function inlineDeclarations(
  root: HTMLElement,
  owner: Element = root,
  allowLogical = false,
) {
  const style = elementStyle(root)
  const value = readDOMMethod(style, 'getPropertyValue')
  if (
    allowLogical
      ? insetShorthands.some((name) => value(name))
      : hasUnresolvedInsets(style)
  )
    return
  const declared = allowLogical ? orderedInsets(style) : sides
  return declared.flatMap((side) => {
    const declaration = readDeclaration(owner, style, side, '', [1, 0, 0, 0])
    return declaration ? [declaration] : []
  })
}

function rulesFor(
  root: Element,
  owner: Element,
  rules: CSSRuleList,
  scope: RuleScope,
  layer?: Layer,
  keys = new Set<string>(),
): Declaration[] | undefined {
  const declarations: Declaration[] = []
  const { layers } = scope
  for (let index = 0; index < readDOMProperty(rules, 'length'); index += 1) {
    const rule = readDOMProperty(rules, index)
    if (readDOMProperty(rule, 'type') !== 1) {
      if (!layers || layer || !layerRule.test(readDOMProperty(rule, 'cssText')))
        return
      const group = rule as CSSLayerBlockRule
      const children = readDOMProperty(group, 'cssRules')
      const names = children
        ? [readDOMProperty(group, 'name')]
        : readDOMProperty(rule as CSSLayerStatementRule, 'nameList')
      if (!names?.length) return
      const list = copyDOMCollection(names)
      if (list.some((name) => !layerName.test(name))) return
      list.forEach((name) => {
        if (!layers.has(name)) layers.set(name, layers.size + 1)
      })
      if (children) {
        const [name] = list
        const found = rulesFor(
          root,
          owner,
          children,
          scope,
          { name, order: layers.get(name)! },
          keys,
        )
        if (!found) return
        declarations.push(...found)
      }
      continue
    }
    const styleRule = rule as CSSStyleRule
    const selector = readDOMProperty(styleRule, 'selectorText')
    if (
      styleAttribute.test(selector) ||
      readDOMProperty(styleRule, 'cssRules')?.length
    )
      return
    const style = readDOMProperty(styleRule, 'style')
    const value = readDOMMethod(style, 'getPropertyValue')
    const logical =
      scope.allowLogical && logicalSides.some((side) => value(side))
    if (
      logical
        ? insetShorthands.some((name) => value(name))
        : hasUnresolvedInsets(style)
    )
      return
    // A retained rule can begin matching under the generated SVG wrapper.
    if (scope.flow && !sameFlow(style, scope.flow, true)) scope.changesFlow = true
    const group = logical
      ? sides.some((side) => value(side))
        ? mixedSides
        : logicalSides
      : sides
    if (!group.some((side) => value(side))) continue
    scope.sideGroup =
      scope.sideGroup && scope.sideGroup !== group ? mixedSides : group
    if (!simpleSelector.test(selector)) return
    if (!matches(root, selector)) continue
    const weight = [
      0,
      (selector.match(/#/g) || []).length,
      (selector.match(/\./g) || []).length,
      Number(/^[a-z]/.test(selector)),
    ] as const
    // Aliases of equal priority use the declaration order in the native CSSOM.
    const declared = group === mixedSides ? orderedInsets(style) : group
    for (let index = 0; index < declared.length; index += 1) {
      const side = declared[index]
      const declaration = readDeclaration(
        owner,
        style,
        side,
        selector,
        weight,
        layer,
      )
      if (!declaration) continue
      if (keys.has(declaration.key)) return
      keys.add(declaration.key)
      declarations.push(declaration)
    }
  }
  return declarations
}

function textRules(
  root: Element,
  owner: Element,
  scope: RuleScope,
  native?: CSSRuleList,
) {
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
    return rulesFor(root, owner, rules, scope)
  })
}

function sameFlow(
  style: CSSStyleDeclaration,
  flow: WritingFlow,
  allowMissing = false,
) {
  const value = readDOMMethod(style, 'getPropertyValue')
  return Array.from(flow).every(([name, expected]) => {
    // A prefixed CSSOM value can use different keywords for the same flow.
    const declared = value(name)
    return (
      declared === expected ||
      (!declared && (allowMissing || name.startsWith('-webkit-')))
    )
  })
}

function insetAliasPlan(
  computed: CSSStyleDeclaration,
  clone: CSSStyleDeclaration,
  flow: WritingFlow,
): InsetAliasPlan | undefined {
  if (!sameFlow(clone, flow)) return
  const value = readDOMMethod(computed, 'getPropertyValue')
  const mode = flow.get('writing-mode') || ''
  const x = ['left', 'right'] as const
  const y = ['top', 'bottom'] as const
  const axes =
    mode === 'horizontal-tb'
      ? [y, x]
      : /^vertical-(rl|lr)$/.test(mode)
        ? [x, y]
        : undefined
  if (!axes) return
  let aliases: ReadonlyMap<Side, Side>[] = [new Map()]
  for (let index = 0; index < axes.length; index += 1) {
    const pair = axes[index]
    const logical = logicalSides.slice(index * 2, index * 2 + 2)
    const candidates = [pair, [pair[1], pair[0]]].filter((order) =>
      order.every((side, i) => {
        const name = logical[i]
        const inset = value(name)
        return (
          inset &&
          inset === value(side) &&
          value(name.replace('inset-', 'padding-')) === value('padding-' + side)
        )
      }),
    )
    if (!candidates.length) return
    aliases = aliases.flatMap((mapping) =>
      candidates.map((order) => {
        const candidate = new Map(mapping)
        order.forEach((side, i) => candidate.set(logical[i], side))
        return candidate
      }),
    )
  }
  return { aliases, flow }
}

function winners(
  declarations: Declaration[],
  aliases?: ReadonlyMap<Side, Side>,
) {
  const result = new Map<Side, Declaration>()
  declarations.forEach((item) => {
    const side = aliases?.get(item.side) || item.side
    const previous = result.get(side)
    const difference =
      previous &&
      item.rank
        .map((value, index) => value - previous.rank[index])
        .find((value) => value !== 0)
    if (!difference || difference > 0) result.set(side, item)
  })
  return result
}

function retainedInsetChanges(
  cascades: readonly InsetCascade[],
  declarations: Declaration[],
  authored: Declaration[],
  root: Element,
) {
  let agreed: Map<Side, string> | undefined
  for (let index = 0; index < cascades.length; index += 1) {
    const { aliases, sourceWinners } = cascades[index]
    const final = winners(declarations, aliases)
    const changes = new Map<Side, string>()
    sourceWinners.forEach((old, side) => {
      const winner = final.get(side)
      if (winner && winner.owner === old.owner && winner.key === old.key) {
        // A callback reauthoring the same inline value supplies a new owner.
        if (old.owner !== root || !authored.some((item) => item.side === side))
          changes.set(side, old.priority)
      }
    })
    // Equivalent computed values can leave more than one possible mapping.
    // Apply the same physical inset edits only when every mapping agrees.
    const previous = agreed
    if (
      previous &&
      (previous.size !== changes.size ||
        Array.from(changes).some(([side, priority]) => previous.get(side) !== priority))
    )
      return undefined
    agreed = changes
  }
  return agreed
}

function overlaps(
  root: Element,
  rules: CSSRuleList,
  original: ReadonlyMap<Side, Declaration>,
  scope: RuleScope,
  nested = false,
): boolean {
  return copyDOMCollection(rules).some((rule) => {
    const type = readDOMProperty(rule, 'type')
    if (
      type === 3 ||
      (scope.layers?.size &&
        type !== 1 &&
        layerRule.test(readDOMProperty(rule, 'cssText')))
    )
      return true
    const group = readDOMProperty(rule as CSSGroupingRule, 'cssRules')
    if (group?.length && overlaps(root, group, original, scope, true))
      return true
    const styleRule = rule as CSSStyleRule
    const style = readDOMProperty(styleRule, 'style')
    if (!style) return false
    const value = readDOMMethod(style, 'getPropertyValue')
    const priority = readDOMMethod(style, 'getPropertyPriority')
    const conflicting =
      scope.sideGroup !== sides
        ? allInsets.some((name) => value(name))
        : Array.from(original.values()).some(
            ({ side, priority: importance, rank }) =>
              !rank[1] &&
              [side, 'inset', ...aliases].some(
                (name) => value(name) && (!importance || priority(name)),
              ),
          )
    return (
      conflicting &&
      (nested ||
        type !== 1 ||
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
  computed: CSSStyleDeclaration,
): RetainedInsetPlan | undefined {
  const task = getTask(options)
  const owner = nodeProperty(source, 'ownerDocument')!
  const sourceInline = inlineDeclarations(source, clone)
  const hasCloneHooks = Boolean(
    options.onClone ||
    options.onCloneNode ||
    options.plugins?.some(({ transformClone }) => transformClone),
  )
  if (
    !task ||
    nodeRoot(source) !== owner ||
    options.style?.cssText != null ||
    !sourceInline ||
    sourceInline.some(({ priority }) => !priority) ||
    (sourceInline.length > 0 && hasCloneHooks)
  )
    return
  try {
    const sheets = new Set<CSSStyleSheet>()
    const value = readDOMMethod(computed, 'getPropertyValue')
    const flow = new Map<string, string>(
      flowProperties.map((name) => [name, value(name)]),
    )
    // A fallback cannot restore styles that a callback has already read.
    const scope: RuleScope = {
      layers: hasCloneHooks ? undefined : new Map<string, number>(),
      allowLogical: true,
      flow,
      sideGroup: sourceInline.length ? sides : undefined,
    }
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
      const found = textRules(
        source,
        child,
        scope,
        readDOMProperty(sheet, 'cssRules'),
      )
      if (!found) return
      sheets.add(sheet)
      declarations.push(...found)
    }
    const layered = Boolean(scope.layers?.size)
    const sideGroup = scope.sideGroup || sides
    const style = elementStyle(clone)
    const mixed = sideGroup === mixedSides
    let aliasPlan: InsetAliasPlan | undefined
    // A callback can address a retained logical inset through a physical alias.
    if (mixed || (hasCloneHooks && sideGroup === logicalSides)) {
      if (
        layered ||
        scope.changesFlow ||
        sourceInline.length ||
        (mixed &&
          (!declarations.some(({ side }) => side.startsWith('inset-')) ||
            !declarations.some(({ side }) => !side.startsWith('inset-'))))
      )
        return
      aliasPlan = insetAliasPlan(computed, style, flow)
      if (!aliasPlan) return
    }
    const cascades = (aliasPlan?.aliases || [undefined]).map((aliases) => ({
      aliases,
      sourceWinners: winners(declarations, aliases),
    }))
    if (
      cascades.some(
        ({ sourceWinners }) =>
          !sourceWinners.size ||
          Array.from(sourceWinners.values()).some(
            ({ value }) => !fixedInset.test(value),
          ),
      )
    )
      return
    const external = [
      ...copyDOMCollection(readDocumentProperty(owner, 'styleSheets')),
      ...(readDocumentProperty(owner, 'adoptedStyleSheets') || []),
    ]
    const logical = sideGroup !== sides
    if (
      logical &&
      (layered ||
        cascades.some(({ sourceWinners }) =>
          Array.from(sourceWinners.values()).every(
            ({ value }) => parseFloat(value) === 0,
          ),
        ))
    )
      return
    if (layered || logical) {
      const retained = Array.from(sheets)
      const ordered = external.filter((sheet) => sheets.has(sheet))
      if (
        retained.length !== ordered.length ||
        retained.some((sheet, index) => {
          const media = readDOMProperty(
            readDOMProperty(sheet, 'media'),
            'mediaText',
          )
            .trim()
            .toLowerCase()
          return sheet !== ordered[index] || (media !== '' && media !== 'all')
        })
      )
        return
    }
    if (
      external.some(
        (sheet) =>
          !sheets.has(sheet) &&
          !readDOMProperty(sheet, 'disabled') &&
          overlaps(
            source,
            readDOMProperty(sheet, 'cssRules'),
            cascades[0].sourceWinners,
            scope,
          ),
      )
    )
      return
    const baseline = copyDOMCollection(style)
      .filter((name) => copiedInset.test(name))
      .map((name) => ({
        name,
        value: readDOMMethod(style, 'getPropertyValue')(name),
        priority: readDOMMethod(style, 'getPropertyPriority')(name),
      }))
    clearRootInsetProperties(style)
    return { layered, sideGroup, flow: aliasPlan?.flow, cascades, sourceInline, baseline }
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
    const { flow } = plan
    const hasAliases = flow !== undefined
    const authored = inlineDeclarations(root, root, hasAliases)
    const logical = plan.sideGroup !== sides
    const scope: RuleScope = {
      layers: plan.layered ? new Map<string, number>() : undefined,
      allowLogical: logical,
      flow,
      sideGroup: plan.sideGroup,
    }
    const sheets = styleNodes(root).map((sheet) =>
      textRules(root, sheet, scope),
    )
    const declarations =
      authored && sheets.every((sheet) => sheet !== undefined)
        ? [
            ...sheets.flatMap((sheet) => sheet || []),
            ...plan.sourceInline.filter(
              ({ side }) => !authored.some((item) => item.side === side),
            ),
            ...authored,
          ]
        : undefined
    if (
      authored &&
      declarations &&
      scope.sideGroup === plan.sideGroup &&
      (!logical || hasAliases || !authored.length) &&
      (!flow || (!scope.changesFlow && sameFlow(style, flow))) &&
      (!(plan.layered || logical) ||
        declarations.every(
          ({ value }) => value === 'auto' || fixedInset.test(value),
        ))
    ) {
      const changes = retainedInsetChanges(plan.cascades, declarations, authored, root)
      if (changes) {
        changes.forEach((priority, side) => set(side, 'auto', priority))
        return
      }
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
