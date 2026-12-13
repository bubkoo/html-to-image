const selectors = [
  ['quoted', '&[data-token="a,b&c"]'],
  ['comment', '&/* keep , & */.active'],
  ['escaped', String.raw`&.token\&comma\,quote`],
  ['list', '&.active, &[data-token="absent"]'],
]
export const rootMarginNestingCases = [
  ...selectors.map(([name, selector]) => ({
    kind: 'color-' + name,
    mode: 'color',
    selector,
  })),
  ...selectors.map(([name, selector]) => ({
    kind: 'explicit-' + name,
    mode: 'explicit',
    selector,
  })),
  ...['mixed-before', 'mixed-after', 'group', 'layer'].map((name) => ({
    kind: 'unknown-' + name,
    mode: 'unknown',
  })),
  { kind: 'untouched', mode: 'untouched' },
  { kind: 'unknown-ancestor', mode: 'unknown', review: true },
  {
    kind: 'unknown-callback-mixed',
    mode: 'unknown',
    selector: '&.active, &[data-token="absent"]',
    review: true,
  },
]
async function pixels(id, readNativePNG) {
  const image = new Image()
  image.src = 'data:image/png;base64,' + (await readNativePNG(id))
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}
const sample = (image, x, y) =>
  Array.from(
    image.data.slice(4 * (y * image.width + x), 4 * (y * image.width + x) + 4),
  ).join(',')

// The oracle uses independent ordinary layout. It never imports the library or
// recreates its stylesheet/channel transformation.
export async function checkRootMarginNesting(api, kind, readNativePNG) {
  const spec = rootMarginNestingCases.find((item) => item.kind === kind)
  if (!spec) throw new Error('Unknown nested margin contract ' + kind)
  const { mode, selector } = spec
  const id = 'nested-margin-' + crypto.randomUUID(),
    size = mode === 'untouched' ? 40 : 20,
    root = document.createElement('div'),
    oracle = document.createElement('div')
  root.id = id
  root.className = 'active token&comma,quote'
  root.dataset.token = 'a,b&c'
  root.style.cssText = `width:${size}px;height:${size}px;background:green`
  if (mode === 'untouched') {
    root.style.display = 'flow-root'
    root.style.overflow = 'hidden'
  }
  const legacyBlue = kind === 'unknown-ancestor'
  const margin = '&.active{margin:24px!important}',
    color = '&.changed{background:blue!important}'
  let css = `#${id}{${selector || '&.active'}{margin:24px!important}${color}}`
  if (kind === 'unknown-mixed-before')
    css = `#${id}{color:green;${margin}${color}}`
  if (kind === 'unknown-mixed-after')
    css = `#${id}{${margin}color:green;${color}}`
  if (kind === 'unknown-group')
    css = `#${id}{@supports(display:block){${margin}}${color}}`
  if (kind === 'unknown-layer') css = `@layer nested{#${id}{${margin}${color}}}`
  if (mode === 'untouched')
    css = `#${id}{&.active, & .untouched{margin:24px!important}${color}}`
  if (legacyBlue) css = 'body ' + css
  let finalCSS = css
  const style = document.createElement('style')
  style.textContent = css
  root.append(style)
  if (mode === 'untouched') {
    const child = document.createElement('div')
    child.className = 'untouched'
    child.style.cssText = 'width:8px;height:8px;background:red'
    root.append(child)
  }
  oracle.id = id + '-oracle'
  oracle.style.cssText = `position:fixed;z-index:2147483647;left:80px;top:0;width:${size}px;height:${size}px;background:blue`
  if (mode === 'explicit' || mode === 'untouched') {
    oracle.style.display = 'flow-root'
    oracle.style.overflow = 'hidden'
    oracle.style.background = mode === 'explicit' ? 'white' : 'blue'
    const child = document.createElement('div')
    child.style.cssText =
      mode === 'explicit'
        ? 'width:20px;height:20px;margin:16px;background:blue'
        : 'width:8px;height:8px;margin:24px;background:red'
    oracle.append(child)
  }
  document.body.append(root, oracle)
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  let capture
  try {
    if (
      getComputedStyle(root).marginLeft !== '24px' ||
      getComputedStyle(root).backgroundColor !== 'rgb(0, 128, 0)'
    )
      throw new Error(kind + ': native nested margin/green precondition failed')
    if (
      mode === 'untouched' &&
      getComputedStyle(root.querySelector('.untouched')).marginLeft !== '24px'
    )
      throw new Error(kind + ': native descendant margin precondition failed')
    const before = root.outerHTML,
      native =
        mode === 'unknown' && !legacyBlue
          ? undefined
          : await pixels(oracle.id, readNativePNG)
    if (native) {
      if (native.width !== size || native.height !== size)
        throw new Error(kind + ': oracle dimensions differ')
      const valid =
        mode === 'explicit'
          ? sample(native, 0, 0) === '255,255,255,255' &&
            sample(native, 19, 19) === '0,0,255,255'
          : sample(native, 0, 0) === '0,0,255,255' &&
            (mode !== 'untouched' || sample(native, 24, 24) === '255,0,0,255')
      if (!valid) throw new Error(kind + ': independent native oracle failed')
    }
    capture = await renderer.capture(root, {
      onClone({ root: clone }) {
        clone.classList.add('changed')
        if (mode === 'explicit') clone.style.margin = '16px'
        if (legacyBlue) clone.style.background = 'blue'
        if (kind === 'unknown-callback-mixed') {
          finalCSS = `#${id}{color:green;${selector}{margin:24px!important}${color}}`
          clone.querySelector('style').textContent = finalCSS
        }
      },
    })
    const url = await capture.toSvg(),
      svg = decodeURIComponent(url.slice(url.indexOf(',') + 1)),
      actual = await capture.toImageData()
    if (actual.width !== size || actual.height !== size)
      throw new Error(kind + ': capture dimensions differ')
    let alphaDifferentPixels = 0
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const alpha =
          (mode === 'unknown' && !legacyBlue) ||
          (mode === 'explicit' && (x < 16 || y < 16))
            ? 0
            : 255
        if (actual.data[4 * (y * size + x) + 3] !== alpha)
          alphaDifferentPixels++
      }
    let compared = actual
    if (mode === 'explicit') {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const context = canvas.getContext('2d')
      context.putImageData(actual, 0, 0)
      context.globalCompositeOperation = 'destination-over'
      context.fillStyle = 'white'
      context.fillRect(0, 0, size, size)
      compared = context.getImageData(0, 0, size, size)
    }
    let differentChannels = 0
    compared.data.forEach((value, index) => {
      // Unknown contexts assert exact legacy transparent output, not native
      // fidelity. Their complete author stylesheet must remain untouched.
      if (value !== (native ? native.data[index] : 0)) differentChannels++
    })
    const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
    return {
      kind,
      mode,
      differentChannels,
      alphaDifferentPixels,
      sourceUnchanged:
        root.outerHTML === before &&
        getComputedStyle(root).marginLeft === '24px',
      privateInstalled: svg.includes('--hti-'),
      legacyStylesRetained:
        mode !== 'unknown' ||
        parsed.querySelector('style')?.textContent === finalCSS,
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    oracle.remove()
    root.remove()
  }
}
