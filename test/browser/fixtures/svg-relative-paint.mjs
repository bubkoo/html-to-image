const ns = 'http://www.w3.org/2000/svg'
const prefix = '/test/browser/fixtures/svg-relative-paint/'
const red = [255, 0, 0, 255],
  green = [0, 128, 0, 255],
  white = [255, 255, 255, 255],
  blue = [0, 0, 255, 255]
export const relativePaintCases = [
  'attribute-relative',
  'inline-relative',
  'absolute-self',
  'selector-attribute',
  'selector-inline',
  'attribute-override',
  'inline-override',
  'inline-important',
  'cross-document-attribute-override',
  'cross-document-inline-override',
  'inactive-important',
  'xml-base-same-file',
]
export const relativePaintGuardCases = [
  'opaque-attribute',
  'opaque-inline',
  'external-smil',
  'selector-external-smil',
  'external-smil-dependency',
  'external-smil-dependency-timed',
]
export const relativePaintFallbackCases = ['external-smil-dependency-event']
export const relativePaintBoundaryCases = [
  'cross-document-attribute-override',
  'cross-document-inline-override',
]
const equal = (a, b) => a.every((value, i) => value === b[i])
const center = (image, tile) =>
  Array.from(
    image.data.slice(
      4 * (10 * image.width + tile * 20 + 10),
      4 * (10 * image.width + tile * 20 + 10) + 4,
    ),
  )
function differences(a, b) {
  if (a.width !== b.width || a.height !== b.height)
    throw new Error('Native/export dimensions differ')
  return a.data.reduce(
    (count, value, i) => count + Number(value !== b.data[i]),
    0,
  )
}
function scene(ids) {
  const root = document.createElement('div')
  root.id = 'relative-paint-' + crypto.randomUUID()
  root.style.cssText = `display:flex;width:${20 * ids.length}px;height:20px;margin:0;padding:0;background:white`
  const selector = ids[0].startsWith('selector-')
  const crossDocument = ids[0].startsWith('cross-document-')
  const overridden =
    ids[0].includes('override') || ids[0] === 'inline-important'
  if (selector || overridden) {
    const style = document.createElement('style')
    style.textContent = selector
      ? 'rect[fill*="sprite.svg"],rect[style*="sprite.svg"]{x:5px!important;width:10px!important}'
      : `rect[id^="override-"]{fill:url(/test/browser/fixtures/svg-relative-paint/${crossDocument ? '' : 'assets/override-'}sprite.svg#paint)!important}`
    root.append(style)
  }
  const uses = ids.map((id, i) => {
    const svg = document.createElementNS(ns, 'svg'),
      use = document.createElementNS(ns, 'use')
    svg.setAttribute('width', '20')
    svg.setAttribute('height', '20')
    svg.style.flex = 'none'
    use.id = root.id + '-' + i
    use.setAttribute(
      'href',
      prefix +
        (id === 'page-flat'
          ? 'sprite.svg#flat'
          : 'assets/' +
            (id === 'external-smil-dependency-event'
              ? 'event-dependency-sprite.svg'
              : id === 'external-smil-dependency-timed'
                ? 'timed-dependency-sprite.svg'
                : id === 'external-smil-dependency'
                  ? 'animated-dependency-sprite.svg'
                  : id === 'selector-external-smil'
                    ? 'animated-selector-sprite.svg'
                    : id.startsWith('selector-')
                      ? 'selector-sprite.svg'
                      : id.includes('override') || id === 'inline-important'
                        ? id.startsWith('cross-document-')
                          ? 'cross-document-override.svg'
                          : 'override-sprite.svg'
                        : id.startsWith('opaque-')
                          ? 'opaque-sprite.svg'
                          : id === 'inactive-important'
                            ? 'inactive-sprite.svg'
                            : id === 'xml-base-same-file'
                              ? 'xml-base-same-file.svg'
                              : id === 'external-smil'
                                ? 'animated-sprite.svg'
                                : 'sprite.svg') +
            '#' +
            (id === 'file-flat' ? 'flat' : id)),
    )
    use.setAttribute('width', '20')
    use.setAttribute('height', '20')
    use.style.pointerEvents = 'visiblePainted'
    svg.append(use)
    root.append(svg)
    return use
  })
  document.body.append(root)
  return { root, uses }
}
async function ready(uses) {
  const samples = []
  for (let i = 0; i < 60; i += 1) {
    const widths = uses.map((use) => {
      try {
        return use.getBBox().width
      } catch {
        return -1
      }
    })
    samples.push(widths)
    if (widths.every((width) => width === 20)) return samples
    // Resource geometry readiness only; native palette controls below remain independent.
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
  throw new Error('Native HTTP SVG control geometry did not load within60RAF')
}
function palette(image, colors, inset = false) {
  if (image.width !== 20 * colors.length || image.height !== 20)
    throw new Error('Native palette dimensions invalid')
  for (let y = 0; y < 20; y += 1)
    for (let x = 0; x < image.width; x += 1) {
      const at = 4 * (y * image.width + x),
        color =
          inset && x < 20 && (x < 5 || x >= 15)
            ? white
            : colors[Math.floor(x / 20)]
      if (color.some((v, i) => image.data[at + i] !== v))
        throw new Error('Independent native palette control not ready')
    }
}
// Test-only passive read shim. It returns the untouched native declaration.
function measurementTrace() {
  const notes = [],
    restores = []
  const loaded = (event) => {
    const frame = event.target
    if (
      !(frame instanceof HTMLIFrameElement) ||
      !frame.contentDocument?.querySelector('meta[data-svg-style-policy]')
    )
      return
    const view = frame.contentWindow,
      descriptor = Object.getOwnPropertyDescriptor(view, 'getComputedStyle'),
      original = view.getComputedStyle
    view.getComputedStyle = function (node, pseudo) {
      const style = Reflect.apply(original, view, [node, pseudo])
      if (
        !pseudo &&
        node.localName === 'rect' &&
        (
          node.getAttribute('fill') ||
          node.getAttribute('style') ||
          ''
        ).includes('sprite.svg')
      )
        notes.push({
          declared: node.getAttribute('fill'),
          inline: node.getAttribute('style'),
          measurementBase: node.baseURI,
          computedFill: style.getPropertyValue('fill'),
        })
      return style
    }
    restores.push(() => {
      if (descriptor)
        Object.defineProperty(view, 'getComputedStyle', descriptor)
      else delete view.getComputedStyle
    })
  }
  document.addEventListener('load', loaded, true)
  return {
    notes,
    dispose() {
      document.removeEventListener('load', loaded, true)
      restores.forEach((restore) => {
        try {
          restore()
        } catch (error) {
          notes.push({ phase: 'trace-restore', error: String(error) })
        }
      })
      restores.length = 0
    },
  }
}
export async function checkRelativePaintBase(api, kind, readNative) {
  if (
    ![
      ...relativePaintCases,
      ...relativePaintGuardCases,
      ...relativePaintFallbackCases,
      ...relativePaintBoundaryCases,
    ].includes(kind)
  )
    throw new Error('Unknown relative paint control')
  const { root, uses } = scene([kind, 'page-flat', 'file-flat']),
    trace = measurementTrace(),
    requests = []
  const sourceBefore = root.outerHTML
  let opaqueLink
  let opaqueCSS = false
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve({ url, kind }) {
        requests.push({ url, kind })
      },
    },
  })
  let capture
  try {
    if (kind.startsWith('opaque-')) {
      opaqueLink = document.createElement('link')
      opaqueLink.rel = 'stylesheet'
      const url = new URL(prefix + 'opaque-paint.css', location.href)
      url.port = String(Number(location.port) + 1)
      opaqueLink.href = url.href
      const loaded = new Promise((resolve, reject) => {
        opaqueLink.onload = resolve
        opaqueLink.onerror = reject
      })
      document.head.append(opaqueLink)
      await loaded
      try {
        void opaqueLink.sheet.cssRules
      } catch {
        opaqueCSS = true
      }
      if (!opaqueCSS)
        throw new Error('Cross-origin CSS control must be unreadable')
    }
    const bboxSamples = await ready(uses),
      native = await readNative(root.id),
      color = center(native, 0)
    const crossDocument = relativePaintBoundaryCases.includes(kind)
    if (
      !equal(color, red) &&
      !equal(color, green) &&
      !(crossDocument && equal(color, white)) &&
      !(kind === 'external-smil-dependency' && equal(color, blue))
    )
      throw new Error(
        'Native paint is outside the controlled page/file palette',
      )
    if (kind === 'absolute-self' && !equal(color, green))
      throw new Error('Absolute-self native control is not file-green')
    let nativeGeometry = 'full'
    if (kind.startsWith('selector-')) {
      try {
        palette(native, [color, red, green], true)
        nativeGeometry = 'inset'
      } catch {
        palette(native, [color, red, green])
      }
    } else palette(native, [color, red, green])
    capture = await renderer.capture(root)
    const actual = await capture.toImageData(),
      frozenSVG = await capture.toSvg(),
      after = await readNative(root.id)
    const nativeSMILApplied =
      kind === 'external-smil' || kind === 'external-smil-dependency'
        ? equal(color, red)
        : undefined
    let legacyFallbackPreserved
    if (
      nativeSMILApplied === false ||
      relativePaintFallbackCases.includes(kind)
    ) {
      try {
        // The unchanged master emits this exact red/red/green palette when
        // external SMIL is outside the measured fragment. This is an explicit
        // safety fallback, not native fidelity for the green WebKit source.
        palette(actual, [red, red, green])
        legacyFallbackPreserved = true
      } catch {
        legacyFallbackPreserved = false
      }
    }
    return {
      kind,
      nativeMode: equal(color, red)
        ? 'page'
        : equal(color, green)
          ? 'file'
          : 'unpainted',
      nativeGeometry,
      opaqueCSS,
      nativeSMILApplied,
      legacyFallbackPreserved,
      nativeColor: color,
      actualColor: center(actual, 0),
      differentChannels: differences(native, actual),
      sourceUnchanged:
        sourceBefore === root.outerHTML && differences(native, after) === 0,
      bboxSamples,
      requests,
      measurement: trace.notes,
      frozenSVG,
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    trace.dispose()
    opaqueLink?.remove()
    root.remove()
  }
}
export async function probeRelativePaintBase(readNative) {
  const { root, uses } = scene([
    'attribute-relative',
    'painted-probe',
    'solid-probe',
    'none-probe',
    'page-flat',
    'file-flat',
  ])
  try {
    const bboxSamples = await ready(uses),
      native = await readNative(root.id),
      color = center(native, 0)
    const nativeMode = equal(color, red)
      ? 'page'
      : equal(color, green)
        ? 'file'
        : 'unknown'
    if (nativeMode === 'unknown')
      throw new Error('Probe native relative paint control is not red/green')
    palette(native, [
      color,
      nativeMode === 'page' ? white : green,
      green,
      white,
      red,
      green,
    ])
    const hits = uses.map((use) => {
      const box = use.getBoundingClientRect()
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      return { hit: hit?.localName, matchesUse: hit === use }
    })
    const controlsValid = hits[2].matchesUse && !hits[3].matchesUse
    const predicted = controlsValid
      ? hits[1].matchesUse
        ? 'file'
        : 'page'
      : 'unknown'
    return {
      nativeMode,
      predicted,
      capability: predicted === nativeMode ? predicted : 'unknown',
      controlsValid,
      hits,
      bboxSamples,
      reason:
        predicted === nativeMode
          ? 'This controlled HTTP input agrees; not a general production capability'
          : 'Hit observation cannot distinguish actual native paint base; rejected',
      productionPolicyChanged: false,
    }
  } finally {
    root.remove()
  }
}
