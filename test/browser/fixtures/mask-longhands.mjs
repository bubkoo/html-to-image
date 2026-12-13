export const maskBorder =
  'linear-gradient(to right,black 50%,transparent 50%) 0 fill / 0 / 0 stretch'
export const pendingImageModes = [
  'pending-background-inline',
  'pending-background-stylesheet',
  'pending-mask-inline',
  'pending-mask-stylesheet',
]
export const pendingMaskBorderModes = [
  'pending-mask-border-inline',
  'pending-mask-border-stylesheet',
]
const size = 40
const svg = (half) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="${half ? 20 : 40}" height="40" fill="white"/></svg>`

export const borderProperties = [
  'mask-border-source',
  'mask-border-slice',
  'mask-border-width',
  'mask-border-outset',
  'mask-border-repeat',
  'mask-border-mode',
  '-webkit-mask-box-image-source',
  '-webkit-mask-box-image-slice',
  '-webkit-mask-box-image-width',
  '-webkit-mask-box-image-outset',
  '-webkit-mask-box-image-repeat',
]
export function borderState(style) {
  return Object.fromEntries(
    borderProperties.map((name) => [
      name,
      [style.getPropertyValue(name), style.getPropertyPriority(name)],
    ]),
  )
}
export function setMaskBorder(style, source, priority = '') {
  const property = CSS.supports('-webkit-mask-box-image', maskBorder)
    ? '-webkit-mask-box-image'
    : 'mask-border'
  style.setProperty(property, source || maskBorder, priority)
}
function png(data) {
  const canvas = document.createElement('canvas')
  canvas.width = data.width
  canvas.height = data.height
  canvas.getContext('2d').putImageData(data, 0, 0)
  return canvas.toDataURL().split(',')[1]
}
export async function checkMaskLonghands(api, mode, readNative, record) {
  const pending = mode.startsWith('pending-')
  const pendingBackground = mode.startsWith('pending-background')
  const pendingBorder = mode.startsWith('pending-mask-border')
  const border = mode !== 'mask-image-url'
  const hasURL = !mode.startsWith('gradient-border')
  const alias = mode === 'gradient-border-alias'
  const animated = mode.startsWith('gradient-border-child-animation')
  const text = svg(
    pending || mode === 'mask-image-url' || mode === 'mask-border-url',
  ).replace(
    'fill="white"',
    pendingBackground || mode === 'background-image-url-border'
      ? 'fill="red"'
      : 'fill="white"',
  )
  const blob = new Blob([text], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const image = new Image()
  image.src = url
  await image.decode()
  const scene = document.createElement('div')
  scene.style.cssText =
    'position:fixed;left:0;top:0;display:flex;gap:8px;background:lime;z-index:2147483647'
  const source = document.createElement('div')
  source.style.cssText =
    'display:block;flex:none;width:40px;height:40px;margin:0;padding:0;border:0;background:red'
  source.id = 'mask-source-' + crypto.randomUUID()
  if (alias) {
    source.style.cssText =
      'display:block;flex:none;width:40px;height:40px;margin:0;padding:0;box-sizing:border-box;border:0 solid lime;border-top-width:4px!important;background-color:blue!important;opacity:1!important'
    const style = document.createElement('style')
    style.textContent = `#${source.id}{background-color:red!important;opacity:.5!important}`
    source.append(style)
  }
  const oracle = source.cloneNode(true)
  if (alias) {
    oracle.querySelectorAll('style').forEach((node) => node.remove())
    oracle.style.cssText =
      'display:block;flex:none;width:40px;height:40px;margin:0;padding:0;border:0;background:red'
  }
  oracle.id = 'mask-oracle-' + crypto.randomUUID()
  const apply = (element) => {
    const style = element.style
    if (pending) {
      const property = pendingBackground
        ? 'background'
        : pendingBorder
          ? '-webkit-mask-box-image'
          : 'mask'
      const image = `url("${url}")${pendingBorder ? ' 0 fill / 0 / 0 stretch' : ''}`
      const value = `var(--missing-image, ${image})`
      if (mode.endsWith('-stylesheet')) {
        const rule = element.ownerDocument.createElement('style')
        rule.textContent = `#${element.id}{${property}:${value}!important}`
        element.append(rule)
      } else style.setProperty(property, value, 'important')
      return
    }
    if (mode === 'background-image-url-border') {
      style.setProperty('background-image', `url("${url}")`)
      style.setProperty('background-size', '40px 40px')
      style.setProperty('background-repeat', 'no-repeat')
    }
    if (mode === 'mask-image-url') {
      style.setProperty('mask-image', `url("${url}")`)
      style.setProperty('mask-size', '40px 40px')
      style.setProperty('mask-position', '0px 0px', 'important')
      style.setProperty('mask-repeat', 'no-repeat')
    }
    if (border)
      setMaskBorder(
        style,
        mode === 'mask-border-url'
          ? `url("${url}") 0 fill / 0 / 0 stretch`
          : undefined,
      )
  }
  apply(oracle)
  if (animated) apply(source)
  scene.append(source, oracle)
  document.body.append(scene)
  const animations = []
  if (animated) {
    const roots = [source, oracle]
    for (let i = 0; i < roots.length; i += 1) {
      const root = roots[i]
      const child = document.createElement('div')
      child.id = 'mask-animation-' + crypto.randomUUID()
      child.style.cssText = 'width:8px;height:40px;background:blue'
      if (mode.endsWith('-mask')) setMaskBorder(child.style)
      const name = 'shift-' + crypto.randomUUID()
      const style = document.createElement('style')
      style.textContent =
        `@keyframes ${name}{from{transform:translateX(0px)}to{transform:translateX(20px)}}` +
        `#${child.id}{animation:${name} 1s linear both}`
      root.append(style, child)
      const animation = child.getAnimations()[0]
      animation.pause()
      animation.currentTime = 500
      // eslint-disable-next-line no-await-in-loop
      await animation.ready
      animations.push(animation)
    }
  }
  const sourceState = () =>
    JSON.stringify({
      markup: source.outerHTML,
      animations: animations.slice(0, 1).map((animation) => ({
        currentTime: animation.currentTime,
        playState: animation.playState,
        pending: animation.pending,
        timing: animation.effect.getTiming(),
        frames: animation.effect.getKeyframes(),
      })),
    })
  const before = sourceState()
  const calls = []
  const computedDescriptor = Object.getOwnPropertyDescriptor(
    window,
    'getComputedStyle',
  )
  const computed = window.getComputedStyle
  let installed = false
  let cssTextReads = 0
  let hookState
  const renderer = api.createRenderer({ skipFonts: true, pixelRatio: 1 })
  let capture
  try {
    const native = await readNative(oracle.id)
    const nativeLeft = Array.from(
      native.data.slice(4 * (20 * 40 + 5), 4 * (20 * 40 + 5) + 4),
    )
    const nativeRight = Array.from(
      native.data.slice(4 * (20 * 40 + 35), 4 * (20 * 40 + 35) + 4),
    )
    oracle.remove()
    if (alias) {
      Object.defineProperty(window, 'getComputedStyle', {
        configurable: true,
        enumerable: computedDescriptor?.enumerable ?? true,
        writable: true,
        value(element, pseudo) {
          const result = Reflect.apply(computed, window, [element, pseudo])
          if (element !== source || pseudo) return result
          const serialization = document.createElement('div').style
          Array.from(result).forEach((name) =>
            serialization.setProperty(name, result.getPropertyValue(name)),
          )
          return new Proxy(result, {
            get(target, key) {
              if (key === 'cssText') {
                cssTextReads += 1
                return serialization.cssText
              }
              const value = Reflect.get(target, key, target)
              return typeof value === 'function' ? value.bind(target) : value
            },
          })
        },
      })
      installed = true
    }
    capture = await renderer.capture(source, {
      onClone: ({ root }) => {
        if (!animated) apply(root)
        if (alias) {
          root.style.setProperty('background-color', 'lime')
          root.style.setProperty('border-top-width', '0px')
        }
        hookState = {
          maskNames: Array.from(root.style).filter((name) => /mask/.test(name)),
          border: borderState(root.style),
          cssText: root.style.cssText,
          attribute: root.getAttribute('style'),
        }
      },
      resources: {
        resolve: (request) => {
          if (request.url !== url) return undefined
          calls.push({ url: request.url, kind: request.kind })
          return blob
        },
      },
    })
    const frozen = await capture.toSvg()
    const actual = await capture.toImageData()
    let alphaDifferentPixels = 0
    for (let y = 0; y < size; y += 1)
      for (let x = 0; x < size; x += 1)
        if (actual.data[4 * (y * size + x) + 3] !== (x < 20 ? 255 : 0))
          alphaDifferentPixels += 1
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    context.putImageData(actual, 0, 0)
    context.globalCompositeOperation = 'destination-over'
    context.fillStyle = 'lime'
    context.fillRect(0, 0, size, size)
    const opaque = context.getImageData(0, 0, size, size)
    let differentChannels = 0
    for (let i = 0; i < native.data.length; i += 1)
      if (native.data[i] !== opaque.data[i]) differentChannels += 1
    const decoded = decodeURIComponent(frozen.slice(frozen.indexOf(',') + 1))
    const result = {
      mode,
      nativeLeft,
      nativeRight,
      differentChannels,
      alphaDifferentPixels,
      sourceUnchanged: sourceState() === before,
      resourceCalls: calls.length,
      embeddedURL: hasURL ? decoded.includes('data:image/svg+xml') : true,
      originalURLRetained: decoded.includes(url),
      maskBorderBefore: borderState(oracle.style),
      hookState,
      cssTextReads,
      ...(animated
        ? {
            animationTime: animations[0].currentTime,
            animationPlayState: animations[0].playState,
            frozenAnimation: decoded.includes('--hti_animation_'),
            nativePoseInside: Array.from(
              native.data.slice(4 * (20 * 40 + 12), 4 * (20 * 40 + 12) + 4),
            ),
            nativePoseRight: Array.from(
              native.data.slice(4 * (20 * 40 + 16), 4 * (20 * 40 + 16) + 4),
            ),
          }
        : {}),
      userAgent: navigator.userAgent,
    }
    if (record)
      await record({
        ...result,
        engine: 'mask-longhands',
        kind: mode + '-' + crypto.randomUUID(),
        native: png(native),
        capture: png(actual),
        frozenSVG: frozen,
        sourceHTML: source.outerHTML,
      })
    return result
  } finally {
    if (installed) {
      if (computedDescriptor)
        Object.defineProperty(window, 'getComputedStyle', computedDescriptor)
      else delete window.getComputedStyle
    }
    capture?.dispose()
    renderer.dispose()
    animations.forEach((animation) => animation.cancel())
    scene.remove()
    URL.revokeObjectURL(url)
  }
}
