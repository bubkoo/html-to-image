export async function checkFormAnimation({ createRenderer }, mode) {
  const frame = document.createElement('iframe')
  if (mode === 'frame') document.body.append(frame)
  const doc = mode === 'frame' ? frame.contentDocument : document
  const root = doc.createElement('form')
  root.id = 'motion-form'
  root.style.cssText =
    'width:96px;height:60px;background:lime;position:relative;overflow:hidden'
  const field = doc.createElement('input')
  field.type = 'hidden'
  const key = 'querySelectorAll'
  if (['field', 'frame', 'svg', 'unknown'].includes(mode)) field.name = key
  const style = doc.createElement('style')
  style.textContent =
    '@keyframes move{from{transform:translateX(0px)}to{transform:translateX(60px)}}' +
    '#motion-form #tile{animation:move 1s linear}'
  const tile = doc.createElement('div')
  tile.id = 'tile'
  tile.style.cssText = 'width:24px;height:40px;background:blue'
  root.append(style, tile, field)
  if (mode === 'frame') root.append(field.cloneNode())
  if (mode === 'svg')
    root.insertAdjacentHTML('beforeend', '<svg width="0" height="0"></svg>')
  doc.body.append(root)
  let reads = 0
  let calls = 0
  let receiver = false
  const hook = (copy) => {
    if (mode === 'clone') copy.querySelector('input').name = key
    else if (mode === 'unknown')
      copy.append(copy.ownerDocument.createElementNS('urn:probe', 'payload'))
    else {
      Object.defineProperty(copy, key, {
        get() {
          reads += 1
          if (mode === 'unrelated') return copy.querySelector('input')
          return function (selector) {
            calls += 1
            receiver = this === copy
            if (mode === 'throw') throw new Error('Custom query failed')
            return Element.prototype.querySelectorAll.call(this, selector)
          }
        },
      })
    }
  }
  const renderer = createRenderer({
    skipFonts: true,
    pixelRatio: 1,
    onClone: ['field', 'frame', 'svg'].includes(mode)
      ? undefined
      : ({ root: copy }) => hook(copy),
  })
  let capture
  try {
    const animation = tile.getAnimations()[0]
    animation.pause()
    animation.currentTime = 500
    await animation.ready
    const left =
      tile.getBoundingClientRect().left - root.getBoundingClientRect().left
    if (left !== 30) throw new Error('Unexpected native position')
    const before = root.outerHTML
    capture = await renderer.capture(root)
    if (root.outerHTML !== before || animation.currentTime !== 500)
      throw new Error('Source form changed')
    root.remove()
    frame.remove()
    const { width, height, data } = await capture.toImageData()
    if (width !== 96 || height !== 60) throw new Error('Unexpected image size')
    const svg = decodeURIComponent(await capture.toSvg())
    const frozen = svg.includes('hti_animation_')
    if (mode === 'unknown') return !frozen && svg.includes('urn:probe')
    if (mode === 'unrelated') return !frozen && reads === 1 && calls === 0
    if (mode === 'throw')
      return !frozen && reads === 1 && calls === 1 && receiver
    if (mode === 'getter' && !(reads === 1 && calls === 1 && receiver))
      throw new Error('Unexpected selector call')
    let different = 0
    for (let i = 0; i < width * height; i += 1) {
      const x = i % width
      const blue = x >= left && x < left + 24 && i < 40 * width
      if (
        data[4 * i] !== 0 ||
        data[4 * i + 1] !== (blue ? 0 : 255) ||
        data[4 * i + 2] !== (blue ? 255 : 0) ||
        data[4 * i + 3] !== 255
      )
        different += 1
    }
    if (different) throw new Error(`${different} mismatched animation pixels`)
    return frozen
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
    frame.remove()
  }
}
