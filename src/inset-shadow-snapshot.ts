const htmlNS = 'http://www.w3.org/1999/xhtml'
const svgNS = 'http://www.w3.org/2000/svg'
const integerPixels = /^-?\d+px$/
const zero = (value: string) => /^(?:0(?:px|%)?\s*)*$/.test(value)
const initial = (value: string, expected: string) =>
  !value || value === expected
const responsive =
  /(?:var|env|attr|calc|min|max|clamp|anchor|anchor-size)\s*\(|(?:\d|\.)(?:[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|r?em|ex|ch|r?lh)\b|\\/i
const geometry = [
  'width',
  'height',
  'left',
  'right',
  'top',
  'bottom',
  ...['left', 'right', 'top', 'bottom'].map((side) => `margin-${side}`),
  ...['left', 'right', 'top', 'bottom'].map((side) => `padding-${side}`),
  'inline-size',
  'block-size',
  ...['inline-start', 'inline-end', 'block-start', 'block-end'].map(
    (side) => `inset-${side}`,
  ),
  ...['inline-start', 'inline-end', 'block-start', 'block-end'].map(
    (side) => `margin-${side}`,
  ),
  ...['inline-start', 'inline-end', 'block-start', 'block-end'].map(
    (side) => `padding-${side}`,
  ),
  ...['left', 'right', 'top', 'bottom'].map((side) => `border-${side}-width`),
]
const tags = new Set([
  'div',
  'span',
  'p',
  'section',
  'article',
  'main',
  'aside',
  'header',
  'footer',
])
const ghostProperties = new Set([
  'content',
  'display',
  'float',
  'position',
  'left',
  'top',
  'width',
  'height',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'overflow',
  'overflow-x',
  'overflow-y',
  'scroll-snap-align',
  'scroll-margin-left',
  'scroll-margin-right',
  'scroll-margin-top',
  'scroll-margin-bottom',
])
type Band = {
  left: number
  top: number
  width: number
  height: number
  color: string
}

function opaqueColor(value: string) {
  if (
    /^(?:black|silver|gray|white|maroon|red|purple|fuchsia|green|lime|olive|yellow|navy|blue|teal|aqua|orange)$/.test(
      value,
    )
  )
    return true
  const match =
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*(1))?\s*\)$/.exec(value)
  return !!match && match.slice(1, 4).every((channel) => Number(channel) <= 255)
}

function shadows(
  value: string,
  width: number,
  height: number,
): Band[] | undefined {
  // RGB commas are kept inside their color token. No other CSS functions or
  // implicit currentColor are part of this first domain.
  const items = value.match(/(?:rgba?\([^)]*\)|[^,])+/g)
  if (!items || items.length > 8) return undefined
  const layers: Band[][] = []
  for (let index = 0; index < items.length; index += 1) {
    const tokens = items[index].trim().match(/rgba?\([^)]*\)|[^\s]+/g) || []
    if (tokens.filter((token) => token === 'inset').length !== 1)
      return undefined
    const colors = tokens.filter(opaqueColor)
    if (colors.length !== 1) return undefined
    const lengths = tokens.filter(
      (token) => token !== 'inset' && token !== colors[0],
    )
    if (
      lengths.length < 2 ||
      lengths.length > 4 ||
      lengths.some((token) => token !== '0' && !integerPixels.test(token))
    )
      return undefined
    const numbers = lengths.map(parseFloat)
    if (numbers.slice(2).some((number) => number !== 0)) return undefined
    const [x, y] = numbers,
      bands: Band[] = []
    if (x) {
      const size = Math.min(Math.abs(x), width)
      bands.push({
        left: x > 0 ? 0 : width - size,
        top: 0,
        width: size,
        height,
        color: colors[0],
      })
    }
    if (y) {
      const size = Math.min(Math.abs(y), height)
      bands.push({
        left: 0,
        top: y > 0 ? 0 : height - size,
        width,
        height: size,
        color: colors[0],
      })
    }
    layers.push(bands)
  }
  // CSS paints the first shadow last. Within one opaque shadow, the two
  // strips have the same color, including their overlapping corner.
  return layers
    .reverse()
    .reduce((bands, layer) => bands.concat(layer), [] as Band[])
}

export function safeInsetShadowRules(
  rules: CSSRuleList,
  root: HTMLElement,
): boolean {
  return Array.from(rules).every((rule) => {
    if (rule.type === CSSRule.STYLE_RULE) {
      const item = rule as CSSStyleRule
      if (
        item.cssRules?.length ||
        !/^\.u[a-z0-9]+::(?:before|after)$/.test(item.selectorText)
      )
        return false
      const origin = item.selectorText.replace(/::(?:before|after)$/, '')
      if (root.querySelectorAll(origin).length !== 1) return false
      const style = item.style,
        value = (name: string) => style.getPropertyValue(name)
      // The sole supported stylesheet rule is the existing native-scroll
      // empty float target. It cannot match an inserted, classless band.
      // WebKit expands all:initial; unknown reset fields must stay initial!important.
      return (
        ['""', "''"].includes(value('content')) &&
        ['', 'initial', 'static'].includes(value('position')) &&
        value('display') === 'block' &&
        value('float') === 'left' &&
        value('width') === '100%' &&
        value('height') === '1px' &&
        value('margin-top') === '0px' &&
        value('margin-left') === '0px' &&
        value('margin-right') === '-100%' &&
        value('margin-bottom') === '-1px' &&
        value('overflow-x') === 'hidden' &&
        value('overflow-y') === 'hidden' &&
        ['start', 'start start'].includes(value('scroll-snap-align')) &&
        ['left', 'right', 'top', 'bottom'].every((side) =>
          integerPixels.test(value('scroll-margin-' + side)),
        ) &&
        Array.from(style).every(
          (name) =>
            (value(name) === 'initial' &&
              style.getPropertyPriority(name) === 'important') ||
            (ghostProperties.has(name) &&
              style.getPropertyPriority(name) === 'important' &&
              !responsive.test(value(name)) &&
              !/[a-z-]+\s*\(/i.test(value(name))),
        )
      )
    }
    const group = rule as CSSGroupingRule
    return (
      /^@layer(?:\s+[\w.-]+)?\s*\{/.test(rule.cssText) &&
      !!group.cssRules &&
      safeInsetShadowRules(group.cssRules, root)
    )
  })
}

function safeBox(node: HTMLElement) {
  const style = node.style,
    value = (name: string) => style.getPropertyValue(name)
  if (
    Array.from(style).includes('all') ||
    /(?:^|;)\s*all\s*:/i.test(node.getAttribute('style') || '') ||
    !tags.has(node.localName) ||
    node.namespaceURI !== htmlNS ||
    Array.from(node.attributes).some(
      (attr) =>
        attr.namespaceURI !== 'http://www.w3.org/2000/xmlns/' &&
        (attr.namespaceURI || !['id', 'class', 'style'].includes(attr.name)),
    ) ||
    !['block', 'inline-block'].includes(value('display')) ||
    (value('display') === 'inline-block' &&
      value('vertical-align') !== 'top') ||
    !['static', 'relative', 'absolute'].includes(value('position')) ||
    !initial(value('opacity'), '1') ||
    !initial(value('visibility'), 'visible') ||
    !initial(value('zoom'), '1') ||
    !initial(value('writing-mode'), 'horizontal-tb') ||
    !initial(value('direction'), 'ltr') ||
    !initial(value('float'), 'none') ||
    !initial(value('clear'), 'none') ||
    !initial(value('column-count'), 'auto') ||
    !initial(value('column-width'), 'auto') ||
    !initial(value('contain'), 'none') ||
    !initial(value('container-type'), 'normal') ||
    !initial(value('content-visibility'), 'visible') ||
    !initial(value('isolation'), 'auto') ||
    !initial(value('mix-blend-mode'), 'normal') ||
    !initial(value('clip'), 'auto') ||
    !initial(value('transform-style'), 'flat') ||
    !initial(value('will-change'), 'auto') ||
    !initial(value('animation-name'), 'none') ||
    !['', '0s'].includes(value('transition-duration')) ||
    !['', '0s'].includes(value('transition-delay')) ||
    !['', 'normal', 'none'].includes(value('content')) ||
    !['', 'normal', 'auto'].includes(value('position-anchor')) ||
    !initial(value('anchor-name'), 'none') ||
    !initial(value('position-area'), 'none') ||
    !initial(value('position-try'), 'none') ||
    (!['', 'auto'].includes(value('z-index')) &&
      !/^\d+$/.test(value('z-index'))) ||
    [
      'transform',
      'translate',
      'scale',
      'rotate',
      'perspective',
      'offset-path',
      'filter',
      'backdrop-filter',
      'clip-path',
      'background-image',
      'border-image-source',
      'mask-image',
      'mask-border-source',
      '-webkit-mask-box-image-source',
      '-webkit-box-reflect',
      'text-shadow',
    ].some((name) => !initial(value(name), 'none')) ||
    ['mask-border', '-webkit-mask-box-image'].some(
      (name) => value(name) && !/^none(?:\s|$)/.test(value(name)),
    ) ||
    Array.from(style).some(
      (name) =>
        name.startsWith('--') ||
        responsive.test(value(name)) ||
        (value(name).match(/[a-z-]+\s*\(/gi) || []).some(
          (match) => !/^rgba?\s*\($/i.test(match),
        ),
    )
  )
    return false
  return geometry.every(
    (name) =>
      !value(name) || value(name) === 'auto' || integerPixels.test(value(name)),
  )
}

function ownerBands(node: HTMLElement): Band[] | undefined {
  const style = node.style,
    value = (name: string) => style.getPropertyValue(name)
  if (
    !['relative', 'absolute'].includes(value('position')) ||
    !['overflow-x', 'overflow-y'].every((name) =>
      initial(value(name), 'visible'),
    ) ||
    !integerPixels.test(value('width')) ||
    !integerPixels.test(value('height')) ||
    !['content-box', 'border-box'].includes(
      value('box-sizing') || 'content-box',
    ) ||
    !['left', 'right', 'top', 'bottom'].every(
      (side) =>
        zero(value('padding-' + side)) &&
        zero(value('border-' + side + '-width')),
    ) ||
    !['inline-start', 'inline-end', 'block-start', 'block-end'].every(
      (side) =>
        zero(value('padding-' + side)) &&
        zero(value('border-' + side + '-width')),
    ) ||
    !['min-width', 'min-height', 'min-inline-size', 'min-block-size'].every(
      (name) => zero(value(name)),
    ) ||
    !['max-width', 'max-height', 'max-inline-size', 'max-block-size'].every(
      (name) => initial(value(name), 'none'),
    ) ||
    !initial(value('aspect-ratio'), 'auto') ||
    Array.from(style).some(
      (name) => name.includes('radius') && !zero(value(name)),
    ) ||
    !initial(value('scroll-snap-type'), 'none') ||
    Array.from(node.childNodes).some(
      (child) =>
        child.nodeType !== Node.ELEMENT_NODE &&
        child.nodeType !== Node.COMMENT_NODE &&
        child.textContent,
    ) ||
    Array.from(node.children).some(
      (child) =>
        !['relative', 'absolute'].includes(
          (child as HTMLElement).style.position,
        ),
    )
  )
    return undefined
  const width = parseFloat(value('width')),
    height = parseFloat(value('height'))
  if (width <= 0 || height <= 0 || width > 4096 || height > 4096)
    return undefined
  if (
    !initial(value('inline-size'), `${width}px`) ||
    !initial(value('block-size'), `${height}px`)
  )
    return undefined
  return shadows(value('box-shadow'), width, height)
}

/** Synchronous core for a validated, privately parsed final SVG snapshot. */
export function normalizeInsetShadows(
  svg: SVGElement,
  root: HTMLElement,
  rulesSafe: boolean,
): boolean {
  const parsed = svg.ownerDocument
  if (
    !rulesSafe ||
    parsed.defaultView !== null ||
    parsed.contentType !== 'image/svg+xml' ||
    root.ownerDocument !== parsed ||
    !svg.contains(root)
  )
    return false
  const nodes = [
    root,
    ...Array.from(root.querySelectorAll('*')),
  ] as HTMLElement[]
  if (nodes.length > 128) return false
  const owners = nodes.filter(
    (node) => node.style.boxShadow && node.style.boxShadow !== 'none',
  )
  if (!owners.length || owners.length > 16) return false
  if (!nodes.every(safeBox)) return false
  const plans = owners.map((node) => ({ node, bands: ownerBands(node) }))
  if (
    plans.some((plan) => !plan.bands) ||
    !plans.some((plan) => plan.bands!.length)
  )
    return false
  // Build every replacement off-tree before making any changes. Unsupported
  // owners/rules reject the complete snapshot rather than partially rewriting.
  const prepared = plans.map(({ node, bands }) => {
    const fragment = parsed.createDocumentFragment()
    const children: HTMLElement[] = []
    bands!.forEach((band) => {
      const child = parsed.createElementNS(htmlNS, 'div') as HTMLElement
      const declarations: Record<string, string> = {
        all: 'initial',
        display: 'block',
        position: 'absolute',
        left: `${band.left}px`,
        top: `${band.top}px`,
        width: `${band.width}px`,
        height: `${band.height}px`,
        margin: '0',
        border: '0',
        padding: '0',
        'border-radius': '0',
        'box-sizing': 'border-box',
        'background-color': band.color,
        'pointer-events': 'none',
        'scroll-snap-align': 'none',
        'z-index': 'auto',
      }
      Object.keys(declarations).forEach((name) =>
        child.style.setProperty(name, declarations[name], 'important'),
      )
      fragment.append(child)
      children.push(child)
    })
    const originalStyle = node.getAttribute('style')
    const surrogate = parsed.createElementNS(htmlNS, 'div') as HTMLElement
    if (originalStyle != null) surrogate.setAttribute('style', originalStyle)
    surrogate.style.setProperty('box-shadow', 'none', 'important')
    return {
      node,
      fragment,
      children,
      originalStyle,
      style: surrogate.getAttribute('style')!,
    }
  })
  try {
    prepared.forEach(({ node, fragment, style }) => {
      node.setAttribute('style', style)
      // All original direct children are positioned, and no descendants have
      // negative stack levels. They therefore paint above the inserted bands.
      node.insertBefore(fragment, node.firstChild)
    })
    return true
  } catch {
    prepared.forEach(({ node, children, originalStyle }) => {
      children.forEach((child) => {
        if (child.parentNode === node) child.remove()
      })
      if (originalStyle == null) node.removeAttribute('style')
      else node.setAttribute('style', originalStyle)
    })
    return false
  }
}

/** Isolated URI adapter; integration can reuse the core's existing parsed tree. */
export function prepareInsetShadowSnapshot(
  source: string,
  width: number,
  height: number,
): string {
  let parserStyle: HTMLStyleElement | undefined
  try {
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width <= 0 ||
      height <= 0 ||
      source.length > 1_000_000 ||
      !/^data:image\/svg\+xml(?:;charset=utf-8)?,/i.test(source)
    )
      return source
    const xml = decodeURIComponent(source.slice(source.indexOf(',') + 1))
    if (!xml.includes('box-shadow')) return source
    const parsed = new DOMParser().parseFromString(xml, 'image/svg+xml')
    const svg = parsed.documentElement
    const children = Array.from(svg.children)
    const foreign = children.find(
      (child) => child.localName === 'foreignObject',
    )
    const root = foreign?.firstElementChild as HTMLElement | undefined
    if (
      svg.localName !== 'svg' ||
      svg.namespaceURI !== svgNS ||
      svg.getAttribute('width') !== `${width}` ||
      svg.getAttribute('height') !== `${height}` ||
      svg.getAttribute('viewBox') !== `0 0 ${width} ${height}` ||
      Array.from(svg.attributes).some(
        (attr) =>
          attr.namespaceURI !== 'http://www.w3.org/2000/xmlns/' &&
          !['width', 'height', 'viewBox'].includes(attr.name),
      ) ||
      !foreign ||
      foreign.namespaceURI !== svgNS ||
      foreign.getAttribute('width') !== '100%' ||
      foreign.getAttribute('height') !== '100%' ||
      foreign.getAttribute('x') !== '0' ||
      foreign.getAttribute('y') !== '0' ||
      Array.from(foreign.attributes).some(
        (attr) =>
          !['width', 'height', 'x', 'y', 'externalResourcesRequired'].includes(
            attr.name,
          ),
      ) ||
      children.some(
        (child) =>
          child !== foreign &&
          (child.namespaceURI !== svgNS || child.localName !== 'style'),
      ) ||
      foreign.children.length !== 1 ||
      !root
    )
      return source
    const styles = Array.from(svg.querySelectorAll('style'))
    const parserDocument = document.implementation.createHTMLDocument()
    parserStyle = parserDocument.createElement('style')
    parserDocument.head.append(parserStyle)
    const rulesSafe = styles.every((style) => {
      const text = style.textContent || ''
      if (/@import\b|@namespace\b|\\/i.test(text)) return false
      parserStyle!.textContent = text
      const rules = parserStyle!.sheet?.cssRules
      return !!rules && safeInsetShadowRules(rules, root)
    })
    if (!normalizeInsetShadows(svg as unknown as SVGElement, root, rulesSafe))
      return source
    return (
      source.slice(0, source.indexOf(',') + 1) +
      encodeURIComponent(new XMLSerializer().serializeToString(svg))
    )
  } catch {
    return source
  } finally {
    parserStyle?.remove()
  }
}
