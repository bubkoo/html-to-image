let sequence = 0

export const existingTargetCases = [
  'single-scrolled',
  'both-zero',
  'both-scrolled',
  'both-inline',
  'both-flex-positioned',
  'both-inline-flex-positioned',
  'both-style-identity',
  'both-sibling-font',
]

export async function checkExistingScrollTarget(api, kind, readNative, record) {
  const root = document.createElement('div')
  root.id = `existing-scroll-${++sequence}`
  root.style.cssText =
    'position:fixed;left:0;top:0;width:100px;height:100px;overflow:hidden;background:white;margin:0;padding:0'
  const panel = document.createElement('div')
  panel.id = root.id + '-panel'
  panel.style.cssText =
    'position:relative;width:100px;height:100px;overflow:scroll;background:green;margin:0;padding:0;border:0'
  const flex = kind.endsWith('-flex-positioned')
  const legacy = CSS.supports('selector(::-webkit-scrollbar)')
  if (!legacy && !flex) {
    panel.style.scrollbarWidth = 'thin'
    panel.style.scrollbarColor = 'black red'
  }
  const sheet = document.createElement('style')
  sheet.textContent = `#${panel.id}::-webkit-scrollbar{width:10px;height:10px;background:red}#${panel.id}::-webkit-scrollbar-track{background:red}#${panel.id}::-webkit-scrollbar-thumb{background:black;border:0;border-radius:0}#${panel.id}::-webkit-scrollbar-corner{background:blue}#${panel.id}::before{content:"";display:block;position:absolute;left:40px;top:50px;width:5px;height:5px;background:orange;z-index:3}`
  if (kind !== 'single-scrolled')
    sheet.textContent += `#${panel.id}::after{content:"";display:block;position:absolute;left:45px;top:55px;width:5px;height:5px;background:purple;z-index:3}`
  // The existing child has no class. A private anchor must not activate this
  // retained author rule by adding an identity that the source did not have.
  sheet.textContent += `#${panel.id}>div[class]{background:cyan!important}`
  panel.innerHTML =
    '<div style="position:relative;width:200px;height:300px;background:green"><div style="position:absolute;left:44px;top:54px;width:4px;height:4px;background:blue"></div></div>'
  if (kind === 'both-inline') {
    const child = panel.firstElementChild
    child.style.display = 'inline-block'
    child.style.verticalAlign = 'top'
    panel.style.fontSize = '0px'
  }
  if (flex) {
    const display =
      kind === 'both-inline-flex-positioned' ? 'inline-flex' : 'flex'
    panel.style.cssText += `;display:${display};vertical-align:top;flex-wrap:nowrap;align-items:flex-start;overflow:auto;scrollbar-width:none`
    sheet.textContent += `#${panel.id}::-webkit-scrollbar{display:none}`
    panel.innerHTML =
      '<div style="position:relative;flex:none;width:300px;height:300px;margin:0;padding:0;background:green"><div style="position:absolute;left:60px;top:70px;width:4px;height:4px;background:blue"></div></div>' +
      '<div style="position:absolute;right:10px;bottom:10px;width:8px;height:8px;margin:0;padding:0;background:cyan;z-index:4"></div>'
  }
  if (kind === 'both-style-identity') {
    sheet.textContent += `#${panel.id}>div[style*="scroll-snap-align: start"],#${panel.id}:has(#${panel.id}-competitor[style*="scroll-snap-align: none"])>div,#${panel.id}[style*="scroll-snap-type: both"]>div{background:cyan!important}`
    const competitor = document.createElement('div')
    competitor.id = panel.id + '-competitor'
    competitor.className = 'authored-competitor'
    competitor.style.cssText =
      'position:absolute;left:150px;top:250px;width:1px;height:1px;scroll-snap-align:start'
    sheet.textContent += `#${competitor.id}::before{content:"";position:absolute;width:1px;height:1px;scroll-snap-align:start}`
    panel.firstElementChild.append(competitor)
  }
  if (kind === 'both-sibling-font') {
    const empty = document.createElement('div')
    empty.style.cssText = 'width:1px;height:0;margin:0;padding:0;border:0'
    panel.prepend(empty)
  }
  root.append(sheet, panel)
  document.body.append(root)
  const captureRoot = kind === 'both-sibling-font' ? panel : root
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    ...(kind === 'both-sibling-font'
      ? {
          fontEmbedCSS:
            '@font-face{font-family:"Unused Anchor";src:local("Arial")}',
        }
      : {}),
  })
  let capture
  try {
    if (kind !== 'both-zero') {
      panel.scrollLeft = 40
      panel.scrollTop = 50
    }
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const source = root.outerHTML
    const offsets = [panel.scrollLeft, panel.scrollTop]
    if (offsets.join() !== (kind === 'both-zero' ? '0,0' : '40,50'))
      throw new Error(`Existing-target source offset is invalid: ${offsets}`)
    const directMarker = flex ? panel.lastElementChild : null
    const markerBox = () => {
      if (!directMarker) return null
      const { x, y, width, height } = directMarker.getBoundingClientRect()
      return [x, y, width, height].join(',')
    }
    const sourceMarker = markerBox()
    if (
      directMarker &&
      (directMarker.offsetParent !== panel || sourceMarker !== '42,32,8,8')
    )
      throw new Error(
        `Existing-target direct marker is invalid: ${sourceMarker}`,
      )
    const pseudo = (name) => {
      const style = getComputedStyle(panel, `::${name}`)
      return Object.fromEntries(
        [
          'content',
          'position',
          'left',
          'top',
          'width',
          'height',
          'background-color',
        ].map((property) => [property, style.getPropertyValue(property)]),
      )
    }
    const sourcePseudos = { before: pseudo('before'), after: pseudo('after') }
    const nativeBorderBox = await readNative(captureRoot.id)
    // Capturing the scroller itself follows getImageSize's existing client
    // viewport contract. The original wrapper cases still compare all 100x100
    // pixels, including the reserved native scrollbar strips.
    const width = kind === 'both-sibling-font' ? panel.clientWidth : 100
    const height = kind === 'both-sibling-font' ? panel.clientHeight : 100
    let native = nativeBorderBox
    if (width !== 100 || height !== 100) {
      const pixels = new Uint8ClampedArray(width * height * 4)
      for (let row = 0; row < height; row += 1)
        pixels.set(
          nativeBorderBox.data.subarray(row * 400, row * 400 + width * 4),
          row * width * 4,
        )
      native = new ImageData(pixels, width, height)
    }
    const sourceAfterNative = root.outerHTML
    capture = await renderer.capture(captureRoot)
    const actual = await capture.toImageData()
    if (
      nativeBorderBox.width !== 100 ||
      nativeBorderBox.height !== 100 ||
      actual.width !== width ||
      actual.height !== height
    )
      throw new Error('Existing-target viewport dimensions changed')
    let differentChannels = 0
    let barStripDifferentChannels = 0
    for (let index = 0; index < actual.data.length; index += 1) {
      if (actual.data[index] === native.data[index]) continue
      differentChannels += 1
      const pixel = Math.floor(index / 4)
      if (
        pixel % width >= panel.clientWidth ||
        Math.floor(pixel / width) >= panel.clientHeight
      )
        barStripDifferentChannels += 1
    }
    const count = (data) => {
      const result = {
        red: 0,
        black: 0,
        blue: 0,
        orange: 0,
        purple: 0,
        cyan: 0,
      }
      const names = {
        '255,0,0,255': 'red',
        '0,0,0,255': 'black',
        '0,0,255,255': 'blue',
        '255,165,0,255': 'orange',
        '128,0,128,255': 'purple',
        '0,255,255,255': 'cyan',
      }
      for (let index = 0; index < data.length; index += 4) {
        const name = names[Array.from(data.slice(index, index + 4)).join()]
        if (name) result[name] += 1
      }
      return result
    }
    const frozenSvg = decodeURIComponent(
      (await capture.toSvg()).split(',').slice(1).join(','),
    )
    const xml = new DOMParser().parseFromString(frozenSvg, 'image/svg+xml')
    const clonedCompetitor = xml.getElementById(panel.id + '-competitor')
    const result = {
      kind,
      legacy,
      differentChannels,
      barStripDifferentChannels,
      nativeColors: count(native.data),
      captureColors: count(actual.data),
      client: [panel.clientWidth, panel.clientHeight],
      offsets,
      nativeBorderBox: [nativeBorderBox.width, nativeBorderBox.height],
      comparedViewport: [width, height],
      comparisonScope:
        kind === 'both-sibling-font'
          ? 'API client viewport; reserved outer scrollbar strip excluded'
          : 'complete source border box',
      offsetsAfter: [panel.scrollLeft, panel.scrollTop],
      sourcePseudos,
      competitorClassCount: clonedCompetitor
        ? clonedCompetitor.getAttribute('class').trim().split(/\s+/).length
        : null,
      competitorInlineSnap: clonedCompetitor?.style.scrollSnapAlign ?? null,
      fontStylePrepended:
        kind === 'both-sibling-font'
          ? xml.getElementById(panel.id).firstElementChild.localName === 'style'
          : null,
      sourceUnchanged:
        source === sourceAfterNative &&
        source === root.outerHTML &&
        offsets[0] === panel.scrollLeft &&
        offsets[1] === panel.scrollTop &&
        sourceMarker === markerBox() &&
        JSON.stringify(sourcePseudos) ===
          JSON.stringify({ before: pseudo('before'), after: pseudo('after') }),
    }
    if (differentChannels && record) {
      const png = (data) => {
        const canvas = document.createElement('canvas')
        canvas.width = data.width
        canvas.height = data.height
        canvas.getContext('2d').putImageData(data, 0, 0)
        return canvas.toDataURL().split(',')[1]
      }
      await record({
        ...result,
        nativeDifferentChannels: differentChannels,
        kind: 'existing-target-' + kind,
        engine: /Firefox/.test(navigator.userAgent)
          ? 'firefox'
          : /Chrome/.test(navigator.userAgent)
            ? 'chromium'
            : 'webkit',
        native: png(native),
        capture: png(actual),
        frozenSvg,
      })
    }
    return result
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
}
