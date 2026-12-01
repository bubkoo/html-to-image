export const animationContractCases = [
  'after',
  'same-name-filter',
  'inactive-rule',
  'losing-name',
  'losing-duration',
  'remove-style',
  'edit-keyframes',
  'remove-pseudo-helper',
  'remove-pseudo-class',
  'hidden-is',
  'attr-style',
  'unknown-namespace',
]
let sequence = 0
const stop = (box) => {
  box.style.setProperty('animation-name', 'none', 'important')
  box.style.setProperty('transform', 'none', 'important')
}
async function scene(kind, oracle) {
  const id = 'animation-contract-' + sequence++,
    boxID = id + '-box',
    styleID = id + '-style',
    childID = id + '-child',
    name = 'contract_phase_' + sequence
  const root = document.createElement('div'),
    box = document.createElement('div'),
    sheet = document.createElement('style')
  root.id = id
  box.id = boxID
  sheet.id = styleID
  root.style.cssText =
    'position:relative;width:40px;height:20px;margin:0;padding:0;border:0;overflow:hidden;background:white'
  box.style.cssText =
    'position:relative;width:20px;height:20px;margin:0;padding:0;border:0;background:red'
  const sel = '#' + id + ' #' + boxID,
    pseudo = ['after', 'remove-pseudo-helper', 'remove-pseudo-class'].includes(
      kind,
    )
  let frames =
    '@keyframes ' +
    name +
    '{from{transform:translateX(0px)}to{transform:translateX(20px)}}'
  let css =
    sel +
    (pseudo ? (kind === 'after' ? '::after' : '::before') : '') +
    '{' +
    (pseudo
      ? 'content:"";display:block;width:20px;height:20px;background:red;'
      : '') +
    'animation:' +
    name +
    ' 1s linear' +
    (pseudo ? '!important' : '') +
    '}'
  box.className = 'a'
  if (kind === 'after')
    css +=
      sel +
      '::before{content:"";position:absolute;left:0;top:0;width:3px;height:3px;background:blue}'
  if (kind === 'inactive-rule')
    css =
      sel +
      '.a{animation:' +
      name +
      ' 1s linear!important}' +
      sel +
      '.b{animation:' +
      name +
      ' 2s linear -1.5s paused!important}'
  if (kind === 'losing-name')
    css =
      sel +
      '.a{animation:' +
      name +
      ' 1s linear!important}' +
      sel +
      '{animation-name:unused}'
  if (kind === 'losing-duration')
    css =
      sel +
      '.a{animation:' +
      name +
      ' 1s linear!important}' +
      sel +
      '{animation:' +
      name +
      ' 2s linear -1.5s paused!important}'
  if (kind === 'attr-style')
    css += sel + '::after{content:attr(style);display:none}'
  if (pseudo) box.style.background = 'transparent'
  if (kind === 'same-name-filter') {
    const child = document.createElement('div')
    child.id = childID
    child.style.cssText =
      'position:absolute;width:0;height:0;animation:' + name + ' 1s linear'
    box.append(child)
  }
  if (kind === 'unknown-namespace') {
    const node = document.createElementNS('urn:animation-contract', 'q:payload')
    node.setAttribute('id', id + '-unknown')
    css += '#' + id + '-unknown{display:none}'
    node.setAttributeNS('urn:animation-attribute', 'a:kept', 'yes')
    root.append(node)
  }
  const metadata = {}
  const change = (copy) => {
    const target = copy.querySelector('#' + boxID),
      style = copy.querySelector('#' + styleID)
    if (['inactive-rule', 'losing-duration'].includes(kind))
      target.className = 'b'
    if (kind === 'losing-name') {
      target.className = 'b'
      target.style.setProperty('animation-name', 'unused', 'important')
      target.style.setProperty('transform', 'none', 'important')
    }
    if (kind === 'remove-style') {
      style.remove()
      stop(target)
      target.style.setProperty('transform', 'translateX(10px)', 'important')
    }
    if (kind === 'edit-keyframes') {
      style.textContent = style.textContent.replace(
        'translateX(20px)',
        'translateX(40px)',
      )
      target.style.animationDelay = '-0.5s'
      target.style.animationPlayState = 'paused'
    }
    if (kind === 'remove-pseudo-helper')
      target.querySelectorAll('style').forEach((node) => node.remove())
    if (kind === 'remove-pseudo-class') target.className = ''
    if (['hidden-is', 'attr-style', 'unknown-namespace'].includes(kind))
      stop(target)
    if (kind === 'hidden-is') {
      const button = document.createElement('button', {
        is: 'x-animation-contract-hidden',
      })
      button.id = id + '-hidden'
      button.style.display = 'none'
      button.removeAttribute('is')
      const html = Reflect.apply(
        Object.getOwnPropertyDescriptor(Element.prototype, 'outerHTML').get,
        button,
        [],
      )
      const xml = new XMLSerializer().serializeToString(button)
      metadata.hiddenHTML = /\sis\s*=/i.test(html)
      metadata.nativeXMLIs = new DOMParser()
        .parseFromString(xml, 'image/svg+xml')
        .documentElement.getAttribute('is')
      copy.append(button)
    }
  }
  sheet.textContent = frames + css
  root.prepend(sheet)
  root.append(box)
  document.body.append(root)
  if (oracle) change(root)
  const animations = box.getAnimations({ subtree: true })
  const time = oracle && !['after', 'same-name-filter'].includes(kind) ? 0 : 500
  for (let index = 0; index < animations.length; index++) {
    animations[index].pause()
    animations[index].currentTime = time
    // eslint-disable-next-line no-await-in-loop
    await animations[index].ready
  }
  const state = () =>
    JSON.stringify({
      html: root.outerHTML,
      animations: animations.map((animation) => ({
        time: animation.currentTime,
        playState: animation.playState,
        pending: animation.pending,
        timing: animation.effect.getTiming(),
        frames: animation.effect.getKeyframes(),
      })),
    })
  return {
    id,
    boxID,
    styleID,
    childID,
    root,
    box,
    sheet,
    change,
    state,
    metadata,
    dispose() {
      animations.forEach((animation) => animation.cancel())
      root.remove()
    },
  }
}
export async function checkAnimationContract(api, kind, readNative, record) {
  if (!animationContractCases.includes(kind))
    throw Error('Unknown animation contract ' + kind)
  const source = await scene(kind, false),
    oracle = await scene(kind, true)
  const before = source.state()
  const renderer = api.createRenderer({
    width: 40,
    height: 20,
    pixelRatio: 1,
    skipFonts: true,
    exclude: kind === 'same-name-filter' ? ['#' + source.childID] : undefined,
    onClone: ({ root }) => source.change(root),
  })
  let capture
  try {
    const native = await readNative(oracle.id)
    capture = await renderer.capture(source.root)
    const url = await capture.toSvg(),
      svg = decodeURIComponent(url.slice(url.indexOf(',') + 1)),
      xml = new DOMParser().parseFromString(svg, 'image/svg+xml')
    const image = await capture.toImageData()
    let differentChannels = 0
    if (image.width !== native.width || image.height !== native.height)
      throw Error('Native/export dimensions differ')
    image.data.forEach((value, index) => {
      if (value !== native.data[index]) differentChannels++
    })
    const privateExpected =
      ['after', 'same-name-filter'].includes(kind) ||
      (kind === 'hidden-is' && !source.metadata.hiddenHTML)
    let userChangeRetained = true
    const target = xml.querySelector('#' + source.boxID),
      style = xml.querySelector('#' + source.styleID)
    if (['inactive-rule', 'losing-name', 'losing-duration'].includes(kind))
      userChangeRetained = target.getAttribute('class') === 'b'
    if (kind === 'same-name-filter')
      userChangeRetained =
        !xml.querySelector('#' + source.childID) &&
        !!source.root.querySelector('#' + source.childID)
    if (kind === 'remove-style')
      userChangeRetained = !style && target.style.animationName === 'none'
    if (kind === 'edit-keyframes')
      userChangeRetained =
        style.textContent.includes('translateX(40px)') &&
        target.style.animationDelay === '-0.5s'
    if (kind === 'remove-pseudo-helper')
      userChangeRetained = !target.querySelector('style') && !!style
    if (kind === 'remove-pseudo-class')
      userChangeRetained =
        target.getAttribute('class') === '' && !!target.querySelector('style')
    if (kind === 'hidden-is')
      userChangeRetained =
        xml.querySelector('#' + source.id + '-hidden').getAttribute('is') ===
        source.metadata.nativeXMLIs
    if (kind === 'attr-style')
      userChangeRetained =
        style.textContent.includes('attr(style)') &&
        target.style.animationName === 'none'
    if (kind === 'unknown-namespace')
      userChangeRetained =
        xml
          .getElementsByTagNameNS('urn:animation-contract', 'payload')[0]
          ?.getAttributeNS('urn:animation-attribute', 'kept') === 'yes'
    const result = {
      kind,
      differentChannels,
      privateExpected,
      privateInstalled: svg.includes('hti_animation_'),
      sourceUnchanged: before === source.state(),
      userChangeRetained,
      metadata: source.metadata,
    }
    if (record) {
      const png = (pixels) => {
        const canvas = document.createElement('canvas')
        canvas.width = pixels.width
        canvas.height = pixels.height
        canvas.getContext('2d').putImageData(pixels, 0, 0)
        return canvas.toDataURL().split(',')[1]
      }
      await record({
        ...result,
        nativeDifferentChannels: differentChannels,
        native: png(native),
        capture: png(image),
        svg,
      })
    }
    return result
  } finally {
    capture?.dispose()
    renderer.dispose()
    source.dispose()
    oracle.dispose()
  }
}
