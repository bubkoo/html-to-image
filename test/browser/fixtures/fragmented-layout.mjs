let sequence = 0

function createScene() {
  const stage = document.createElement('div')
  stage.style.cssText =
    'position:fixed;left:32px;top:32px;width:300px;height:240px;display:flow-root;background:white;z-index:2147483647'
  const parent = document.createElement('div')
  parent.style.cssText =
    'display:flow-root;width:240px;height:160px;margin:0;padding:0'
  const root = document.createElement('div')
  root.id = 'fragmented-layout-' + ++sequence
  root.style.cssText =
    'display:block;width:160px;height:80px;margin:0;padding:0;border:0;background:red;column-count:2'
  root.innerHTML =
    '<div style="width:160px;height:40px;margin-top:24px;background:blue"></div><div style="width:160px;height:40px;background:red"></div>'
  parent.append(root)
  stage.append(parent)
  document.body.append(stage)
  return { stage, root }
}

function differences(a, b) {
  if (a.width !== b.width || a.height !== b.height)
    throw new Error('Fragment control dimensions differ')
  let count = 0
  for (let i = 0; i < a.data.length; i += 1)
    if (a.data[i] !== b.data[i]) count += 1
  return count
}

export async function checkFragmentedLayout(api, kind, readNative) {
  const { stage, root } = createScene()
  if (kind === 'shadowed-client-rects') {
    root.style.columnCount = 'auto'
    root.style.width = root.style.height = '40px'
    root.innerHTML =
      '<form style="display:block;width:40px;height:40px;margin:0;padding:0;border:0"><input type="hidden" name="getClientRects"><div style="width:40px;height:40px;background:blue"></div></form>'
  }
  if (kind === 'ancestor-parentElement' || kind === 'ancestor-getRootNode') {
    const form = document.createElement('form')
    form.style.cssText =
      'display:block;width:240px;height:160px;margin:0;padding:0;border:0'
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = kind.slice('ancestor-'.length)
    root.parentElement.append(form)
    form.append(input, root)
  }
  // Screenshot caret hiding restores CSS values, but can otherwise introduce
  // an empty style attribute. Start with canonical equivalent hidden styling.
  stage.querySelectorAll('input[type=hidden]').forEach((input) => {
    input.style.display = 'none'
  })
  let first = root.firstElementChild
  const metadataType =
    kind === 'shadowed-client-rects' ? typeof first.getClientRects : undefined
  const ancestorMetadataType = kind.startsWith('ancestor-')
    ? typeof root.parentElement[kind.slice('ancestor-'.length)]
    : undefined
  const nativeRectCount =
    kind === 'shadowed-client-rects'
      ? Reflect.apply(Element.prototype.getClientRects, first, []).length
      : undefined
  if (kind === 'section') {
    const section = document.createElement('section')
    section.style.cssText = first.style.cssText
    first.replaceWith(section)
    first = section
  }
  if (
    [
      'stylesheet-height',
      'selected-height',
      'selected-block-size',
      'policy-height',
    ].includes(kind)
  ) {
    first.style.removeProperty('height')
    const style = document.createElement('style')
    style.textContent = `#${root.id}>div:first-child{height:40px}`
    stage.prepend(style)
  }
  if (kind === 'auto-content') {
    first.style.height = 'auto'
    first.innerHTML = '<div style="height:40px;background:blue"></div>'
  }
  if (kind === 'edges-slice' || kind === 'edges-clone') {
    first.style.padding = '2px 0'
    first.style.borderTop = first.style.borderBottom = '1px solid lime'
    first.style.setProperty(
      'box-decoration-break',
      kind === 'edges-clone' ? 'clone' : 'slice',
    )
    first.style.setProperty(
      '-webkit-box-decoration-break',
      kind === 'edges-clone' ? 'clone' : 'slice',
    )
  }
  if (kind === 'ancestor-transform')
    root.parentElement.style.transform = 'scale(2)'
  if (kind === 'individual-scale') root.parentElement.style.scale = '2'
  const options = { pixelRatio: 1, skipFonts: true }
  const calls = new Map()
  if (kind === 'selected-empty') options.includeStyleProperties = []
  if (kind === 'selected-height') options.includeStyleProperties = ['height']
  if (kind === 'selected-block-size')
    options.includeStyleProperties = ['block-size']
  if (kind === 'policy-height')
    options.stylePropertiesForNode = (source) => {
      calls.set(source, (calls.get(source) || 0) + 1)
      return ['height']
    }
  let copyAxes
  options.onCloneNode = (source, copy) => {
    if (source !== first) return
    copyAxes = { height: copy.style.height, blockSize: copy.style.blockSize }
    if (kind === 'user-height') copy.style.height = '16px'
  }
  let oracle
  if (kind === 'user-height') {
    oracle = document.createElement('div')
    oracle.id = root.id + '-oracle'
    oracle.style.cssText =
      'position:fixed;left:32px;top:500px;width:160px;height:80px;display:flow-root;overflow:hidden;background:white'
    const copy = root.cloneNode(true)
    copy.removeAttribute('id')
    copy.firstElementChild.style.height = '16px'
    oracle.append(copy)
    document.body.append(oracle)
  }
  const outsideDomain = [
    'edges-slice',
    'edges-clone',
    'ancestor-transform',
    'individual-scale',
  ].includes(kind)
  const before = stage.outerHTML
  try {
    const native = await readNative(oracle?.id || root.id)
    oracle?.remove()
    const afterNative = stage.outerHTML
    const actual = await api.toImageData(root, options)
    const nativeDifferentChannels =
      actual.width === native.width && actual.height === native.height
        ? differences(actual, native)
        : null
    let unchangedControlChannels
    if (outsideDomain) {
      // Independent prior-copy control: restore the source CSSOM dimensions,
      // which the library copied before the reconstruction was introduced.
      const control = await api.toImageData(root, {
        pixelRatio: 1,
        skipFonts: true,
        onCloneNode(source, copy) {
          const style = getComputedStyle(source)
          copy.style.height = style.height
          copy.style.blockSize = style.blockSize
        },
      })
      unchangedControlChannels = differences(actual, control)
    }
    return {
      differentChannels: nativeDifferentChannels,
      unchangedControlChannels,
      sourceUnchanged: stage.outerHTML === before,
      sourceBeforeNative: before,
      sourceAfterNative: afterNative,
      sourceAfterCapture: stage.outerHTML,
      copyAxes,
      policyCalls: [...calls.values()],
      nativeDimensions: [native.width, native.height],
      captureDimensions: [actual.width, actual.height],
      unknownDomain: outsideDomain,
      metadataType,
      nativeRectCount,
      ancestorMetadataType,
    }
  } finally {
    oracle?.remove()
    stage.remove()
  }
}
