import { createNativeScrollScene } from './native-scroll.mjs'

let sequence = 0

export async function checkInsetShadowSnapshot(
  api,
  kind,
  readNative,
  pixelRatio = 1,
) {
  let root, owner, panel
  const attempts = kind === 'retry' ? 2 : 1
  if (kind === 'signed-order') {
    root = document.createElement('div')
    root.id = `inset-shadow-${++sequence}`
    root.style.cssText =
      'position:absolute;left:0;top:0;width:40px;height:40px;overflow:hidden;background:white;margin:0;padding:0'
    owner = document.createElement('div')
    owner.id = root.id + '-owner'
    owner.style.cssText =
      'position:relative;display:block;width:40px;height:40px;background:green;box-shadow:inset -12px 0 red,inset 0 -10px blue,inset 8px 0 purple'
    const dot = document.createElement('div')
    dot.style.cssText =
      'position:absolute;left:32px;top:32px;width:4px;height:4px;background:yellow'
    owner.append(dot)
    root.append(owner)
    document.body.append(root)
  } else {
    const scene = await createNativeScrollScene('padding-shadow')
    root = scene.root
    panel = scene.panel
    owner = root.querySelector('[id$="-marker"]')
    if (kind === 'overlap-auto' || kind === 'overlap-positive') {
      owner.style.boxShadow = 'inset 20px 0 red,inset 0 20px blue'
      const dot = owner.firstElementChild
      dot.style.left = '40px'
      dot.style.top = '18px'
      if (kind === 'overlap-positive') dot.style.zIndex = '2'
    }
    panel.style.scrollSnapType = 'none'
    panel.scrollLeft = panel.scrollTop = 40
  }
  await new Promise((resolve) => requestAnimationFrame(resolve))
  const source = root.outerHTML
  const offsets = panel ? [panel.scrollLeft, panel.scrollTop] : []
  const native = await readNative(root.id)
  const renderer = api.createRenderer({
    pixelRatio,
    skipFonts: true,
    stabilizationAttempts: attempts,
  })
  const originalDraw = CanvasRenderingContext2D.prototype.drawImage
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
  let imageDraws = 0,
    imageLoads = 0
  const sources = []
  let capture
  try {
    capture = await renderer.capture(root)
    const publicSVG = await capture.toSvg()
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      ...src,
      set(value) {
        if (String(value).startsWith('data:image/svg+xml')) {
          imageLoads += 1
          sources.push(String(value))
        }
        Reflect.apply(src.set, this, [value])
      },
    })
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      imageDraws += 1
      return Reflect.apply(originalDraw, this, args)
    }
    const actual = await capture.toImageData()
    const drawsAfterFirstRead = imageDraws
    const second = await capture.toImageData()
    const parse = (value) =>
      new DOMParser().parseFromString(
        decodeURIComponent(value.slice(value.indexOf(',') + 1)),
        'image/svg+xml',
      )
    const original = parse(publicSVG).getElementById(owner.id)
    const copies = sources.map((value) => parse(value).getElementById(owner.id))
    const publicXML = decodeURIComponent(
      publicSVG.slice(publicSVG.indexOf(',') + 1),
    )
    const privateSourceUnchanged = sources.every(
      (value) =>
        decodeURIComponent(value.slice(value.indexOf(',') + 1)).replace(
          /^<!-- html-to-image retry [\s\S]*? -->/,
          '',
        ) === publicXML,
    )
    const originalChildren = Array.from(original.children).map((child) =>
      child.getAttribute('style'),
    )
    const originalChildrenUnchanged = copies.every((copy) => {
      const children = Array.from(copy.children)
      return originalChildren.every(
        (style, index) =>
          children[
            children.length - originalChildren.length + index
          ].getAttribute('style') === style,
      )
    })
    return {
      kind,
      pixelRatio,
      devicePixelRatio: window.devicePixelRatio,
      differentChannels: actual.data.reduce(
        (count, value, index) => count + Number(value !== native.data[index]),
        0,
      ),
      dimensions: [actual.width, actual.height],
      nativeDimensions: [native.width, native.height],
      sourceUnchanged:
        root.outerHTML === source &&
        (!panel ||
          offsets.every(
            (value, index) =>
              value === [panel.scrollLeft, panel.scrollTop][index],
          )),
      publicSVGUnchanged: (await capture.toSvg()) === publicSVG,
      publicRetainsShadow: original.style.boxShadow !== 'none',
      privateSourceUnchanged,
      privateRemovesShadow: copies.every(
        (copy) => copy.style.boxShadow === 'none',
      ),
      addedBands: copies.map(
        (copy) => copy.children.length - original.children.length,
      ),
      originalChildrenUnchanged,
      imageDraws,
      imageLoads,
      attempts,
      secondReadUsesCache:
        drawsAfterFirstRead === imageDraws &&
        second.data.every((value, index) => value === actual.data[index]),
    }
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = originalDraw
    Object.defineProperty(HTMLImageElement.prototype, 'src', src)
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
}

export async function checkUnsupportedInsetRasterSource(api, kind) {
  const root = document.createElement('div')
  root.style.cssText =
    'position:absolute;left:0;top:0;display:block;width:40px;height:40px;background:green;box-shadow:inset 10px 0 red'
  document.body.append(root)
  const source = root.outerHTML
  const options =
    kind === 'fractional-ratio'
      ? { pixelRatio: 1.5 }
      : kind === 'larger-integer-ratio'
        ? { pixelRatio: 4 }
        : { pixelRatio: 1, canvasWidth: 80, canvasHeight: 40 }
  const renderer = api.createRenderer({ ...options, skipFonts: true })
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
  const sources = []
  let capture
  try {
    capture = await renderer.capture(root)
    const publicSVG = await capture.toSvg()
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      ...src,
      set(value) {
        if (String(value).startsWith('data:image/svg+xml'))
          sources.push(String(value))
        Reflect.apply(src.set, this, [value])
      },
    })
    await capture.toImageData()
    return {
      kind,
      sourceUnchanged: source === root.outerHTML,
      publicSVGUnchanged: (await capture.toSvg()) === publicSVG,
      privateSourceUnchanged: sources.length === 1 && sources[0] === publicSVG,
    }
  } finally {
    Object.defineProperty(HTMLImageElement.prototype, 'src', src)
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
}
