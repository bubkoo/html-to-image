export const animationCases = [
  'normal',
  'pseudo-important',
  'data-link-important',
  'uri-identity',
  'callback-transform',
  'callback-transform-important',
  'callback-delay',
  'callback-delay-important',
  'callback-append-important',
  'imperative-updateTiming',
  'imperative-setKeyframes',
  'source-important-callback-delay',
  'native-duration-callback-duration',
  'native-duration-same-css-rewrite',
]
let serial = 0
async function create(mode, oracle) {
  const id = 'animation-capture-' + serial++,
    boxID = id + '-box'
  const root = document.createElement('div'),
    box = document.createElement('div')
  root.id = id
  box.id = boxID
  root.style.cssText =
    'width:40px;height:20px;margin:0;padding:0;border:0;position:relative;overflow:hidden;background:white'
  box.style.cssText = 'width:20px;height:20px;background:red'
  const pseudo = [
    'pseudo-important',
    'data-link-important',
    'uri-identity',
    'source-important-callback-delay',
  ].includes(mode)
  const linked = ['data-link-important', 'uri-identity'].includes(mode)
  const style = document.createElement(linked ? 'link' : 'style')
  const selector = '#' + id + ' #' + boxID + (pseudo ? '::before' : '')
  const css =
    '@keyframes shift{from{transform:translateX(0px)}to{transform:translateX(20px)}}' +
    selector +
    '{' +
    (pseudo
      ? 'content:"";display:block;width:20px;height:20px;background:red;'
      : '') +
    'animation:shift 1s linear' +
    (pseudo ? '!important' : '') +
    '}'
  let loaded
  if (linked) {
    style.rel = 'stylesheet'
    style.href = 'data:text/css;charset=utf-8,' + encodeURIComponent(css)
    loaded = new Promise((resolve, reject) => {
      style.onload = resolve
      style.onerror = () => reject(Error('data CSS failed'))
    })
  } else style.textContent = css
  root.append(style)
  if (mode === 'uri-identity') {
    const identity = document.createElement('style')
    identity.textContent =
      'link[href="' +
      style.href +
      '"] ~ #' +
      boxID +
      '::before{background:red!important}link:not([href="' +
      style.href +
      '"]) ~ #' +
      boxID +
      '::before{background:blue!important}'
    root.append(identity)
  }
  root.append(box)
  if (pseudo) box.style.background = 'transparent'
  document.body.append(root)
  if (loaded) await loaded
  const change = (copy) => {
    const target = copy.querySelector('#' + boxID)
    if (
      mode === 'callback-transform' ||
      mode === 'callback-transform-important'
    )
      target.style.setProperty(
        'transform',
        'translateX(30px)',
        mode.endsWith('important') ? 'important' : '',
      )
    if (mode === 'callback-delay' || mode === 'callback-delay-important') {
      target.style.setProperty(
        'animation-delay',
        '-0.75s',
        mode.endsWith('important') ? 'important' : '',
      )
      target.style.setProperty(
        'animation-play-state',
        'paused',
        mode.endsWith('important') ? 'important' : '',
      )
    }
    if (
      mode === 'callback-append-important' ||
      mode === 'source-important-callback-delay'
    ) {
      const late = document.createElement('style')
      late.textContent =
        selector +
        '{animation-delay:-0.75s!important;animation-play-state:paused!important}'
      copy.append(late)
    }
    if (mode === 'native-duration-callback-duration')
      target.style.animationDuration = '2s'
    if (mode === 'native-duration-same-css-rewrite') {
      const prior = copy.querySelector('style')
      const text = prior.textContent
      prior.textContent = text
    }
  }
  if (oracle) change(root)
  const animation = box.getAnimations({ subtree: true })[0]
  if (
    [
      'imperative-updateTiming',
      'native-duration-callback-duration',
      'native-duration-same-css-rewrite',
    ].includes(mode)
  )
    animation.effect.updateTiming({ duration: 2000 })
  if (mode === 'imperative-setKeyframes')
    animation.effect.setKeyframes([
      { transform: 'translateX(0px)' },
      { transform: 'translateX(40px)' },
    ])
  animation.pause()
  animation.currentTime =
    oracle &&
    (mode.startsWith('callback-delay') ||
      ['callback-append-important', 'source-important-callback-delay'].includes(
        mode,
      ))
      ? 0
      : 500
  await animation.ready
  const state = () =>
    JSON.stringify({
      markup: root.outerHTML,
      time: animation.currentTime,
      timing: animation.effect.getTiming(),
      frames: animation.effect.getKeyframes(),
      playState: animation.playState,
      pending: animation.pending,
      transform: getComputedStyle(box, pseudo ? '::before' : null).transform,
    })
  return {
    id,
    root,
    change,
    state,
    dispose() {
      animation.cancel()
      style.onload = null
      style.onerror = null
      root.remove()
    },
  }
}
export async function checkCSSAnimationSnapshot(api, mode, readNative) {
  if (!animationCases.includes(mode))
    throw Error('Unknown animation fixture ' + mode)
  const source = await create(mode, false),
    oracle = await create(mode, true)
  const renderer = api.createRenderer({
    width: 40,
    height: 20,
    pixelRatio: 1,
    skipFonts: true,
    onClone: ({ root }) => source.change(root),
  })
  let capture
  try {
    const native = await readNative(oracle.id),
      before = source.state()
    capture = await renderer.capture(source.root)
    const url = await capture.toSvg(),
      svg = decodeURIComponent(url.slice(url.indexOf(',') + 1)),
      parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
    const actual = await capture.toImageData()
    let differentChannels = 0
    if (actual.width !== native.width || actual.height !== native.height)
      throw Error('Native/export dimensions differ')
    actual.data.forEach((value, index) => {
      if (value !== native.data[index]) differentChannels++
    })
    const hrefs = [...source.root.querySelectorAll('link')].map((n) =>
      n.getAttribute('href'),
    )
    const outputHrefs = [...parsed.querySelectorAll('link')].map((n) =>
      n.getAttribute('href'),
    )
    const texts = [...source.root.querySelectorAll('style')].map(
      (n) => n.textContent,
    )
    const outputTexts = [
      ...parsed.querySelectorAll('#' + source.id + ' style'),
    ].map((n) => n.textContent)
    return {
      mode,
      differentChannels,
      sourceUnchanged: before === source.state(),
      hrefsUnchanged: JSON.stringify(hrefs) === JSON.stringify(outputHrefs),
      sourceStylesRetained: texts.every((text) => outputTexts.includes(text)),
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    source.dispose()
    oracle.dispose()
  }
}

export { create as createCSSAnimationFixture }
