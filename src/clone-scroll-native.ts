import {
  copyDOMCollection,
  queryCaptureRoot,
  readDOMMethod,
  readDOMProperty,
  readOptionalDOMProperty,
} from './dom.js'
import { readDocumentProperty } from './document.js'
import type { CaptureTask } from './task.js'
import { uuid } from './util.js'

const emptyPseudo = (style: CSSStyleDeclaration) =>
  !readDOMProperty(style, 'content') ||
  readDOMProperty(style, 'content') === 'none' ||
  readDOMProperty(style, 'content') === 'normal' ||
  readDOMProperty(style, 'display') === 'none'

function existingSnapTarget(
  original: HTMLElement,
  clone: HTMLElement,
  task: CaptureTask,
  x: number,
  y: number,
  descendants: HTMLElement[],
) {
  const options = task.options
  // A later whole-tree transform can move an existing target. Keep that path
  // unchanged until its final geometry can be established without layout work.
  if (
    options.onClone ||
    options.onCloneNode ||
    options.filter ||
    options.exclude?.length ||
    options.includeStyleProperties != null ||
    options.stylePropertiesForNode ||
    options.plugins?.some((plugin) => plugin.transformClone) ||
    Object.keys(options.style || {}).length ||
    options.width != null ||
    options.height != null ||
    ![x, y].every((value) => Number.isInteger(value) && value >= 0)
  )
    return
  const parent = Object.getOwnPropertyDescriptor(
    Node.prototype,
    'parentElement',
  )?.get
  const getRoot = Object.getOwnPropertyDescriptor(
    Node.prototype,
    'getRootNode',
  )?.value
  const getRects = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'getClientRects',
  )?.value
  const getRect = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'getBoundingClientRect',
  )?.value
  if (
    !parent ||
    typeof getRoot !== 'function' ||
    typeof getRects !== 'function' ||
    typeof getRect !== 'function'
  )
    return
  const box = (node: Element) => {
    const rect = Reflect.apply(getRect, node, []) as DOMRect
    return {
      left: readDOMProperty(rect, 'left'),
      top: readDOMProperty(rect, 'top'),
      width: readDOMProperty(rect, 'width'),
      height: readDOMProperty(rect, 'height'),
    }
  }
  const elementValue = (node: Element, name: string) => {
    const getter = Object.getOwnPropertyDescriptor(Element.prototype, name)?.get
    return getter ? Reflect.apply(getter, node, []) : undefined
  }
  const owner = readDOMProperty(original, 'ownerDocument')
  const view = readDOMProperty(owner, 'defaultView') || window
  const computed = (node: Element) =>
    readDOMMethod(view, 'getComputedStyle')(node)
  const value = (style: CSSStyleDeclaration, name: string) =>
    readDOMMethod(style, 'getPropertyValue')(name)
  let ancestor: Element | null = original
  while (ancestor) {
    if (
      elementValue(ancestor, 'namespaceURI') !==
        'http://www.w3.org/1999/xhtml' ||
      elementValue(ancestor, 'assignedSlot') !== null ||
      Reflect.apply(getRoot, ancestor, []) !== owner
    )
      return
    const style = computed(ancestor)
    if (
      [
        'transform',
        'scale',
        'rotate',
        'translate',
        'perspective',
        'offset-path',
      ].some((name) => !['', 'none'].includes(value(style, name))) ||
      !['', 'normal', '1'].includes(value(style, 'zoom'))
    )
      return
    ancestor = Reflect.apply(parent, ancestor, [])
  }
  const sourceStyle = computed(original)
  if (
    !['block', 'flow-root', 'flex', 'inline-flex'].includes(
      value(sourceStyle, 'display'),
    ) ||
    value(sourceStyle, 'writing-mode') !== 'horizontal-tb' ||
    value(sourceStyle, 'direction') !== 'ltr' ||
    value(sourceStyle, 'content-visibility') !== 'visible' ||
    readDOMProperty(
      Reflect.apply(getRects, original, []) as DOMRectList,
      'length',
    ) !== 1
  )
    return
  const viewport = box(original)
  const width = elementValue(original, 'clientWidth') as number
  const height = elementValue(original, 'clientHeight') as number
  const leftBorder = parseFloat(value(sourceStyle, 'border-left-width'))
  const topBorder = parseFloat(value(sourceStyle, 'border-top-width'))
  if (
    ![
      viewport.left,
      viewport.top,
      viewport.width,
      viewport.height,
      width,
      height,
      leftBorder,
      topBorder,
    ].every(Number.isInteger) ||
    width <= 0 ||
    height <= 0 ||
    elementValue(original, 'clientLeft') !== leftBorder ||
    elementValue(original, 'clientTop') !== topBorder
  )
    return
  const children = copyDOMCollection(
    elementValue(clone, 'children') as HTMLCollection,
  ) as HTMLElement[]
  // Pseudo cloning has already assigned a unique class to this container.
  // Reuse it without changing the identity of the existing target: author
  // attribute selectors can observe even private inline snap declarations.
  const classes = new Set(
    copyDOMCollection(elementValue(clone, 'classList') as DOMTokenList),
  )
  // Every source STYLE was registered before decoration; these unmapped direct
  // STYLE nodes are the pseudo sheets created by clonePseudoElements. Do not
  // infer ownership from source classes, which may change during async cloning.
  const privateClasses = children
    .filter(
      (child) =>
        elementValue(child, 'localName') === 'style' &&
        !task.getCloneSource(child),
    )
    .map(
      (sheet) =>
        /^\.([a-z0-9]+)::before\{/i.exec(
          readDOMProperty(sheet, 'textContent') || '',
        )?.[1],
    )
    .filter((name) => name && classes.has(name))
  const privateClass =
    privateClasses.length === 1 ? privateClasses[0] : undefined
  if (!privateClass) return
  const ownerSelector = `.${CSS.escape(privateClass)}`
  const qualifiedPath = (node: Element) => {
    const parts: string[] = []
    let current: Element | null = node
    while (current && current !== clone) {
      const ancestor = Reflect.apply(parent, current, []) as Element | null
      const name = elementValue(current, 'localName') as string
      if (
        !ancestor ||
        elementValue(current, 'namespaceURI') !==
          'http://www.w3.org/1999/xhtml' ||
        name === 'style'
      )
        return
      const siblings = copyDOMCollection(
        elementValue(ancestor, 'children') as HTMLCollection,
      )
      const index = siblings
        .slice(0, siblings.indexOf(current) + 1)
        .filter(
          (sibling) =>
            elementValue(sibling, 'namespaceURI') ===
              elementValue(current!, 'namespaceURI') &&
            elementValue(sibling, 'localName') === name,
        ).length
      if (!index) return
      parts.unshift(`*|${CSS.escape(name)}:nth-of-type(${index})`)
      current = ancestor
    }
    return current === clone ? [ownerSelector, ...parts].join(' > ') : undefined
  }
  // Plan all competing targets before writing anything. A path through SVG or
  // STYLE can change during resource embedding, so it cannot be frozen here.
  const retire: { node: Element; rules: { suffix: string; text: string }[] }[] =
    []
  for (let index = 0; index < descendants.length; index += 1) {
    const node = descendants[index]
    const source = task.getCloneSource(node)
    if (!source || !readDOMProperty(node, 'style')) continue
    const selectors: string[] = []
    const align = task.getInheritedStyleValue(source, 'scroll-snap-align')
    if (align && align !== 'none') selectors.push('')
    if (
      copyDOMCollection(elementValue(node, 'children') as HTMLCollection).some(
        (child) => elementValue(child, 'localName') === 'style',
      )
    ) {
      const sourceView =
        readDOMProperty(
          readDOMProperty(source, 'ownerDocument'),
          'defaultView',
        ) || window
      ;['before', 'after'].forEach((name) => {
        const pseudo = readDOMMethod(sourceView, 'getComputedStyle')(
          source,
          `::${name}`,
        )
        if (
          !emptyPseudo(pseudo) &&
          !['', 'none'].includes(readDOMProperty(pseudo, 'scrollSnapAlign'))
        )
          selectors.push(`::${name}`)
      })
    }
    if (!selectors.length) continue
    const path = qualifiedPath(node)
    if (!path) return
    retire.push({
      node,
      rules: selectors.map((suffix) => ({
        suffix,
        text: `${path}${suffix}{scroll-snap-align:none!important;}`,
      })),
    })
  }
  for (let index = 0; index < children.length; index += 1) {
    const target = children[index]
    const source = task.getCloneSource(target)
    if (!source || Reflect.apply(parent, source, []) !== original) continue
    const name = elementValue(source, 'localName') as string
    // These replaced/internal-content boxes do not establish the ordinary
    // geometry measured here. Ordinary block and inline-block boxes do.
    if (
      elementValue(source, 'namespaceURI') !== 'http://www.w3.org/1999/xhtml' ||
      elementValue(source, 'assignedSlot') !== null ||
      /^(html|body|fieldset|legend|button|details|summary|img|canvas|video|audio|iframe|embed|object|input|select|textarea)$/.test(
        name,
      )
    )
      continue
    const style = computed(source)
    const copyStyle = readDOMProperty(target, 'style')
    if (
      !['block', 'inline-block'].includes(value(style, 'display')) ||
      !['static', 'relative'].includes(value(style, 'position')) ||
      value(style, 'float') !== 'none' ||
      value(style, 'content-visibility') !== 'visible' ||
      [
        'transform',
        'scale',
        'rotate',
        'translate',
        'perspective',
        'offset-path',
      ].some((property) => !['', 'none'].includes(value(style, property))) ||
      !['', 'normal', '1'].includes(value(style, 'zoom')) ||
      [
        'display',
        'position',
        'width',
        'height',
        'box-sizing',
        'top',
        'left',
        'right',
        'bottom',
        'transform',
        'scale',
        'translate',
        'rotate',
        'margin-top',
        'margin-right',
        'margin-bottom',
        'margin-left',
        'padding-top',
        'padding-right',
        'padding-bottom',
        'padding-left',
        'border-top-width',
        'border-right-width',
        'border-bottom-width',
        'border-left-width',
      ].some(
        (property) => value(copyStyle, property) !== value(style, property),
      ) ||
      readDOMProperty(
        Reflect.apply(getRects, source, []) as DOMRectList,
        'length',
      ) !== 1
    )
      continue
    const rect = box(source)
    if (
      ![rect.left, rect.top, rect.width, rect.height].every(Number.isInteger) ||
      rect.width <= 0 ||
      rect.height <= 0
    )
      continue
    // Reconstruct the target's unscrolled border origin, then place its snap
    // area at the requested source offset. Opposite margins keep that area
    // exactly the scrollport size even when the original child is much larger.
    const sourceLeft = rect.left - viewport.left - leftBorder + x
    const sourceTop = rect.top - viewport.top - topBorder + y
    const left = sourceLeft - x
    const top = sourceTop - y
    const selector = qualifiedPath(target)
    if (!selector) continue
    return {
      target,
      ownerSelector,
      retire: retire
        .flatMap(({ node, rules }) =>
          rules
            .filter(({ suffix }) => node !== target || suffix)
            .map(({ text }) => text),
        )
        .join(''),
      // Font STYLE and SVG symbol nodes can be inserted before serialization.
      // They do not change this ordinary HTML target's same-type index.
      selector,
      left,
      top,
      right: width - rect.width - left,
      bottom: height - rect.height - top,
    }
  }
}

export function cloneNativeScroll(
  original: HTMLElement,
  clone: HTMLElement,
  task: CaptureTask,
  x: number,
  y: number,
) {
  const style = readDOMProperty(clone, 'style')
  const descendants = copyDOMCollection(
    queryCaptureRoot(clone, 'querySelectorAll', '*'),
  ) as HTMLElement[]
  const position = readDOMProperty(style, 'position')
  const transform = readDOMProperty(style, 'transform')
  const hasOwnPositioning =
    (position && position !== 'static') || (transform && transform !== 'none')
  const containsPositionedBox =
    hasOwnPositioning ||
    descendants.some(
      (child) =>
        readOptionalDOMProperty(
          task.getCloneSource(child) as HTMLElement | undefined,
          'offsetParent',
        ) === original,
    )
  const owner = readDOMProperty(original, 'ownerDocument')
  const view = readDocumentProperty(owner, 'defaultView') || window
  const before = readDOMMethod(view, 'getComputedStyle')(original, '::before')
  const after = containsPositionedBox
    ? readDOMMethod(view, 'getComputedStyle')(original, '::after')
    : undefined
  const pseudo = emptyPseudo(before)
    ? 'before'
    : after && emptyPseudo(after)
      ? 'after'
      : undefined
  const occupiedAfter = !pseudo
    ? after || readDOMMethod(view, 'getComputedStyle')(original, '::after')
    : undefined
  const existing =
    !pseudo &&
    !emptyPseudo(before) &&
    occupiedAfter &&
    !emptyPseudo(occupiedAfter)
      ? existingSnapTarget(original, clone, task, x, y, descendants)
      : undefined
  if (
    (!pseudo && !existing) ||
    (!containsPositionedBox &&
      (!['block', 'flow-root'].includes(readDOMProperty(style, 'display')) ||
        readDOMProperty(style, 'writingMode') !== 'horizontal-tb' ||
        y < 0))
  )
    return false

  // Snapping affects positioning, not paint. Retire competing source targets
  // in the frozen copy, including pseudo targets, while leaving the source
  // and the container's own alignment in its parent unchanged.
  if (!existing)
    descendants.forEach((child) => {
      const source = task.getCloneSource(child)
      if (!source || !readDOMProperty(child, 'style')) return
      const align = task.getInheritedStyleValue(source, 'scroll-snap-align')
      if (align && align !== 'none')
        readDOMMethod(readDOMProperty(child, 'style'), 'setProperty')(
          'scroll-snap-align',
          'none',
          'important',
        )
      if (
        !copyDOMCollection(readDOMProperty(child, 'children')).some(
          (node) => readDOMProperty(node, 'tagName') === 'STYLE',
        )
      )
        return
      const sourceView =
        readDOMProperty(
          readDOMProperty(source, 'ownerDocument'),
          'defaultView',
        ) || window
      ;['before', 'after'].forEach((name) => {
        const value = readDOMMethod(sourceView, 'getComputedStyle')(
          source,
          `::${name}`,
        )
        if (
          !emptyPseudo(value) &&
          readDOMProperty(value, 'scrollSnapAlign') !== 'none'
        ) {
          const id = uuid()
          readDOMMethod(readDOMProperty(child, 'classList'), 'add')(id)
          task.addClonedStyle(
            `.${id}::${name}{scroll-snap-align:none!important;}`,
          )
        }
      })
    })

  if (existing) {
    const competing = (
      [
        ['before', before],
        ['after', occupiedAfter!],
      ] as const
    ).filter(
      ([, value]) =>
        !['', 'none'].includes(readDOMProperty(value, 'scrollSnapAlign')),
    )
    if (competing.length) {
      task.addClonedStyle(
        competing
          .map(
            ([name]) =>
              `${existing.ownerSelector}::${name}{scroll-snap-align:none!important;}`,
          )
          .join(''),
        existing.ownerSelector,
      )
    }
    const declarations = [
      ['scroll-snap-align', 'start start'],
      ['scroll-margin-left', `${existing.left}px`],
      ['scroll-margin-right', `${existing.right}px`],
      ['scroll-margin-top', `${existing.top}px`],
      ['scroll-margin-bottom', `${existing.bottom}px`],
    ]
      .map(([name, value]) => `${name}:${value}!important;`)
      .join('')
    task.addClonedStyle(
      existing.retire +
        `${existing.selector}{${declarations}}` +
        `${existing.ownerSelector}{scroll-snap-type:both mandatory!important;scroll-padding:0px!important;scroll-behavior:auto!important;overflow-anchor:none!important;}`,
      existing.ownerSelector,
    )
    return true
  }

  const id = uuid()
  readDOMMethod(readDOMProperty(clone, 'classList'), 'add')(id)
  const number = (name: string) =>
    parseFloat(task.getInheritedStyleValue(original, name)) || 0
  // Snap alignment includes reserved gutter space in its start edge. The
  // source scroll offset excludes that space; keep the target's snap area
  // size while translating it by the physical gutter at the logical start.
  const gutterLeft =
    readDOMProperty(original, 'clientLeft') -
    Math.round(number('border-left-width'))
  const gutterRight =
    readDOMProperty(original, 'offsetWidth') -
    readDOMProperty(original, 'clientWidth') -
    readDOMProperty(original, 'clientLeft') -
    Math.round(number('border-right-width'))
  const gutterTop =
    readDOMProperty(original, 'clientTop') -
    Math.round(number('border-top-width'))
  const gutterBottom =
    readDOMProperty(original, 'offsetHeight') -
    readDOMProperty(original, 'clientHeight') -
    readDOMProperty(original, 'clientTop') -
    Math.round(number('border-bottom-width'))
  const horizontal = readDOMProperty(style, 'writingMode') === 'horizontal-tb'
  const xFromEnd = horizontal
    ? readDOMProperty(style, 'direction') === 'rtl'
    : readDOMProperty(style, 'writingMode').endsWith('-rl')
  const yFromEnd = !horizontal && readDOMProperty(style, 'direction') === 'rtl'
  const originX = xFromEnd ? -gutterRight : gutterLeft
  const originY = yFromEnd ? -gutterBottom : gutterTop
  let declarations: string
  if (
    pseudo === 'before' &&
    !hasOwnPositioning &&
    horizontal &&
    !xFromEnd &&
    x >= 0 &&
    y >= 0 &&
    ['block', 'flow-root'].includes(readDOMProperty(style, 'display')) &&
    original === readDocumentProperty(owner, 'body') &&
    readDocumentProperty(owner, 'scrollingElement') ===
      readDocumentProperty(owner, 'documentElement')
  ) {
    // A static body can be the offsetParent fallback without containing an
    // absolute target. Use an in-flow block with no height or float. Keeping
    // its content width avoids Chromium's empty-box snap origin.
    const left = number('padding-left') + originX - x
    const right = number('padding-right') + x - originX
    const top = number('padding-top') + originY - y
    const bottom = readDOMProperty(original, 'clientHeight') - top
    declarations = `position:relative!important;display:block!important;float:none!important;width:100%!important;height:0!important;margin:0!important;scroll-margin-left:${left}px!important;scroll-margin-right:${right}px!important;scroll-margin-top:${top}px!important;scroll-margin-bottom:${bottom}px!important;`
  } else if (containsPositionedBox) {
    // An absolute target is safe only inside a source containing block. Its
    // percentage dimensions describe the native scrollport without adding a
    // flex/grid item or rounding a fractional CSS viewport to clientHeight.
    declarations = `position:absolute!important;left:0!important;top:0!important;width:100%!important;height:100%!important;margin:0!important;scroll-margin-left:${originX - x}px!important;scroll-margin-right:${x - originX}px!important;scroll-margin-top:${originY - y}px!important;scroll-margin-bottom:${y - originY}px!important;`
  } else {
    // A float with zero outer width/height leaves the normal flow untouched.
    // Its margins cannot collapse, and its border box never extends above
    // the scrollport. A negative top margin can shift SVG text painting in
    // WebKit even while its DOM layout rectangles report the correct offset.
    const left = number('padding-left')
    const right = number('padding-right')
    const top = number('padding-top')
    declarations = `display:block!important;float:left!important;width:100%!important;height:1px!important;margin:0 -100% -1px 0!important;overflow:hidden!important;scroll-margin-left:${left + originX - x}px!important;scroll-margin-right:${x + right - originX}px!important;scroll-margin-top:${top - y}px!important;scroll-margin-bottom:${y + readDOMProperty(original, 'clientHeight') - top - 1}px!important;`
  }
  task.addClonedStyle(
    `.${id}::${pseudo}{all:initial!important;content:""!important;scroll-snap-align:start start!important;${declarations}}`,
  )
  readDOMMethod(style, 'setProperty')(
    'scroll-snap-type',
    'both mandatory',
    'important',
  )
  readDOMMethod(style, 'setProperty')('scroll-padding', '0px', 'important')
  readDOMMethod(style, 'setProperty')('scroll-behavior', 'auto', 'important')
  // Embedded fonts can relayout the SVG image after its initial snap. Anchoring
  // would then move the frozen source offset; later user callbacks can opt in.
  readDOMMethod(style, 'setProperty')('overflow-anchor', 'none', 'important')
  return true
}
