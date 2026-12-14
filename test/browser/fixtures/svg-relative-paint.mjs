const ns = 'http://www.w3.org/2000/svg'
const prefix = '/test/browser/fixtures/svg-relative-paint/'
const red = [255, 0, 0, 255],
  green = [0, 128, 0, 255],
  white = [255, 255, 255, 255],
  inlineFallback = [128, 0, 128, 255],
  blue = [0, 0, 255, 255]
const cascadeCases = [
  'attribute-override',
  'inline-override',
  'inline-important',
]
const crossDocumentCases = [
  'cross-document-attribute-override',
  'cross-document-inline-override',
]
const inheritedPaintCases = [
  'inherited-attribute',
  'inherited-inline',
  'inherited-symbol',
  'inherited-explicit',
  'inherited-stroke',
  'inherited-explicit-override',
  'inherited-sibling-css',
]
export const relativePaintCases = [
  'attribute-relative',
  'inline-relative',
  'absolute-self',
  ...cascadeCases,
  ...crossDocumentCases,
  'inactive-important',
  'xml-base-same-file',
  ...inheritedPaintCases,
]
const safariPaintAssets = {
  'external-smil': 'animated-sprite.svg',
  'selector-external-smil': 'animated-selector-sprite.svg',
  'external-smil-dependency': 'animated-dependency-sprite.svg',
  'external-smil-dependency-timed': 'timed-dependency-sprite.svg',
  'external-smil-dependency-event': 'event-dependency-sprite.svg',
  'external-smil-dependency-valid-event': 'valid-event-dependency-sprite.svg',
  'external-smil-dependency-multi-event': 'multi-event-dependency-sprite.svg',
}
export const safariPaintCases = Object.keys(safariPaintAssets)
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
  const crossDocument = crossDocumentCases.includes(ids[0])
  const selector = ids[0] === 'selector-external-smil'
  if (crossDocument || selector || cascadeCases.includes(ids[0])) {
    const style = document.createElement('style')
    const target = crossDocument ? 'sprite.svg' : 'assets/override-sprite.svg'
    style.textContent = selector
      ? 'rect[fill*="sprite.svg"],rect[style*="sprite.svg"]{x:5px!important;width:10px!important}'
      : `rect[id^="override-"]{fill:url(${prefix}${target}#paint)!important}`
    root.append(style)
  }
  const uses = ids.map((id, i) => {
    const svg = document.createElementNS(ns, 'svg'),
      use = document.createElementNS(ns, 'use')
    const asset =
      safariPaintAssets[id] ||
      (crossDocumentCases.includes(id)
        ? 'cross-document-override.svg'
        : cascadeCases.includes(id)
          ? 'override-sprite.svg'
          : id === 'inactive-important'
            ? 'inactive-sprite.svg'
            : id === 'xml-base-same-file'
              ? 'xml-base-same-file.svg'
              : id === 'inherited-sibling-css'
                ? 'inherited-css.svg'
                : 'sprite.svg')
    svg.setAttribute('width', '20')
    svg.setAttribute('height', '20')
    svg.style.flex = 'none'
    use.id = root.id + '-' + i
    use.setAttribute(
      'href',
      prefix +
        (id === 'page-flat'
          ? 'sprite.svg#flat'
          : `assets/${asset}#${id === 'file-flat' ? 'flat' : id}`),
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
  const deadline = performance.now() + 3000
  do {
    const widths = uses.map((use) => {
      try {
        return use.getBBox().width
      } catch {
        return -1
      }
    })
    samples.push(widths)
    if (widths.every((width) => width === 20)) return samples
    // Frame rates vary by engine and display. Keep the resource budget in milliseconds.
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => requestAnimationFrame(resolve))
  } while (performance.now() < deadline)
  throw new Error(
    `Native HTTP SVG geometry did not reach 20px in 3000ms. Last widths: ${samples.at(-1).join(', ')}`,
  )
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
  if (!relativePaintCases.includes(kind) && !safariPaintCases.includes(kind))
    throw new Error('Unknown relative paint control')
  const { root, uses } = scene([kind, 'page-flat', 'file-flat']),
    trace = measurementTrace(),
    requests = []
  const sourceBefore = root.outerHTML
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
    const bboxSamples = await ready(uses)
    const deadline = performance.now() + 3000
    let native = await readNative(root.id)
    // A loaded <use> can expose its geometry while the external paint server
    // is still pending. The inline declaration supplies this exact fallback.
    while (
      (kind === 'inline-important' || inheritedPaintCases.includes(kind)) &&
      equal(center(native, 0), inlineFallback) &&
      performance.now() < deadline
    ) {
      palette(native, [inlineFallback, red, green])
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => requestAnimationFrame(resolve))
      // eslint-disable-next-line no-await-in-loop
      native = await readNative(root.id)
    }
    const color = center(native, 0)
    if (
      !equal(color, red) &&
      !equal(color, green) &&
      !(crossDocumentCases.includes(kind) && equal(color, white)) &&
      !(kind === 'inherited-sibling-css' && equal(color, blue)) &&
      !(kind === 'external-smil-dependency' && equal(color, blue))
    )
      throw new Error(
        'Native paint is outside the controlled page/file palette',
      )
    if (kind === 'absolute-self' && !equal(color, green))
      throw new Error('Absolute-self native control is not file-green')
    if (kind === 'inherited-explicit-override' && !equal(color, red))
      throw new Error('Explicit page paint override did not stay red')
    if (kind === 'selector-external-smil') {
      try {
        palette(native, [color, red, green], true)
      } catch {
        palette(native, [color, red, green])
      }
    } else palette(native, [color, red, green])
    capture = await renderer.capture(root)
    const actual = await capture.toImageData(),
      frozenSVG = await capture.toSvg(),
      after = await readNative(root.id)
    return {
      kind,
      nativeMode: equal(color, red)
        ? 'page'
        : equal(color, green)
          ? 'file'
          : kind === 'inherited-sibling-css' && equal(color, blue)
            ? 'stylesheet'
            : 'unpainted',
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
    root.remove()
  }
}

export async function checkParentSVGPaintBase(api, kind, readNative) {
  const wrapper = document.createElement('div')
  wrapper.id = 'relative-paint-source-' + crypto.randomUUID()
  wrapper.style.cssText =
    'width:60px;height:20px;overflow:hidden;border:0;margin:0;padding:0'
  const frame = document.createElement('iframe')
  frame.style.cssText =
    'display:block;width:60px;height:80px;border:0;margin:0;padding:0'
  const loaded = new Promise((resolve) => {
    frame.onload = resolve
  })
  frame.src = prefix + 'page.html'
  wrapper.append(frame)
  document.body.append(wrapper)
  try {
    await loaded
    const view = frame.contentWindow
    const sourceBase = view.document.baseURI
    if (
      sourceBase !== frame.src ||
      sourceBase === document.baseURI ||
      !(api.createRenderer instanceof Function) ||
      api.createRenderer instanceof view.Function
    ) {
      throw new Error('Expected a parent API and a different-base HTTP source')
    }
    const fixture = await view.Function(
      'return import("/test/browser/fixtures/svg-relative-paint.mjs")',
    )()
    return await fixture.checkRelativePaintBase(api, kind, (id) => {
      const { x, y, width, height } = view.document
        .getElementById(id)
        .getBoundingClientRect()
      if (x !== 0 || y !== 0 || width !== 60 || height !== 20) {
        throw new Error('The HTTP source must fill its screenshot wrapper')
      }
      return readNative(wrapper.id)
    })
  } finally {
    frame.onload = null
    wrapper.remove()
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
