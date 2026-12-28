import { httpAutoNonePngs } from './auto-none-http-images.mjs'
import { readFile } from 'node:fs/promises'
import { resolve as resolvePath } from 'node:path'
import {
  autoScaleDownPng,
  smallAutoScaleDownPng,
} from './auto-scale-down-png.mjs'

const asPNG = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
const autoPNG = asPNG(autoScaleDownPng)
const smallPNG = asPNG(smallAutoScaleDownPng)

export function resourcePolicyServer(root) {
  const sessions = new Map()
  const prefix = '/test/browser/resource-policy/'
  return async (request, response) => {
    const url = new URL(request.url || '/', 'http://localhost')
    if (!url.pathname.startsWith(prefix)) return false
    const [id, action] = url.pathname.slice(prefix.length).split('/')
    if (!/^[a-f0-9-]{36}$/.test(id || '')) {
      response.writeHead(400).end()
      return true
    }
    const cookiePath = `${prefix}${id}/`
    const sameOriginPost =
      request.method === 'POST' &&
      request.headers.origin === `http://${request.headers.host}`
    if (['setup', 'state', 'cleanup'].includes(action) && !sameOriginPost) {
      response.writeHead(403).end()
      return true
    }
    if (action === 'setup') {
      if (sessions.size >= 100) sessions.delete(sessions.keys().next().value)
      sessions.set(id, {
        origin: request.headers.origin,
        color: 'red',
        cacheable: url.searchParams.get('cache') === '1',
        requests: [],
      })
      response
        .writeHead(200, {
          'Set-Cookie': `hti_policy=${id}; Path=${cookiePath}; HttpOnly; SameSite=Lax`,
          'Cache-Control': 'no-store',
        })
        .end()
      return true
    }
    const session = sessions.get(id)
    if (!session) {
      response.writeHead(404).end()
      return true
    }
    if (action === 'cleanup') {
      sessions.delete(id)
      response
        .writeHead(200, {
          'Set-Cookie': `hti_policy=; Path=${cookiePath}; Max-Age=0; HttpOnly; SameSite=Lax`,
          'Cache-Control': 'no-store',
        })
        .end()
      return true
    }
    if (action === 'state') {
      const color = url.searchParams.get('color')
      if (!['red', 'blue', 'green'].includes(color))
        response.writeHead(400).end()
      else {
        session.color = color
        response.writeHead(200).end()
      }
      return true
    }
    if (action === 'stats') {
      response.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      })
      response.end(JSON.stringify(session.requests))
      return true
    }
    if (action === 'font-stylesheet') {
      const route = url.pathname
        .slice(prefix.length)
        .split('/')
        .slice(2)
        .join('/')
      session.requests.push({ action, path: route })
      response.setHeader('Access-Control-Allow-Origin', '*')
      response.setHeader('Cache-Control', 'no-store')
      if (route === 'declared-import.css') {
        response.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' })
        response.end('@import "./declared.css";')
      } else if (route === 'legacy.css' || route === 'declared.css') {
        const declared = route === 'declared.css'
        const family = 'RedirectMetrics_' + id.replace(/-/g, '') + 'é'
        response.writeHead(200, {
          'Content-Type': declared ? 'text/css' : 'text/css; charset=windows-1252',
        })
        response.end(
          Buffer.from(
            (declared ? '@charset "windows-1252";' : '') +
              `@font-face{font-family:${family};src:url("./final/font.ttf")}`,
            'latin1',
          ),
        )
      } else if (route === 'le.css' || route === 'be.css') {
        const family = 'RedirectMetrics_' + id.replace(/-/g, '')
        const css = Buffer.from(
          `\ufeff@font-face{font-family:${family};src:url("./final/font.ttf")}`,
          'utf16le',
        )
        response.writeHead(200, { 'Content-Type': 'text/css' })
        response.end(route === 'le.css' ? css : css.swap16())
      } else if (route === 'conditional.css') {
        response.writeHead(200, { 'Content-Type': 'text/css' })
        response.end(
          '@import "./inactive-media.css" (max-width: 1px);' +
            '@import "./inactive-supports.css" supports(not-a-property: yes);' +
            '@import "./import.css" supports(display: grid) (min-width: 100px);' +
            `@font-face{font-family:RedirectMetrics_${id.replace(/-/g, '')};src:url("./final/local.ttf");size-adjust:100%}`,
        )
      } else if (
        route === 'inactive-media.css' ||
        route === 'inactive-supports.css'
      ) {
        response.writeHead(200, { 'Content-Type': 'text/css' })
        response.end(
          `@font-face{font-family:RedirectMetrics_${id.replace(/-/g, '')};src:url("./final/local.ttf");size-adjust:25%}`,
        )
      } else if (route === 'entry.css' || route === 'landing/entry.css') {
        const nested = route === 'entry.css' ? 'import.css' : 'nested.css'
        response.writeHead(200, { 'Content-Type': 'text/css' })
        response.end(`@import url("./${nested}");`)
      } else if (route === 'redirect.css') {
        response
          .writeHead(302, {
            Location: `${prefix}${id}/font-stylesheet/landing/entry.css`,
          })
          .end()
      } else if (route === 'import.css' || route === 'landing/nested.css') {
        response
          .writeHead(302, {
            Location: `${prefix}${id}/font-stylesheet/final/style.css`,
          })
          .end()
      } else if (route === 'final/style.css') {
        response.writeHead(200, { 'Content-Type': 'text/css' })
        response.end(
          `@font-face{font-family:RedirectMetrics_${id.replace(/-/g, '')};src:url("./font.ttf") format("truetype")}`,
        )
      } else if (route === 'final/font.ttf' || route === 'final/local.ttf') {
        response.writeHead(200, { 'Content-Type': 'font/ttf' })
        response.end(
          await readFile(
            resolvePath(root, 'test/browser/fixtures/font-metrics.ttf'),
          ),
        )
      } else response.writeHead(404).end()
      return true
    }
    if (action === 'auto-none-image') {
      const requested = url.searchParams.get('variant')
      const nativeVariant = [
        'narrow',
        'transparent',
        'svg',
        'tall',
        'texture',
        'textureRect',
      ].includes(requested)
        ? requested
        : 'solid'
      const variant =
        session.color === 'green' && nativeVariant === 'texture'
          ? 'textureChanged'
          : session.color === 'green' && nativeVariant === 'solid'
            ? 'changed'
            : nativeVariant
      const credential = (request.headers.cookie || '')
        .split(';')
        .some((value) => value.trim() === `hti_policy=${id}`)
      session.requests.push({
        action,
        variant,
        credential,
        destination: request.headers['sec-fetch-dest'] || '',
      })
      response
        .writeHead(200, {
          'Content-Type': variant === 'svg' ? 'image/svg+xml' : 'image/png',
          'Cache-Control': 'no-store',
        })
        .end(
          variant === 'svg'
            ? '<svg xmlns="http://www.w3.org/2000/svg" width="41" height="41"><rect width="40.74691358024691" height="40.74691358024691" shape-rendering="crispEdges" fill="#1454d5"/></svg>'
            : asPNG(httpAutoNonePngs[variant]),
        )
      return true
    }
    if (action === 'auto-scale-down.png') {
      const marker = request.headers['x-html-to-image-test'] || ''
      const capture = marker === 'capture'
      const cors = url.searchParams.get('cors')
      const corsAllowed =
        request.headers.origin === session.origin &&
        (cors === 'allow' || (cors === 'revoke' && !capture))
      if (corsAllowed) {
        response.setHeader('Access-Control-Allow-Origin', session.origin)
        response.setHeader(
          'Access-Control-Allow-Headers',
          'X-HTML-To-Image-Test',
        )
        response.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
      }
      response.setHeader('Cache-Control', 'no-store')
      if (request.method === 'OPTIONS') {
        response.writeHead(204).end()
        return true
      }
      const variant = capture
        ? url.searchParams.get('capture') || 'chosen'
        : 'chosen'
      const status = variant === 'missing' ? 404 : 200
      session.requests.push({
        action,
        method: request.method,
        marker,
        status,
        variant,
        corsAllowed,
      })
      response
        .writeHead(status, { 'Content-Type': 'image/png' })
        .end(
          status === 404 ? undefined : variant === 'small' ? smallPNG : autoPNG,
        )
      return true
    }
    if (!['image', 'public-image', 'font'].includes(action)) {
      response.writeHead(404).end()
      return true
    }
    const credential = (request.headers.cookie || '')
      .split(';')
      .some((value) => value.trim() === `hti_policy=${id}`)
    session.requests.push({
      action,
      method: request.method,
      marker: request.headers['x-html-to-image-test'] || '',
      credential,
      cacheControl: request.headers['cache-control'] || '',
      ifNoneMatch: request.headers['if-none-match'] || '',
    })
    if (action !== 'image') {
      response.setHeader('Access-Control-Allow-Origin', '*')
      response.setHeader('Access-Control-Allow-Headers', 'X-HTML-To-Image-Test')
      response.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
    }
    if (request.method === 'OPTIONS') {
      response.writeHead(204).end()
      return true
    }
    if (action === 'image' && !credential) {
      response.writeHead(401, { 'Cache-Control': 'no-store' }).end()
      return true
    }
    if (action === 'font') {
      response.writeHead(200, {
        'Content-Type': 'font/ttf',
        'Cache-Control': 'no-store',
      })
      response.end(
        await readFile(
          resolvePath(root, 'test/browser/fixtures/font-metrics.ttf'),
        ),
      )
      return true
    }
    // Keep requests pending long enough to expose duplicate concurrent loads.
    await new Promise((resolve) => {
      setTimeout(resolve, 30)
    })
    const color = action === 'image' ? session.color : 'green'
    const etag = `"${color}"`
    const headers = {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': session.cacheable ? 'private, max-age=3600' : 'no-store',
      ETag: etag,
    }
    if (session.cacheable && request.headers['if-none-match'] === etag)
      response.writeHead(304, headers).end()
    else {
      response.writeHead(200, headers)
      response.end(
        `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="${color}"/></svg>`,
      )
    }
    return true
  }
}
