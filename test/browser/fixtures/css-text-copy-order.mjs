function differences(a, b) {
  if (a.width !== b.width || a.height !== b.height)
    throw new Error('cssText control dimensions differ')
  let count = 0
  for (let i = 0; i < a.data.length; i += 1)
    if (a.data[i] !== b.data[i]) count += 1
  return count
}

function png(image) {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d').putImageData(image, 0, 0)
  return canvas.toDataURL().split(',')[1]
}

function control(image, source) {
  if (image.width !== 20 || image.height !== 20)
    throw new Error('cssText native control is not20x20')
  for (let y = 0; y < 20; y += 1)
    for (let x = 0; x < 20; x += 1) {
      const expected = source
        ? y < 4
          ? [0, 255, 0, 255]
          : [0, 0, 255, 255]
        : [255, 0, 0, 255]
      const at = 4 * (y * 20 + x)
      if (expected.some((value, i) => image.data[at + i] !== value))
        throw new Error('cssText independent native control did not match')
    }
}

// One scenario shared by the ESM/UMD package consumers. The cssText shape
// adapter serializes actual native computed values; it does not invent any.
export async function checkCSSTextBorderOrder(api, readNative) {
  if (typeof api?.createRenderer !== 'function')
    throw new Error('Built createRenderer export missing')
  const nonce = crypto.randomUUID()
  const root = document.createElement('div')
  root.id = 'cssText-border-' + nonce
  root.style.cssText =
    'display:block;width:20px;height:20px;margin:0;padding:0;overflow:hidden'
  const box = document.createElement('div')
  box.id = root.id + '-box'
  box.style.cssText =
    'display:block;width:20px;height:20px;box-sizing:border-box;border:0 solid lime;border-top-width:4px!important;background-color:blue!important;opacity:1!important'
  const style = document.createElement('style')
  style.textContent = `#${box.id}{background-color:red!important;opacity:.5!important}`
  root.append(style, box)
  const oracle = document.createElement('div')
  oracle.id = root.id + '-intent'
  oracle.style.cssText =
    'display:block;width:20px;height:20px;margin:0;padding:0;border:0;background:red'
  const ownDescriptor = Object.getOwnPropertyDescriptor(
    window,
    'getComputedStyle',
  )
  const original = window.getComputedStyle
  let installed = false
  const restore = () => {
    if (!installed) return
    if (ownDescriptor)
      Object.defineProperty(window, 'getComputedStyle', ownDescriptor)
    else delete window.getComputedStyle
    installed = false
  }
  const observed = { calls: 0 }
  const result = {}
  let renderer,
    capture,
    cssTextReads = 0
  try {
    document.body.append(root, oracle)
    const sourceBefore = root.outerHTML
    const native = await readNative(root.id)
    const authored = await readNative(oracle.id)
    control(native, true)
    control(authored, false)
    Object.defineProperty(window, 'getComputedStyle', {
      configurable: true,
      enumerable: ownDescriptor?.enumerable ?? true,
      writable: true,
      value(element, pseudo) {
        const computed = Reflect.apply(original, window, [element, pseudo])
        if (element !== box || pseudo) return computed
        const serialization = document.createElement('div').style
        Array.from(computed).forEach((name) =>
          serialization.setProperty(name, computed.getPropertyValue(name)),
        )
        return new Proxy(computed, {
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
    renderer = api.createRenderer({
      pixelRatio: 1,
      skipFonts: true,
      onCloneNode(source, copy) {
        if (source !== box) return
        observed.calls += 1
        observed.borderPriority =
          copy.style.getPropertyPriority('border-top-width')
        observed.borderWidth = copy.style.getPropertyValue('border-top-width')
        observed.backgroundPriority =
          copy.style.getPropertyPriority('background-color')
        observed.opacityPriority = copy.style.getPropertyPriority('opacity')
        copy.style.setProperty('background-color', 'lime')
        copy.style.setProperty('border-top-width', '0px')
        observed.afterBorderWidth =
          copy.style.getPropertyValue('border-top-width')
        observed.afterBorderPriority =
          copy.style.getPropertyPriority('border-top-width')
        observed.afterBackgroundPriority =
          copy.style.getPropertyPriority('background-color')
      },
    })
    capture = await renderer.capture(root)
    const actual = await capture.toImageData()
    restore()
    const after = await readNative(root.id)
    Object.assign(result, {
      observed,
      cssTextReads,
      sourceBefore,
      sourceAfter: root.outerHTML,
      sourceUnchanged:
        sourceBefore === root.outerHTML && differences(native, after) === 0,
      differentChannels: differences(authored, actual),
      native: png(native),
      authored: png(authored),
      capture: png(actual),
      frozenSVG: decodeURIComponent(await capture.toSvg()),
    })
    return result
  } finally {
    capture?.dispose()
    renderer?.dispose()
    restore()
    root.remove()
    oracle.remove()
    result.cleaned = !root.isConnected && !oracle.isConnected
    result.getComputedStyleRestored = window.getComputedStyle === original
  }
}
