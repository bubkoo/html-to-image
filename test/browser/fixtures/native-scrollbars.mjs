let sequence = 0
export const nativeScrollbarCases = [
  'legacy-zero',
  'legacy-scrolled',
  'legacy-orientation-zero',
  'legacy-orientation-scrolled',
  'legacy-quoted-orientation-scrolled',
  'legacy-track-piece-zero',
  'legacy-track-piece-scrolled',
  'legacy-cascade-scrolled',
  'legacy-important-scrolled',
  'legacy-layers-scrolled',
  'standard-zero',
  'standard-scrolled',
  'rounded-track-shadow',
  'rounded-track-shadow-transparent',
]

export async function checkNativeScrollbars(api, kind, readNative) {
  if (kind.startsWith('rounded-track-shadow'))
    return checkRoundedScrollbar(api, kind, readNative)
  const root = document.createElement('div')
  root.id = `native-bars-${++sequence}`
  root.style.cssText =
    'position:absolute;left:0;top:0;width:100px;height:100px;overflow:hidden;background:white'
  const panel = document.createElement('div')
  panel.id = root.id + '-panel'
  const quoted = kind === 'legacy-quoted-orientation-scrolled'
  if (quoted) {
    panel.id += ',quoted'
    panel.setAttribute('data-theme', 'light, contrast')
  }
  panel.style.cssText =
    'width:100px;height:100px;overflow:scroll;background:green'
  const sheet = document.createElement('style')
  const id = '#' + CSS.escape(panel.id)
  sheet.textContent = `${id}::-webkit-scrollbar{width:10px;height:10px;background:red}${id}::-webkit-scrollbar-track{background:red}${id}::-webkit-scrollbar-thumb{background:black;border-radius:0}${id}::-webkit-scrollbar-corner{background:blue}`
  if (kind.includes('orientation')) {
    const horizontal = quoted
      ? `#${root.id}-absent,${id}[data-theme="light, contrast"]`
      : id
    sheet.textContent += `${horizontal}::-webkit-scrollbar-thumb:horizontal{background:yellow}${id}::-webkit-scrollbar-thumb:vertical{background:black}`
  }
  if (kind.includes('track-piece'))
    sheet.textContent += `#${panel.id}::-webkit-scrollbar-track-piece:start{background:cyan}#${panel.id}::-webkit-scrollbar-track-piece:end{background:red}`
  panel.className = 'native-scrollbar-low'
  if (kind.includes('cascade') || kind.includes('important'))
    sheet.textContent += `#${panel.id}::-webkit-scrollbar-thumb:horizontal{background:yellow}.native-scrollbar-low::-webkit-scrollbar-thumb:horizontal{background:cyan${kind.includes('important') ? '!important' : ''}}`
  if (kind.includes('layers'))
    sheet.textContent += `@layer barsFirst,barsSecond;@layer barsFirst{#${panel.id}::-webkit-scrollbar-thumb:horizontal{background:yellow!important}}@layer barsSecond{#${panel.id}::-webkit-scrollbar-thumb:horizontal{background:cyan!important}}`
  if (kind.startsWith('standard')) {
    panel.style.scrollbarWidth = 'thin'
    panel.style.scrollbarColor = 'black red'
  } else document.head.append(sheet)
  panel.innerHTML =
    '<div style="position:relative;width:200px;height:300px;background:green"><div style="position:absolute;left:44px;top:54px;width:4px;height:4px;background:blue"></div></div>'
  root.append(panel)
  document.body.append(root)
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  try {
    if (kind.endsWith('scrolled')) {
      panel.scrollLeft = 40
      panel.scrollTop = 50
    }
    const before = root.outerHTML,
      css = sheet.textContent,
      offsets = [panel.scrollLeft, panel.scrollTop]
    const native = readNative ? await readNative(root.id) : undefined
    const count = (data) => {
      const colors = { red: 0, black: 0, blue: 0, yellow: 0 }
      for (let n = 0; n < data.length; n += 4) {
        const pixel = Array.from(data.slice(n, n + 4)).join()
        if (pixel === '255,0,0,255') colors.red++
        if (pixel === '0,0,0,255') colors.black++
        if (pixel === '0,0,255,255') colors.blue++
        if (pixel === '255,255,0,255') colors.yellow++
      }
      return colors
    }
    const nativeColors = native ? count(native.data) : undefined
    if (
      native &&
      (panel.clientWidth < 100 || panel.clientHeight < 100) &&
      (!nativeColors.red || !nativeColors.black)
    )
      throw new Error(
        `${kind}: native scrollbar control is not red/black: ${JSON.stringify(nativeColors)}`,
      )
    if (quoted && nativeColors && !nativeColors.yellow)
      throw new Error(
        'The quoted selector did not paint a native horizontal thumb',
      )
    const capture = await renderer.capture(root)
    try {
      const image = await capture.toImageData()
      if (image.width !== 100 || image.height !== 100)
        throw new Error('bar viewport dimensions changed')
      const colors = count(image.data)
      if (native) {
        const different = image.data.findIndex(
          (value, i) => value !== native.data[i],
        )
        if (different !== -1)
          throw new Error(
            `${kind}: source/capture channel ${different}: ${image.data[different]}, expected ${native.data[different]}`,
          )
      }
      if (
        before !== root.outerHTML ||
        css !== sheet.textContent ||
        offsets[0] !== panel.scrollLeft ||
        offsets[1] !== panel.scrollTop
      )
        throw new Error('bar source mutated')
      return {
        kind,
        client: [panel.clientWidth, panel.clientHeight],
        offsets,
        nativeColors,
        captureColors: colors,
      }
    } finally {
      capture.dispose()
    }
  } finally {
    renderer.dispose()
    root.remove()
    sheet.remove()
  }
}

async function checkRoundedScrollbar(api, kind, readNative) {
  const frame = document.createElement('div')
  frame.id = `rounded-bars-${++sequence}`
  const transparent = kind.endsWith('-transparent')
  const background = transparent ? 'transparent' : 'white'
  frame.style.cssText = `position:absolute;left:0;top:0;width:240px;height:120px;background:${background}`
  const panel = document.createElement('div')
  panel.id = frame.id + '-panel'
  panel.style.cssText = `width:240px;height:120px;overflow:auto;background:${background}`
  panel.innerHTML =
    '<div style="height:320px"><div style="height:50px;background:blue"></div><div style="height:20px;background:green"></div></div>'
  frame.append(panel)
  const sheet = document.createElement('style')
  const id = '#' + panel.id
  sheet.textContent =
    id +
    '::-webkit-scrollbar{width:20px}' +
    id +
    '::-webkit-scrollbar-track{box-shadow:inset 0 0 5px grey;border-radius:10px}' +
    id +
    '::-webkit-scrollbar-thumb{background:red;border-radius:10px}' +
    id +
    '::-webkit-scrollbar-thumb:hover{background:#b30000}'
  document.head.append(sheet)
  document.body.append(frame)
  try {
    panel.scrollTop = 55
    const before = frame.outerHTML
    const native = await readNative(frame.id)
    const actual = await api.toImageData(frame, { pixelRatio: 1 })
    if (
      actual.width !== native.width ||
      actual.height !== native.height ||
      actual.width !== 240 ||
      actual.height !== 120 ||
      frame.outerHTML !== before ||
      panel.scrollTop !== 55
    ) {
      throw new Error(
        'Rounded scrollbar capture changed the measured box or source',
      )
    }
    if (transparent) {
      // The screenshot runner may compound against the document background.
      // Read the uncomposited output explicitly to catch an opaque readback.
      const corner = (actual.height - 1) * actual.width * 4
      if (actual.data[corner + 3] !== 0 || actual.data[3] !== 255)
        throw new Error('Rounded scrollbar capture changed the source alpha')
      return { kind }
    }
    // This pixel correction is specific to the Apple decoder. The other
    // engines still compare native content and the reserved track's thumb.
    const webKit272 = /Version\/27\.2\s+Safari\//.test(navigator.userAgent)
    const exactWebKit =
      webKit272 &&
      /^(Mac|iPhone|iPad|iPod)/.test(navigator.platform) &&
      typeof VideoFrame === 'function'
    const linuxWebKit = webKit272 && navigator.platform.startsWith('Linux ')
    const contentWidth = panel.clientWidth
    let nativeThumbPixels = 0
    let actualThumbPixels = 0
    for (let i = 0; i < actual.data.length; i += 4) {
      const x = (i / 4) % actual.width
      // The Linux 2D fallback can antialias the red thumb into the single
      // adjacent white column. Keep the native comparison for all core pixels.
      const thumbFringe =
        linuxWebKit &&
        x === contentWidth - 1 &&
        [0, 1, 2, 3].every((channel) => native.data[i + channel] === 255) &&
        actual.data[i] === 255 &&
        actual.data[i + 3] === 255 &&
        actual.data[i + 1] > 0 &&
        actual.data[i + 1] === actual.data[i + 2]
      if ((exactWebKit || x < contentWidth) && !thumbFringe) {
        for (let channel = 0; channel < 4; channel += 1) {
          if (actual.data[i + channel] !== native.data[i + channel])
            throw new Error(
              `Rounded scrollbar native pixel differs at channel ${i + channel}`,
            )
        }
      }
      if (x >= contentWidth) {
        const red = (data) =>
          data[i] === 255 &&
          data[i + 1] === 0 &&
          data[i + 2] === 0 &&
          data[i + 3] === 255
        if (red(native.data)) nativeThumbPixels++
        if (red(actual.data)) actualThumbPixels++
      }
    }
    if (contentWidth < 240 && (!nativeThumbPixels || !actualThumbPixels))
      throw new Error(
        'Rounded thumb was absent from the reserved scrollbar strip',
      )
    return { kind }
  } finally {
    frame.remove()
    sheet.remove()
  }
}
