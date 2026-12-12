export function svgResponseURLServer(request, response) {
  const url = new URL(request.url || '/', 'http://localhost')
  const prefix = '/test/browser/svg-response-url/'
  if (!url.pathname.startsWith(prefix)) return false
  const [id, ...parts] = url.pathname.slice(prefix.length).split('/')
  if (!/^[a-f0-9-]{36}$/.test(id || '')) {
    response.writeHead(400).end()
    return true
  }
  const path = parts.join('/')
  const dependency =
    /^dependency\/(resolved|pending|http-error|parse-error)\/(page\.html|assets\/sprite\.svg|assets\/assets\/sprite\.svg)$/.exec(
      path,
    )
  if (dependency) {
    const [, mode, resource] = dependency
    response.setHeader('Cache-Control', 'no-store')
    if (resource === 'page.html') {
      response.writeHead(200, { 'Content-Type': 'text/html' })
      response.end('<!doctype html><style>body{margin:0}</style><body></body>')
    } else if (resource === 'assets/sprite.svg') {
      response.writeHead(200, { 'Content-Type': 'image/svg+xml' })
      response.end(
        '<svg xmlns="http://www.w3.org/2000/svg"><defs><pattern id="paint" width="1" height="1" patternContentUnits="objectBoundingBox"><rect width="1" height="1" fill="red"/></pattern></defs><symbol id="icon" viewBox="0 0 20 20"><rect id="target" width="20" height="20" fill="url(assets/sprite.svg#paint) purple"/></symbol><set href="#target" attributeName="fill" to="red" begin="0s"/></svg>',
      )
    } else if (mode === 'http-error') {
      response.writeHead(404, { 'Content-Type': 'image/svg+xml' })
      response.end('Missing SVG dependency')
    } else {
      response.writeHead(200, { 'Content-Type': 'image/svg+xml' })
      response.end(
        mode === 'parse-error'
          ? '<svg xmlns="http://www.w3.org/2000/svg"><pattern'
          : '<svg xmlns="http://www.w3.org/2000/svg"><defs><pattern id="paint" width="1" height="1" patternContentUnits="objectBoundingBox"><rect width="1" height="1" fill="blue"/></pattern></defs></svg>',
      )
    }
    return true
  }
  if (path === 'chain.svg' || path === 'entry.svg') {
    const target = path === 'chain.svg' ? 'entry.svg' : 'assets/sprite.svg'
    response.writeHead(302, { Location: target + url.search }).end()
    return true
  }
  if (!['assets/sprite.svg', 'sprite.svg'].includes(path)) {
    response.writeHead(404).end()
    return true
  }
  const color = path === 'assets/sprite.svg' ? 'green' : 'red'
  response.writeHead(200, {
    'Content-Type': 'image/svg+xml',
    'Cache-Control': 'no-store',
  })
  response.end(
    `<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="paint"><stop stop-color="${color}"/></linearGradient></defs><style>.paint{fill:url(sprite.svg#paint) purple}</style><symbol id="icon" viewBox="0 0 20 20"><rect class="paint" width="20" height="20" fill="purple"/></symbol></svg>`,
  )
  return true
}
