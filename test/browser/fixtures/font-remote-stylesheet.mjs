function assert(condition, message) {
  if (!condition) throw new Error(message)
}

export async function withRemoteFont(run, entry = 'entry.css') {
  const id = crypto.randomUUID()
  const prefix = `/test/browser/resource-policy/${id}/`
  const name = `RedirectMetrics_${id.replace(/-/g, '')}`
  const legacy = ['legacy.css', 'declared.css', 'declared-import.css']
  const family = legacy.includes(entry) ? name + 'é' : name
  const origin = new URL(location.href)
  origin.port = String(Number(origin.port) + 1)
  const base = new URL(prefix + 'font-stylesheet/', origin)
  const setup = await fetch(prefix + 'setup', { method: 'POST' })
  assert(setup.ok, 'Remote font fixture setup failed')
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = new URL(entry, base).href
  const loaded = new Promise((resolve, reject) => {
    link.onload = () => resolve()
    link.onerror = () => reject(new Error('Native remote stylesheet failed'))
  })
  const source = document.createElement('div')
  source.style.cssText = `width:40px;height:20px;background:white;color:red;font:20px/20px ${family}`
  source.textContent = 'A'
  document.head.append(link)
  document.body.append(source)
  try {
    await loaded
    const fonts = await document.fonts.load(`20px ${family}`)
    assert(fonts.length > 0, 'Native remote font did not load')
    // A real no-CORS sheet remains unreadable although the server permits the
    // separate capture fetch. This qualifies the manual remote-CSS path.
    assert(link.sheet !== null, 'Native remote stylesheet has no sheet')
    let unreadable = false
    try {
      void link.sheet.cssRules
    } catch {
      unreadable = true
    }
    assert(unreadable, 'Remote stylesheet CSSOM unexpectedly readable')
    return await run(source, base)
  } finally {
    link.onload = null
    link.onerror = null
    link.remove()
    source.remove()
    await fetch(prefix + 'cleanup', { method: 'POST' })
  }
}

export async function checkRemoteFontStylesheet(api, entry) {
  return withRemoteFont(async (source, base) => {
    const before = source.outerHTML
    const requested = []
    const stylesheets = []
    const warnings = []
    const svg = await api.toSvg(source, {
      pixelRatio: 1,
      resources: {
        resolve: ({ url, kind }) => {
          if (kind === 'font') requested.push(url)
          if (kind === 'stylesheet') stylesheets.push(url)
          return undefined
        },
      },
      onEvent: (event) => {
        if (event.type === 'warning') warnings.push(event.diagnostic.resource)
      },
    })
    let imported = 'import.css'
    if (entry === 'redirect.css') imported = 'landing/nested.css'
    if (entry === 'declared-import.css') imported = 'declared.css'
    const direct = ['le.css', 'be.css', 'legacy.css', 'declared.css'].includes(entry)
    const expectedStylesheets = (direct ? [entry] : [entry, imported]).map(
      (path) => new URL(path, base).href,
    )
    assert(
      stylesheets.length === expectedStylesheets.length &&
        stylesheets.every((url, index) => url === expectedStylesheets[index]),
      `Remote stylesheets: expected ${JSON.stringify(expectedStylesheets)}, got ${JSON.stringify(stylesheets)}`,
    )
    const fonts = ['final/font.ttf']
    if (entry === 'conditional.css') fonts.push('final/local.ttf')
    const expected = fonts.map((path) => new URL(path, base).href)
    assert(
      requested.length === expected.length &&
        requested.every((url, index) => url === expected[index]),
      `Remote font order: expected ${JSON.stringify(expected)}, got ${JSON.stringify(requested)}`,
    )
    assert(warnings.length === 0, `Font warnings: ${JSON.stringify(warnings)}`)
    const fontEmbedded = decodeURIComponent(svg).includes(
      'data:font/ttf;base64,',
    )
    assert(fontEmbedded, 'Redirected font bytes absent from SVG')
    const sourceUnchanged = source.outerHTML === before
    assert(sourceUnchanged, 'Remote font capture changed the source DOM')
    return {
      fonts: requested.length,
      warnings: warnings.length,
      fontEmbedded,
      sourceUnchanged,
    }
  }, entry)
}
