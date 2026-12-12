let sequence = 0

function scene(kind) {
  const viewport = document.createElement('div')
  viewport.id = `visibility-viewport-${++sequence}`
  viewport.style.cssText =
    'position:fixed;left:32px;top:32px;width:160px;height:80px;overflow:hidden;background:white;z-index:2147483647'
  const root = document.createElement('div')
  root.id = `visibility-root-${sequence}`
  root.style.cssText =
    'display:block;width:160px;height:80px;margin:0;padding:0;border:0;background:red;content-visibility:auto'
  root.innerHTML =
    '<div style="width:160px;height:40px;margin-top:24px;background:blue"></div><div style="width:160px;height:40px;background:red"></div>'
  if (kind === 'shared-rule-isolation') {
    root.style.display = 'flex'
    root.innerHTML =
      '<section style="flex:none;width:80px;height:80px;content-visibility:auto;background:red"><div style="width:80px;height:40px;margin-top:24px;background:blue"></div></section><section style="flex:none;width:40px;height:80px;content-visibility:visible;background:lime"><div style="width:80px;height:40px;background:blue"></div></section>'
    const style = document.createElement('style')
    style.textContent = `#${root.id}>section{contain:paint!important}`
    root.append(style)
  }
  if (kind === 'inline-important-auto-new-visible')
    root.style.setProperty('content-visibility', 'auto', 'important')
  if (kind === 'retained-important-auto') {
    const style = document.createElement('style')
    style.textContent = `#${root.id}{content-visibility:auto!important}`
    root.prepend(style)
  }
  viewport.append(root)
  document.body.append(viewport)
  return { viewport, root }
}

function transform(root, kind) {
  if (
    [
      'callback-visible',
      'node-visible',
      'style-visible',
      'plugin-visible',
    ].includes(kind)
  )
    root.style.contentVisibility = 'visible'
  if (kind === 'callback-hidden') root.style.contentVisibility = 'hidden'
  if (kind === 'callback-contain-none') root.style.contain = 'none'
  if (kind === 'callback-contain-size') root.style.contain = 'size'
  if (
    kind === 'callback-important-visible' ||
    kind === 'callback-important-auto'
  ) {
    const style = root.ownerDocument.createElement('style')
    style.textContent = `#${root.id}{content-visibility:${kind.endsWith('-auto') ? 'auto' : 'visible'}!important;contain:none!important}`
    root.append(style)
  }
  if (kind === 'inline-important-auto-new-visible') {
    const style = root.ownerDocument.createElement('style')
    style.textContent = `#${root.id}{content-visibility:visible!important}`
    root.append(style)
  }
  if (
    kind === 'callback-important-hidden' ||
    kind === 'callback-important-contain-strict'
  ) {
    const style = root.ownerDocument.createElement('style')
    style.textContent = `#${root.id}{${kind.endsWith('-hidden') ? 'content-visibility:hidden!important' : 'contain:strict!important'}}`
    root.append(style)
  }
  if (kind === 'callback-visible-plugin-auto')
    root.style.contentVisibility = 'auto'
}

export async function checkContentVisibility(api, kind, readNative) {
  const source = scene(kind)
  const original = source.viewport.outerHTML
  let expected
  let capture
  let renderer
  try {
    // Establish the live source's painted state before testing a frozen copy.
    // A newly inserted auto subtree can still be skipped until its first paint.
    await readNative(source.viewport.id)
    // A real rendered descendant checks the auto ancestor's skipped state.
    const box = source.root.querySelector('div')
    const sourceActive = box.checkVisibility({ contentVisibilityAuto: true })
    const options = { pixelRatio: 1, skipFonts: true }
    let callbackVisibility
    if (kind.startsWith('callback-')) {
      options.onClone = ({ root }) => {
        callbackVisibility = root.style.contentVisibility
        if (kind === 'callback-visible-plugin-auto')
          root.style.contentVisibility = 'visible'
        else transform(root, kind)
      }
    }
    if (kind === 'node-visible')
      options.onCloneNode = (original, copy) => {
        if (original === source.root) transform(copy, kind)
      }
    if (kind === 'style-visible')
      options.style = { contentVisibility: 'visible' }
    if (kind === 'plugin-visible' || kind === 'callback-visible-plugin-auto')
      options.plugins = [
        {
          name: 'visibility-control',
          transformClone: ({ root }) => transform(root, kind),
        },
      ]
    if (kind === 'selected-auto')
      options.includeStyleProperties = ['content-visibility', 'contain']
    if (kind === 'selected-empty') options.includeStyleProperties = []
    if (kind === 'selected-cv-only')
      options.includeStyleProperties = ['content-visibility']
    if (kind === 'selected-contain-only')
      options.includeStyleProperties = ['contain']
    if (kind === 'inline-important-auto-new-visible')
      options.onClone = ({ root }) => transform(root, kind)
    renderer = api.createRenderer(options)
    capture = await renderer.capture(source.root)
    const actual = await capture.toImageData()
    const svg = decodeURIComponent((await capture.toSvg()).split(',')[1])
    const sourceUnchanged = source.viewport.outerHTML === original

    expected = scene(kind)
    transform(expected.root, kind)
    const native = await readNative(expected.viewport.id)
    const topInset = Math.max(
      0,
      Math.round(
        expected.root.getBoundingClientRect().top -
          expected.viewport.getBoundingClientRect().top,
      ),
    )
    if (actual.width !== native.width || actual.height !== native.height)
      throw new Error('Content-visibility dimensions differ')
    let differentChannels = 0
    let transparentPixels = 0
    let alphaDifferentPixels = 0
    for (let p = 0; p < actual.data.length; p += 4) {
      const alpha = actual.data[p + 3]
      const y = Math.floor(p / 4 / actual.width)
      if (alpha !== (y < topInset ? 0 : 255)) alphaDifferentPixels += 1
      if (alpha === 0) transparentPixels += 1
      // Native viewport is white: compare the same white composite, while
      // retaining a separate assertion on the exported alpha below.
      for (let c = 0; c < 3; c += 1) {
        const composite = Math.round(
          (actual.data[p + c] * alpha + 255 * (255 - alpha)) / 255,
        )
        if (composite !== native.data[p + c]) differentChannels += 1
      }
      if (native.data[p + 3] !== 255)
        throw new Error('Native viewport is not opaque')
    }
    return {
      sourceActive,
      sourceUnchanged,
      differentChannels,
      transparentPixels,
      expectedTransparentPixels:
        Math.min(actual.height, topInset) * actual.width,
      alphaDifferentPixels,
      callbackVisibility,
      svg,
    }
  } finally {
    capture?.dispose()
    renderer?.dispose()
    expected?.viewport.remove()
    source.viewport.remove()
  }
}
