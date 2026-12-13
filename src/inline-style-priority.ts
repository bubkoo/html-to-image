import { copyDOMCollection } from './dom.js'

interface InlinePriorityPlan {
  important: Set<string>
  copied: Set<string>
  probe: CSSStyleDeclaration
}

// Only caller primitives and a clone-owned inert CSSOM enter this plan.
export function prepareInlineStylePriority(
  text: string | null,
  document: Document,
): InlinePriorityPlan | undefined {
  // A priority requires a literal ! delimiter, even with an escaped keyword.
  if (!text?.includes('!')) return undefined
  const probe = document.createElement('div').style
  probe.cssText = text
  const important = new Set(
    copyDOMCollection(probe).filter(
      (name) => probe.getPropertyPriority(name) === 'important',
    ),
  )
  if (!important.size) return undefined
  probe.cssText = ''
  return { important, copied: new Set(), probe }
}

export function hasInlinePriority(plan: InlinePriorityPlan, name: string) {
  return (
    plan.important.has(name) ||
    (plan.important.has('all') &&
      !name.startsWith('--') &&
      name !== 'direction' &&
      name !== 'unicode-bidi')
  )
}

export function recordCopiedInlineStyle(
  plan: InlinePriorityPlan,
  name: string,
  value: string,
) {
  plan.probe.cssText = ''
  plan.probe.setProperty(name, value)
  // Native CSSOM expands shorthand writes into their actual longhands.
  copyDOMCollection(plan.probe).forEach((property) => plan.copied.add(property))
}

export function restoreCopiedInlinePriority(
  plan: InlinePriorityPlan,
  style: CSSStyleDeclaration,
) {
  plan.copied.forEach((name) => {
    if (hasInlinePriority(plan, name))
      style.setProperty(name, style.getPropertyValue(name), 'important')
  })
}

export function clearInlineStylePriority(plan: InlinePriorityPlan) {
  plan.probe.cssText = ''
  plan.copied.clear()
  plan.important.clear()
}
