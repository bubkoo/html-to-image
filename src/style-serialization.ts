import {
  copyDOMCollection,
  hasDOMProperty,
  readDOMMethod,
  readDOMProperty,
  readRuleStyle,
  writeDOMProperty,
} from './dom.js'
import { readDocumentMethod } from './document.js'
import { nodeProperty } from './style-parent.js'

const family = (name: string) =>
  /^(?:mask(?:-|$)|-webkit-mask(?:-|$))/.test(name)
const borderInitial: readonly [string, string, string?][] = [
  ['mask-border-source', 'none'],
  ['mask-border-slice', '0'],
  ['mask-border-width', 'auto'],
  ['mask-border-outset', '0'],
  ['mask-border-repeat', 'stretch'],
  ['mask-border-mode', 'alpha'],
  ['-webkit-mask-box-image-source', 'none'],
  // Chromium's initial value keeps the fill keyword.
  ['-webkit-mask-box-image-slice', '0', '0 fill'],
  ['-webkit-mask-box-image-width', 'auto'],
  ['-webkit-mask-box-image-outset', '0'],
  ['-webkit-mask-box-image-repeat', 'stretch'],
]

// Only declaration boundaries are needed; strings, escapes and functions stay
// opaque so data URLs and custom-property token blocks are never rewritten.
function boundaries(text: string, characters: string) {
  const result: number[] = []
  let quote = '',
    comment = false,
    round = 0,
    square = 0,
    curly = 0
  for (let i = 0; i < text.length; i += 1) {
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
    if (!round && !square && !curly && characters.includes(c)) result.push(i)
    if (c === '(') round += 1
    if (c === ')') round -= 1
    if (c === '[') square += 1
    if (c === ']') square -= 1
    if (c === '{') curly += 1
    if (c === '}') curly -= 1
  }
  return quote || comment || round || square || curly ? undefined : result
}

type DeclarationSpan = { start: number; end: number }

function replaceDeclarations(
  text: string,
  spans: readonly DeclarationSpan[],
  declarations: string,
) {
  for (let i = spans.length - 1; i >= 0; i -= 1) {
    const { start, end } = spans[i]
    text =
      text.slice(0, start) + (i === 0 ? declarations : '') + text.slice(end)
  }
  return spans.length ? text : text + declarations
}

/** Repair only mask-family serialization; other declaration bytes stay in place. */
function serializeMaskStyle(style: CSSStyleDeclaration, native: string) {
  const getValue = readDOMMethod(style, 'getPropertyValue')
  if (
    !borderInitial.some(([name, initial, alternative]) => {
      const value = getValue(name)
      return value && value !== initial && value !== alternative
    })
  )
    return native
  const declared = copyDOMCollection(style)
  if (declared.includes('all')) return native
  const marks = boundaries(native, ';')
  if (!marks) return native
  const spans: DeclarationSpan[] = []
  let start = 0
  for (let i = 0; i <= marks.length; i += 1) {
    const end = i < marks.length ? marks[i] : native.length
    const text = native.slice(start, end)
    const colon = boundaries(text, ':')?.[0]
    const name = colon == null ? '' : text.slice(0, colon).trim().toLowerCase()
    // all and unresolved shorthand substitutions cannot be safely relocated.
    if (
      name === 'all' ||
      (family(name) && /\b(?:var|attr|env)\s*\(/i.test(text))
    )
      return native
    if (family(name))
      spans.push({ start, end: end < native.length ? end + 1 : end })
    start = end + 1
  }
  const declarations: string[] = []
  const names = declared.filter(family)
  for (let i = 0; i < names.length; i += 1) {
    const name = names[i]
    if (
      [
        'mask',
        '-webkit-mask',
        'mask-border',
        '-webkit-mask-box-image',
      ].includes(name)
    )
      return native
    const value = readDOMMethod(style, 'getPropertyValue')(name)
    if (!value || /\b(?:var|attr|env)\s*\(/i.test(value)) return native
    const priority = readDOMMethod(style, 'getPropertyPriority')(name)
    declarations.push(`${name}:${value}${priority ? '!important' : ''};`)
  }
  if (!declarations.length) return native
  return replaceDeclarations(native, spans, declarations.join(''))
}

const cornerFamily = /^(?:corner(?:-[a-z]+)*|border(?:-[a-z]+)*-radius)$/
const cornerLonghand =
  /^(?:border-(?:top-(?:left|right)|bottom-(?:left|right)|(?:start|end)-(?:start|end))-radius|corner-(?:top-(?:left|right)|bottom-(?:left|right)|(?:start|end)-(?:start|end))-shape)$/

function rejectsCornerShorthand(name: string, value: string) {
  return (
    name.startsWith('corner') &&
    !name.endsWith('-shape') &&
    value !== 'normal' &&
    !readDOMMethod(CSS, 'supports')(
      name,
      value.replace(/\s*!important\s*$/i, ''),
    )
  )
}

/** Keep the typed corner declarations when CSSOM emits an unparseable shorthand. */
function serializeCornerStyle(style: CSSStyleDeclaration, native: string) {
  const corners = native.matchAll(/(?:^|;)\s*(corner(?:-[a-z]+)*)\s*:([^;]*)/gi)
  if (
    !Array.from(corners).some(([, name, value]) =>
      rejectsCornerShorthand(name.toLowerCase(), value.trim()),
    )
  )
    return native

  const marks = boundaries(native, ';')
  if (!marks) return native
  const spans: DeclarationSpan[] = []
  let start = 0
  let rejected = false
  for (let i = 0; i <= marks.length; i += 1) {
    const end = i < marks.length ? marks[i] : native.length
    const text = native.slice(start, end)
    const colon = boundaries(text, ':')?.[0]
    const name = colon == null ? '' : text.slice(0, colon).trim().toLowerCase()
    if (name === 'all') return native
    if (colon != null && cornerFamily.test(name)) {
      const value = text.slice(colon + 1).trim()
      // An unresolved shorthand can hide its constituent values from CSSOM.
      if (!cornerLonghand.test(name) && /\b(?:var|attr|env)\s*\(/i.test(value))
        return native
      rejected ||= rejectsCornerShorthand(name, value)
      spans.push({ start, end: end < native.length ? end + 1 : end })
    }
    start = end + 1
  }
  if (!rejected) return native

  // CSSOM's native order retains the cascade between physical and logical
  // corners, including declarations changed by the caller's clone hook.
  const get = readDOMMethod(style, 'getPropertyValue')
  const priority = readDOMMethod(style, 'getPropertyPriority')
  const declarations = copyDOMCollection(style)
    .filter((name) => cornerLonghand.test(name) && get(name))
    .map((name) => `${name}:${get(name)}${priority(name) ? '!important' : ''};`)
    .join('')
  return declarations
    ? replaceDeclarations(native, spans, declarations)
    : native
}

export function serializeStyle(
  style: CSSStyleDeclaration,
  native = readDOMProperty(style, 'cssText'),
) {
  return serializeCornerStyle(style, serializeMaskStyle(style, native))
}

/** Preserve native rule structure and unrelated declarations in nested rules. */
function serializeStyleRule(rule: CSSRule): string {
  let text = readDOMProperty(rule, 'cssText')
  const brace = boundaries(text, '{')?.[0]
  let cursor = brace == null ? 0 : brace + 1
  if (hasDOMProperty('style', rule)) {
    const style = readRuleStyle(rule)
    const before = readDOMProperty(style, 'cssText')
    const after = serializeStyle(style)
    if (before) {
      const at = text.indexOf(before, cursor)
      if (at < 0) return text
      text = text.slice(0, at) + after + text.slice(at + before.length)
      cursor = at + after.length
    }
  }
  if (hasDOMProperty('cssRules', rule)) {
    const children = copyDOMCollection(
      readDOMProperty(rule as CSSGroupingRule, 'cssRules'),
    )
    for (let i = 0; i < children.length; i += 1) {
      const before = readDOMProperty(children[i], 'cssText')
      const after = serializeStyleRule(children[i])
      const at = text.indexOf(before, cursor)
      if (at < 0) return text
      text = text.slice(0, at) + after + text.slice(at + before.length)
      cursor = at + after.length
    }
  }
  return text
}
export function serializeStyleRules(rules: CSSRuleList): string {
  return copyDOMCollection(rules).map(serializeStyleRule).join('\n')
}

// HTML permits directive names such as @click and :class. XMLSerializer
// writes them literally, making the entire SVG unreadable. Check only ASCII
// name restrictions here so non-ASCII names survive unchanged.
const namePart = /^[a-zA-Z_\u0080-\uFFFF][a-zA-Z0-9_.\u0080-\uFFFF-]*$/

function hasBinding(node: Element, prefix: string) {
  if (prefix === 'xml' || prefix === 'xmlns') return true
  if (Node.prototype.lookupNamespaceURI.call(node, prefix)) return true
  // In HTML, xmlns:app can itself be a null-namespace attribute. Resolve
  // these declarations on the final ancestor chain, never across siblings.
  return (
    Element.prototype.closest.call(
      node,
      '[' + CSS.escape('xmlns:' + prefix) + ']',
    ) != null
  )
}

function removeInvalidAttributes(node: Element) {
  // A named form control can shadow these methods on its parent.
  const names: string[] = Element.prototype.getAttributeNames.call(node)
  for (let i = 0; i < names.length; i += 1) {
    const name = names[i]
    if (
      namePart.test(name) ||
      !Element.prototype.hasAttributeNS.call(node, null, name)
    )
      continue
    const parts = name.split(':')
    if (
      parts.length === 2 &&
      parts.every((part) => namePart.test(part)) &&
      hasBinding(node, parts[0])
    )
      continue
    Element.prototype.removeAttributeNS.call(node, null, name)
  }
}

export function prepareSnapshotAttributes(root: Element) {
  const elements = [
    root,
    ...copyDOMCollection(readDOMMethod(root, 'querySelectorAll')('*')),
  ]
  for (let i = 0; i < elements.length; i += 1) {
    const node = elements[i]
    removeInvalidAttributes(node)
    // Use the existing attribute so other serialization repairs, such as the
    // inline inset order, survive unchanged.
    const native = Element.prototype.getAttribute.call(node, 'style')
    if (native == null || !hasDOMProperty('style', node)) continue
    const style = readDOMProperty(node as HTMLElement, 'style')
    const serialized = serializeStyle(style, native)
    if (serialized !== native)
      readDOMMethod(node, 'setAttribute')('style', serialized)
  }
}

const generatedPseudoStyles = new WeakMap<Element, string | null>()

export function rememberPseudoStyle(style: Element) {
  generatedPseudoStyles.set(style, readDOMProperty(style, 'textContent'))
}

export function isUnchangedPseudoStyle(element: Element) {
  return (
    generatedPseudoStyles.get(element) ===
    readDOMProperty(element, 'textContent')
  )
}

export function isSimplePseudoStyle(style: Element) {
  if (!isUnchangedPseudoStyle(style)) return false
  const text = readDOMProperty(style, 'textContent')!
  // A generated declaration can itself contain braces. Only accept a
  // single declaration block or the placeholder left by sharePseudoStyles.
  return text === '/**/' || !/[{}]/.test(text.slice(text.indexOf('{') + 1, -1))
}

const emptyPaths = new WeakSet<Element>()

// A path with CSS d:none still carries its original d attribute. Defer
// freezing it until we can exclude clone hooks, selectors and <use>,
// where an instance may supply its own geometry through a variable.
export function rememberEmptyPath(copy: Element) {
  emptyPaths.add(copy)
}

export function shareSVGPathStyles(svg: SVGElement, newName: () => string) {
  const paths = readDOMMethod(svg, 'querySelectorAll')('path[style]')
  if (!paths.length || (paths.length === 1 && !emptyPaths.has(paths[0]))) return

  const attribute = 'data-html-to-image-style'
  // These nodes can observe attribute selectors or change the cascade of
  // declarations moved into a stylesheet.
  if (
    readDOMMethod(svg, 'querySelector')(
      `link,script,use,animate,animateMotion,animateTransform,set,[${attribute}]`,
    )
  )
    return

  const styles = readDOMMethod(svg, 'querySelectorAll')('style')
  if (styles.length) {
    // Simple generated pseudo rules cannot observe path attributes.
    const authored = copyDOMCollection(styles).filter(
      (style) => !isSimplePseudoStyle(style),
    )
    if (authored.length) {
      // Childless styles serialize without rules, even after insertRule().
      // Only restore an entirely empty set of paths here. A visible path
      // can depend on CSS geometry that is absent from the snapshot.
      if (authored.some((style) => nodeProperty(style, 'firstChild') !== null))
        return
      const all = readDOMMethod(svg, 'querySelectorAll')('path')
      if (!copyDOMCollection(all).every((path) => emptyPaths.has(path))) return
    }
  }

  const namespace = 'http://www.w3.org/2000/svg'
  const groups = new Map<string, Element[]>()
  copyDOMCollection(paths).forEach((path) => {
    const hidden = emptyPaths.has(path)
    if (styles.length && !hidden) return
    if (readDOMProperty(path, 'namespaceURI') !== namespace) return
    // Foreign metadata can also have the qualified name "style".
    let declarations = readDOMMethod(path, 'getAttributeNS')(null, 'style')
    if (!declarations) return
    if (hidden) {
      declarations += ';d:none;'
      readDOMMethod(path, 'setAttributeNS')(null, 'style', declarations)
    }
    // Titles, descriptions and whitespace do not restore hidden geometry.
    // Keep the original :empty restriction for sharing declarations only.
    if (
      styles.length ||
      (readDOMProperty(path, 'firstChild') &&
        !readDOMMethod(path, 'matches')(':empty'))
    )
      return
    const group = groups.get(declarations)
    if (group) group.push(path)
    else groups.set(declarations, [path])
  })
  const rules: string[] = []
  let name: string | undefined
  groups.forEach((group, declarations) => {
    // Keep resource bases and dynamic substitutions in their original
    // declarations. Only complete declaration blocks can become rules.
    if (
      group.length < 2 ||
      /[{}@\\]|(?:url|src|image(?:-set)?|var|attr|env|gradient)\s*\(|\brevert(?:-layer)?\b/i.test(
        declarations,
      ) ||
      !boundaries(declarations, '')
    )
      return

    name ??= newName()
    const value = `${name}-${rules.length}`
    const marker = ` ${attribute}="${value}"`
    const rule = `[${attribute}="${value}"]{${declarations}}`
    if (
      group.length * (declarations.length + ' style=""'.length) <=
      group.length * marker.length + rule.length + '<style></style>'.length
    )
      return

    rules.push(rule)
    group.forEach((path) => {
      readDOMMethod(path, 'setAttribute')(attribute, value)
      readDOMMethod(path, 'removeAttributeNS')(null, 'style')
    })
  })
  if (rules.length) {
    const style = readDocumentMethod(
      readDOMProperty(svg, 'ownerDocument'),
      'createElementNS',
    )(namespace, 'style')
    writeDOMProperty(style, 'textContent', rules.join(''))
    readDOMMethod(svg, 'insertBefore')(style, readDOMProperty(svg, 'firstChild'))
  }
}
