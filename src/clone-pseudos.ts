import type { Options } from './types.js'
import { elementProperty, nodeProperty } from './style-parent.js'
import { getTask } from './task.js'
import {
  copyDOMCollection,
  namedFormProperty,
  queryCaptureRoot,
  readDOMMethod,
  readDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readDocumentMethod, readDocumentProperty } from './document.js'
import {
  isSimplePseudoStyle,
  isUnchangedPseudoStyle,
  rememberPseudoStyle,
} from './style-serialization.js'
import { uuid, getStyleProperties } from './util.js'

export { isUnchangedPseudoStyle }

type Pseudo = ':before' | ':after'

function formatCSSText(style: CSSStyleDeclaration) {
  const content = readDOMMethod(style, 'getPropertyValue')('content')
  return `${readDOMProperty(style, 'cssText')} content: '${content.replace(/'|"/g, '')}';`
}

function formatCSSProperties(
  style: CSSStyleDeclaration,
  selected?: readonly string[],
) {
  return getStyleProperties(style, selected)
    .map((name) => {
      const value = readDOMMethod(style, 'getPropertyValue')(name)
      const priority = readDOMMethod(style, 'getPropertyPriority')(name)

      return `${name}: ${value}${priority ? ' !important' : ''};`
    })
    .join(' ')
}

function getPseudoElementStyle(
  className: string,
  pseudo: Pseudo,
  style: CSSStyleDeclaration,
  selected?: readonly string[],
): Text {
  const selector = `.${className}:${pseudo}`
  const cssText =
    readDOMProperty(style, 'cssText') && selected == null
      ? formatCSSText(style)
      : formatCSSProperties(style, selected)

  return readDocumentMethod(
    document,
    'createTextNode',
  )(`${selector}{${cssText}}`)
}

function clonePseudoElement<T extends HTMLElement>(
  nativeNode: T,
  clonedNode: T,
  pseudo: Pseudo,
  selected?: readonly string[],
  options?: Options,
) {
  const style = readDOMMethod(
    readDocumentProperty(
      readDOMProperty(nativeNode, 'ownerDocument'),
      'defaultView',
    ) || window,
    'getComputedStyle',
  )(nativeNode, pseudo)
  const animationState = options && getTask(options)?.cssAnimations
  const animationPseudo = pseudo === ':before' ? '::before' : '::after'
  animationState?.observe(
    nativeNode,
    clonedNode,
    style,
    selected,
    animationPseudo,
  )
  const content = readDOMMethod(style, 'getPropertyValue')('content')
  if (content === '' || content === 'none') {
    return
  }

  const className = uuid()
  try {
    writeDOMProperty(
      clonedNode,
      'className',
      `${readDOMProperty(clonedNode, 'className')} ${className}`,
    )
  } catch (err) {
    return
  }

  const styleElement = readDocumentMethod(document, 'createElement')('style')
  readDOMMethod(
    styleElement,
    'appendChild',
  )(getPseudoElementStyle(className, pseudo, style, selected))
  rememberPseudoStyle(styleElement)
  readDOMMethod(clonedNode, 'appendChild')(styleElement)
  animationState?.rememberPseudo(
    clonedNode,
    animationPseudo,
    styleElement,
    `.${className}:${pseudo}`,
  )
}

export function clonePseudoElements<T extends HTMLElement>(
  nativeNode: T,
  clonedNode: T,
  selected?: readonly string[],
  options?: Options,
) {
  clonePseudoElement(nativeNode, clonedNode, ':before', selected, options)
  clonePseudoElement(nativeNode, clonedNode, ':after', selected, options)
}

// A named control can hide className during both writes, so only the
// ::after class survives. Reuse it for ::before without changing the
// attributes observed by selectors and clone callbacks.
function pairedFormSelector(
  style: Element,
  next: Element | undefined,
  selector: string,
) {
  if (!next || !selector.endsWith('::before')) return
  const form = nodeProperty(style, 'parentElement')
  if (
    !form ||
    form !== nodeProperty(next, 'parentElement') ||
    Object.getPrototypeOf(form) !== HTMLFormElement.prototype ||
    !namedFormProperty(form as HTMLFormElement, 'className') ||
    Reflect.ownKeys(form).includes('className') ||
    !isSimplePseudoStyle(style) ||
    !isSimplePseudoStyle(next)
  )
    return
  const classes = elementProperty(form, 'classList')
  const name = classes.item(classes.length - 1)
  if (
    name &&
    !classes.contains(selector.slice(1, -'::before'.length)) &&
    readDOMProperty(next, 'textContent')!.startsWith('.' + name + '::after{')
  )
    return '.' + name + '::before'
}

/** Share unchanged generated rules when the copy has no author stylesheet. */
export function sharePseudoStyles(root: Element, pairForms = true) {
  const styles = copyDOMCollection(
    queryCaptureRoot(root, 'querySelectorAll', 'style,link'),
  )
  if (
    styles.length < 2 ||
    styles.some((style) => !isUnchangedPseudoStyle(style))
  )
    return

  const groups = new Map<string, { selector: string; style: Element }[]>()
  styles.forEach((style, index) => {
    const text = readDOMProperty(style, 'textContent')!
    const brace = text.indexOf('{')
    const declarations = text.slice(brace)
    const selector = text.slice(0, brace)
    const paired =
      pairForms && pairedFormSelector(style, styles[index + 1], selector)
    if (paired) {
      writeDOMProperty(style, 'textContent', paired + declarations)
      rememberPseudoStyle(style)
    }
    const member = { selector: paired || selector, style }
    const group = groups.get(declarations)
    if (group) group.push(member)
    else groups.set(declarations, [member])
  })

  groups.forEach((group, declarations) => {
    // Share only self-contained declaration blocks.
    if (
      group.length < 2 ||
      /[{}@\\]|(?:url|src|image(?:-set)?|var|attr|env)\s*\(/i.test(
        declarations.slice(1, -1),
      )
    )
      return

    const selectors = group.map(({ selector }) => selector).join(',')
    group.forEach(({ style }, index) => {
      // Keep each helper in place so the clone's child structure is stable.
      const text = index === 0 ? selectors + declarations : '/**/'
      writeDOMProperty(style, 'textContent', text)
      rememberPseudoStyle(style)
    })
  })
}
