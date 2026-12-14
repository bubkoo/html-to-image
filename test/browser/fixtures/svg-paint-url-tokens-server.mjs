import { byteFragmentSprite } from './svg-paint-url-tokens.mjs'

// This private fixture path serves different bytes for different query identities.
export function svgPaintURLTokenServer(request, response) {
  const url = new URL(request.url || '/', `http://${request.headers.host}`)
  if (
    !/^\/test\/browser\/svg-paint-url-tokens\/[a-f0-9-]{36}\/paint\.svg$/.test(
      url.pathname,
    )
  )
    return false
  const variant = url.searchParams.get('variant')
  if (variant === 'fragment-bytes') {
    response.writeHead(200, {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'no-store',
    }).end(byteFragmentSprite())
    return true
  }
  if (!['(red)', '(blue)'].includes(variant)) {
    response.writeHead(400).end()
    return true
  }
  const color = variant === '(red)' ? 'red' : 'blue'
  response.writeHead(200, {
    'Content-Type': 'image/svg+xml',
    'Cache-Control': 'no-store',
  })
  // The paint URL is absolute and self-referential: no page/file base choice.
  response.end(
    `<svg xmlns="http://www.w3.org/2000/svg"><defs><pattern id="paint" patternUnits="userSpaceOnUse" width="20" height="20"><rect width="20" height="20" fill="${color}"/></pattern></defs><symbol id="icon" viewBox="0 0 20 20"><rect width="20" height="20" fill='url("${url.href}#paint") purple'/></symbol></svg>`,
  )
  return true
}
