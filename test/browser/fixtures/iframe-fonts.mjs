function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function pixel(image, x, y = 8) {
  const offset = 4 * (y * image.width + x)
  return Array.from(image.data.slice(offset, offset + 4)).join(',')
}

async function frame(parent, file, color, nested, family, important) {
  const element = parent.ownerDocument.createElement('iframe')
  element.style.cssText = `display:block;flex:none;width:${nested ? 40 : 20}px;height:20px;border:0`
  const loaded = new Promise((resolve) => {
    element.onload = resolve
  })
  const base = new URL('/test/browser/fixtures/', location.href).href
  element.srcdoc = `<base href="${base}"><body><style>@font-face{font-family:${family};src:url('${file}')}html,body{margin:0}body{display:flex;width:${nested ? 40 : 20}px;height:20px;background:white}#glyph{display:block;flex:none;width:20px;height:20px;font:20px/20px ${family};background:white;color:${color}${important ? '!important' : ''}}</style><span id="glyph">A</span>`
  parent.append(element)
  await loaded
  await element.contentDocument.fonts.load(`20px ${family}`)
  return element
}

export async function checkIframeFonts(api, mode = 'all') {
  if (mode === 'all') {
    const modes = [
      'content',
      'frame',
      'ancestor',
      'reused-css',
      'quoted-family',
      'explicit-css',
      'explicit-comment',
      'important-style',
    ]
    const results = []
    for (let index = 0; index < modes.length; index += 1) {
      // Each mode exercises a distinct public capture root or cached font CSS.
      // eslint-disable-next-line no-await-in-loop
      results.push(await checkIframeFonts(api, modes[index]))
    }
    return results
  }
  const explicit = mode.startsWith('explicit-')
  const family = JSON.stringify(
    mode === 'quoted-family' ? `Realm, O'Brien` : 'RealmShared',
  )
  const sheet = document.createElement('style')
  sheet.textContent = `@font-face{font-family:${family};src:url("/test/browser/fixtures/font-metrics.ttf")}`
  document.head.append(sheet)
  const root = document.createElement('div')
  root.style.cssText = 'display:flex;width:60px;height:20px;background:white'
  root.innerHTML = '<span>A</span>'
  root.firstChild.style.cssText = `display:block;flex:none;width:20px;height:20px;font:20px/20px ${family};color:blue`
  document.body.append(root)
  const requested = []
  const renderer = api.createRenderer({
    pixelRatio: 1,
    resources: {
      resolve: ({ url, kind }) => {
        if (kind === 'font') requested.push(url)
        return undefined
      },
    },
  })
  try {
    await document.fonts.load(`20px ${family}`)
    const outer = await frame(
      root,
      'font-frame-metrics.ttf',
      'red',
      true,
      family,
      mode === 'important-style',
    )
    const inner = await frame(
      outer.contentDocument.body,
      'font-metrics.ttf',
      'green',
      false,
      family,
      mode === 'important-style',
    )
    const glyph = outer.contentDocument.getElementById('glyph')
    assert(
      !(glyph instanceof HTMLElement),
      'fixture did not create a foreign realm',
    )
    // Exercise document-adopted font rules in a nested foreign realm too.
    const adopted = new inner.contentWindow.CSSStyleSheet()
    adopted.replaceSync(
      `@font-face{font-family:${family};src:url('font-metrics.ttf')}`,
    )
    inner.contentDocument.styleSheets[0].deleteRule(0)
    inner.contentDocument.adoptedStyleSheets = [adopted]
    await inner.contentDocument.fonts.load(`20px ${family}`)
    const documents = [outer.contentDocument, inner.contentDocument]
    const before = documents.map((value) => value.documentElement.innerHTML)
    const adoptedBefore = adopted.cssRules[0].cssText
    const originalStyle = sheet.textContent
    const target = mode === 'content' ? glyph : mode === 'frame' ? outer : root
    const options = {}
    if (mode === 'reused-css') {
      options.fontEmbedCSS = await renderer.getFontEmbedCSS(target)
    }
    if (explicit) {
      let comment = ''
      if (mode === 'explicit-comment') {
        comment = `/* ${await renderer.getFontEmbedCSS(target)} */`
        requested.length = 0
      }
      const blob = await (
        await fetch('/test/browser/fixtures/font-metrics.ttf')
      ).blob()
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(blob)
      })
      options.fontEmbedCSS = `@font-face{font-family:${family};src:url("${data}")}${comment}`
    }
    const capture = await renderer.capture(target, Object.freeze(options))
    const svg = new DOMParser().parseFromString(
      decodeURIComponent((await capture.toSvg()).split(',')[1]),
      'image/svg+xml',
    )
    const fontCSS = Array.from(svg.querySelectorAll('style'))
      .map((value) => value.textContent)
      .join('\n')
    assert(
      fontCSS.includes('data:font/ttf;base64,'),
      `font data absent for ${mode}`,
    )
    const image = await capture.toImageData()
    const shift = mode === 'content' || mode === 'frame' ? 0 : 20
    if (shift) {
      assert(
        pixel(image, 2) === '0,0,255,255',
        `outer document font changed: ${pixel(image, 2)}`,
      )
    }
    assert(
      pixel(image, shift + 2) ===
        (explicit ? '255,0,0,255' : '255,255,255,255'),
      `iframe left glyph pixel differs from its selected font: ${pixel(image, shift + 2)}`,
    )
    assert(
      pixel(image, shift + 12) === '255,0,0,255',
      `iframe font lost its filled right half: ${pixel(image, shift + 12)}`,
    )
    if (mode !== 'content') {
      assert(
        pixel(image, shift + 22) === '0,128,0,255',
        `nested document font was overridden: ${pixel(image, shift + 22)}`,
      )
    }
    if (!explicit) {
      assert(
        requested.some((url) => url.endsWith('/font-frame-metrics.ttf')),
        'iframe relative font URL was not requested',
      )
    }
    const count = explicit ? 0 : mode === 'content' ? 1 : 2
    assert(
      requested.length === count,
      `unexpected font requests: ${JSON.stringify(requested)}`,
    )
    assert(
      adopted.cssRules[0].cssText === adoptedBefore,
      'source adopted font stylesheet changed',
    )
    assert(sheet.textContent === originalStyle, 'outer font stylesheet changed')
    assert(
      documents.every(
        (value, index) => value.documentElement.innerHTML === before[index],
      ),
      'source iframe DOM or styles changed',
    )
    return {
      mode,
      fonts: requested.length,
      pixels: true,
      sourceUnchanged: true,
    }
  } finally {
    renderer.dispose()
    root.remove()
    sheet.remove()
  }
}

export async function checkNestedIframeShadowFont(api) {
  const element = document.createElement('iframe')
  element.srcdoc =
    '<!doctype html><body style="margin:0"><div id="host" style="display:block;width:20px;height:20px;background:white;color:blue"></div>'
  const loaded = new Promise((resolve) => {
    element.onload = resolve
  })
  document.body.append(element)
  try {
    await loaded
    const view = element.contentWindow
    const source = element.contentDocument
    const host = source.getElementById('host')
    const outer = host.attachShadow({ mode: 'open' })
    const child = source.createElement('div')
    child.style.display = 'block'
    outer.append(child)
    const inner = child.attachShadow({ mode: 'open' })
    inner.innerHTML =
      '<span style="display:block;font:20px/20px ShadowFrameFont">A</span>'
    const font = new URL(
      '/test/browser/fixtures/font-frame-metrics.ttf',
      location.href,
    ).href
    const sheet = new view.CSSStyleSheet()
    sheet.replaceSync(
      `@font-face{font-family:ShadowFrameFont;src:url("${font}")}`,
    )
    inner.adoptedStyleSheets = [sheet]
    // The native font is loaded independently of shadow @font-face support.
    const liveFont = await new view.FontFace(
      'ShadowFrameFont',
      `url("${font}")`,
    ).load()
    source.fonts.add(liveFont)
    const cssBefore = sheet.cssRules[0].cssText
    const before = inner.innerHTML
    const sourceBefore = source.documentElement.outerHTML
    const adopted = inner.adoptedStyleSheets
    const descriptor = Object.getOwnPropertyDescriptor(adopted, Symbol.iterator)
    let iteratorCalls = 0
    Object.defineProperty(adopted, Symbol.iterator, {
      configurable: true,
      value() {
        iteratorCalls += 1
        throw new Error('Shadow stylesheet iterator was called')
      },
    })
    try {
      const css = await api.getFontEmbedCSS(host)
      assert(
        css.includes('data:font/ttf;base64,'),
        'nested shadow font data missing',
      )
      const image = await api.toImageData(host, { pixelRatio: 1 })
      assert(
        image.width === 20 && image.height === 20,
        'nested shadow capture dimensions changed',
      )
      assert(
        pixel(image, 2) === '255,255,255,255',
        'nested shadow glyph left pixel changed: ' + pixel(image, 2),
      )
      assert(
        pixel(image, 12) === '0,0,255,255',
        'nested shadow glyph right pixel changed: ' + pixel(image, 12),
      )
      assert(
        iteratorCalls === 0,
        'foreign adopted stylesheet iterator was used',
      )
      assert(
        sheet.cssRules[0].cssText === cssBefore &&
          inner.innerHTML === before &&
          source.documentElement.outerHTML === sourceBefore,
        'nested shadow font source changed',
      )
      return {
        fontEmbedded: true,
        iteratorCalls,
        dimensions: [image.width, image.height],
        leftPixel: pixel(image, 2),
        rightPixel: pixel(image, 12),
        sourceUnchanged: true,
      }
    } catch (error) {
      error.iteratorCalls = iteratorCalls
      throw error
    } finally {
      if (descriptor)
        Object.defineProperty(adopted, Symbol.iterator, descriptor)
      else Reflect.deleteProperty(adopted, Symbol.iterator)
    }
  } finally {
    element.onload = null
    element.remove()
  }
}
