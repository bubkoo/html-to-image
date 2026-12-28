// Both fonts contain A. Only the second paints its left half.
export async function checkFontSourceList(api) {
  const family = 'FontSourceList'
  const sheet = document.createElement('style')
  const first =
    'url("/test/browser/fixtures/font-frame-metrics.ttf?face=first") format("opentype")'
  const second =
    'url("/test/browser/fixtures/font-metrics.ttf?face=Case(1);x,y") format("truetype")'
  sheet.textContent = `@font-face { font-family: ${family}; src: ${first}, ${second}; }`
  const root = document.createElement('div')
  root.style.cssText = `width:20px;height:20px;font:20px/20px ${family};color:red;background:white`
  root.textContent = 'A'
  document.head.append(sheet)
  document.body.append(root)
  try {
    await document.fonts.load(`20px ${family}`, 'A')
    const face = sheet.sheet.cssRules[0]
    const original = face.cssText
    const calls = []
    const resources = {
      resolve({ kind, url }) {
        if (kind === 'font') calls.push(new URL(url).searchParams.get('face'))
        return undefined
      },
    }
    const assertCalls = (...expected) => {
      if (JSON.stringify(calls) !== JSON.stringify(expected))
        throw new Error(
          `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(calls)}`,
        )
      calls.length = 0
    }
    const check = async (preferredFontFormat, ...expected) => {
      const css = await api.getFontEmbedCSS(root, {
        preferredFontFormat,
        resources,
      })
      assertCalls(...expected)
      const parsed = new CSSStyleSheet()
      parsed.replaceSync(css)
      const src = parsed.cssRules[0]?.style.getPropertyValue('src') || ''
      if (
        (src.match(/data:font\/ttf;base64,/g) || []).length !== expected.length
      )
        throw new Error(
          `Unusable font src for ${preferredFontFormat}: ${src.slice(0, 64)}`,
        )
      return css
    }
    const name = 'Case(1);x,y'
    const css = await check('truetype', name)
    await check('opentype', 'first')
    await check(undefined, 'first', name)
    const pixel = (image, x) => {
      const i = (8 * image.width + x) * 4
      return Array.from(image.data.slice(i, i + 4)).join(',')
    }
    const options = { pixelRatio: 1, resources }
    const full = await api.toImageData(root, { ...options, fontEmbedCSS: css })
    assertCalls()
    const half = await api.toImageData(root, {
      ...options,
      preferredFontFormat: 'opentype',
    })
    assertCalls('first')
    if (face.cssText !== original) throw new Error('Source rule changed')

    // FileReader includes the Blob's MIME parameters before the payload.
    // A comma or fragment there must not truncate the embedded font.
    const response = await fetch('/test/browser/fixtures/font-metrics.ttf')
    const bytes = await response.arrayBuffer()
    const typed = await api.getFontEmbedCSS(root, {
      preferredFontFormat: 'truetype',
      resources: {
        resolve: () => new Blob([bytes], { type: 'font/ttf; name="a,b#c"' }),
      },
    })
    const embedded = await api.toImageData(root, {
      pixelRatio: 1,
      fontEmbedCSS: typed,
    })
    if (
      !typed.includes('a%2cb%23c') ||
      embedded.width !== full.width ||
      embedded.height !== full.height ||
      !embedded.data.every((value, i) => value === full.data[i])
    )
      throw new Error('Font MIME parameters changed the glyph')

    // The first source contains parentheses. Keep the second font available
    // if the first one cannot be decoded.
    const fallback = first.replace('opentype', 'truetype')
    sheet.textContent = `@font-face { font-family: ${family}; src: ${second}, ${fallback}; }`
    await check('truetype', name, 'first')
    const red = '255,0,0,255'
    return (
      [full, half].every(
        (image) =>
          image.width === 20 && image.height === 20 && pixel(image, 12) === red,
      ) &&
      pixel(full, 2) === red &&
      pixel(half, 2) === '255,255,255,255'
    )
  } finally {
    root.remove()
    sheet.remove()
  }
}

// The first source is static. Only the second honors the YTFI axis and ss01.
export async function checkVariationSource(api, multiple = false) {
  const family = 'VariableSourceList'
  const first =
    'url("/test/browser/fixtures/font-metrics.ttf") format("opentype")'
  const technology = multiple ? 'variations, features-opentype' : 'variations'
  const second = `url("/test/browser/fixtures/font-variable-settings.ttf") format("truetype") tech(${technology})`
  const sheet = document.createElement('style')
  const root = document.createElement('div')
  sheet.textContent = `@font-face {font-family: ${family}; src: ${first}, ${second}}`
  root.style.cssText = `width:100px;height:100px;font:100px/100px ${family};font-feature-settings:"ss01" 1;font-variation-settings:"YTFI" 500;color:red;background:white`
  root.textContent = 'A'
  document.head.append(sheet)
  document.body.append(root)
  try {
    await document.fonts.load(`100px ${family}`, 'A')
    const calls = []
    const options = {
      pixelRatio: 1,
      preferredFontFormat: 'truetype',
      resources: {
        resolve({ kind, url }) {
          if (kind === 'font') calls.push(new URL(url).pathname)
          return undefined
        },
      },
    }
    const image = new Image()
    image.src = await api.toPng(root, options)
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const pixel = (x, y) =>
      Array.from(ctx.getImageData(x, y, 1, 1).data).join(',')
    const css = new CSSStyleSheet()
    css.replaceSync(await api.getFontEmbedCSS(root, options))
    const src = css.cssRules[0].style.getPropertyValue('src')
    return (
      calls.length === 2 &&
      calls.every(
        (url) => url === '/test/browser/fixtures/font-variable-settings.ttf',
      ) &&
      src.includes('data:') &&
      (multiple
        ? src.endsWith('tech(variations, features-opentype)') ||
          src.endsWith('tech(features-opentype, variations)')
        : src.endsWith('tech(variations)')) &&
      canvas.width === 100 &&
      canvas.height === 100 &&
      pixel(60, 60) === '255,0,0,255' &&
      pixel(60, 30) === '255,255,255,255'
    )
  } finally {
    root.remove()
    sheet.remove()
  }
}
