import { readDocumentProperty } from './document.js'
import type {
  CaptureDiagnostic,
  ExtensionContext,
  Options,
  ResourceFailureReason,
  ResourceFallback,
  ResourceKind,
  ResourceRequest,
  ResourceResolver,
} from './types.js'

// Mutating URL.searchParams would also re-encode unrelated fields (e.g. %20 as +).
function replaceCacheBuster(url: URL, replacements: string[]) {
  const previous: string[] = []
  const fields = url.search ? url.search.slice(1).split('&') : []
  const next: string[] = []
  const insert = () => replacements.forEach((item) => next.push(item))
  fields.forEach((field) => {
    // Prefix with & so a literal leading ? is part of the name.
    if (new URLSearchParams('&' + field).has('_htmlToImage')) {
      if (!previous.length) insert()
      previous.push(field)
    } else next.push(field)
  })
  if (!previous.length) insert()
  url.search = next.length ? '?' + next.join('&') : ''
  return previous
}

async function resolveWithAbort(
  resolver: ResourceResolver,
  request: ResourceRequest,
  context: ExtensionContext,
): Promise<Blob | undefined> {
  const { signal } = context
  let abort!: () => void
  const cancelled = new Promise<never>((resolve, reject) => {
    abort = () => reject(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) abort()
  })
  const pending = Promise.resolve().then(() => {
    if (signal.aborted) throw signal.reason
    return resolver(request, context)
  })
  try {
    return await Promise.race([pending, cancelled])
  } finally {
    signal.removeEventListener('abort', abort)
  }
}

export class ResourceResolverError extends Error {
  constructor(readonly cause: unknown) {
    super('Custom resource resolver failed')
    this.name = 'ResourceResolverError'
    Object.setPrototypeOf(this, ResourceResolverError.prototype)
  }
}

class ResourceFetchError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    Object.setPrototypeOf(this, ResourceFetchError.prototype)
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function firstMediaType(type: string): string {
  let quoted = false
  let escaped = false
  for (let i = 0; i < type.length; i += 1) {
    const char = type[i]
    if (escaped) escaped = false
    else if (quoted && char === '\\') escaped = true
    else if (char === '"') quoted = !quoted
    else if (char === ',' && !quoted) return type.slice(0, i).trim()
  }
  return type
}

export function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    // FileReader copies Blob.type into the data URL. A repeated Content-Type
    // header may arrive as "image/png, image/png", which is not a data URL MIME.
    const type = firstMediaType(blob.type)
    // MIME quotes do not protect a data URL from an early payload separator
    // or fragment. Escape them before appending the image or font bytes.
    const mediaType = /^(?:image|font)\/[^;#]+;/i.test(type)
      ? type.replace(/,/g, '%2c').replace(/#/g, '%23')
      : type
    const readable =
      mediaType === blob.type ? blob : blob.slice(0, blob.size, mediaType)
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => resolve(reader.result as string)
    reader.readAsDataURL(readable)
  })
}

function queryIdentity(url: string, options: Options) {
  return options.includeQueryParams === false
    ? url.replace(/^([^?#]*)\?[^#]*/, '$1')
    : url
}

// A request-init function may choose a method per request.
export function usesDefaultGet(options: Options) {
  const init = options.fetchRequestInit
  return (
    typeof init !== 'function' &&
    (init?.method ?? 'GET').toUpperCase() === 'GET' &&
    !options.resources?.resolve &&
    !options.plugins?.some((plugin) => plugin.resolveResource)
  )
}

// The built-in HTTP GET strips fragments before fetching font bytes.
// Custom resolvers can use the full URL to select different resources.
export function fontGetIdentity(
  url: string,
  kind: ResourceKind,
  options: Options,
) {
  if (kind === 'font' && /^https?:\/\//i.test(url) && usesDefaultGet(options))
    return queryIdentity(url, options).split('#', 1)[0]
  return undefined
}

interface PendingRequest {
  bytes: Promise<Blob>
  customURL?: string
}

export class ResourceLoader {
  private pending = new Map<string, PendingRequest>()
  private responses = new Map<
    string,
    {
      url: string
      custom: boolean
      imageFragment: string
      stylesheetType?: string
    }
  >()

  constructor(
    private readonly options: Options,
    private readonly context: ExtensionContext,
    readonly warn: (diagnostic: CaptureDiagnostic) => void = () => {},
  ) {}

  reportFailure(
    resource: string,
    kind: ResourceKind,
    error: unknown,
    fallback: ResourceFallback,
    {
      reason = 'unavailable',
      prefix = '',
    }: { reason?: ResourceFailureReason; prefix?: string } = {},
  ) {
    const { signal } = this.context
    if (signal.aborted) throw signal.reason
    const status =
      error instanceof ResourceFetchError ? error.status : undefined
    if (error instanceof ResourceFetchError)
      reason = status === undefined ? 'network' : 'http'
    if (error instanceof ResourceResolverError) {
      reason = 'resolver'
      error = error.cause
    }
    const diagnostic: CaptureDiagnostic = Object.freeze({
      code: 'resource-error',
      resource: /^data:[^;,]{0,80}/i.exec(resource)?.[0] ?? resource,
      kind,
      reason,
      ...(status === undefined ? {} : { status }),
      fallback,
      message: prefix + errorMessage(error),
    })
    this.warn(diagnostic)
    return diagnostic
  }

  private key(
    url: string,
    kind: ResourceKind,
    contentType?: string,
    inlinePoster = false,
  ) {
    const identity =
      fontGetIdentity(url, kind, this.options) ??
      queryIdentity(url, this.options)
    return JSON.stringify([
      identity,
      inlinePoster ? 'poster' : kind,
      contentType,
    ])
  }

  responseURL(url: string, kind: ResourceKind, contentType?: string) {
    return this.responses.get(this.key(url, kind, contentType))?.url || url
  }

  isCustomResponse(url: string, kind: ResourceKind, contentType?: string) {
    return this.responses.get(this.key(url, kind, contentType))?.custom ?? false
  }

  stylesheetType(url: string) {
    return this.responses.get(this.key(url, 'stylesheet'))?.stylesheetType
  }

  imageFragment(url: string, contentType?: string) {
    return (
      this.responses.get(this.key(url, 'image', contentType))?.imageFragment ||
      ''
    )
  }

  load(
    url: string,
    usage: ResourceKind | 'poster',
    contentType?: string,
  ): Promise<Blob> {
    const kind = usage === 'poster' ? 'image' : usage
    // A trailing # selects no view and is stripped before the fetch. A
    // cache-busting query would become part of the data payload. Nonempty
    // fragments can select different SVG views across poster implementations.
    const inline =
      kind === 'image' && this.options.cacheBust && /^data:[^#]*#?$/i.test(url)
    const inlinePoster = inline && usage === 'poster'
    const key = this.key(url, kind, contentType, inlinePoster)
    const existing = this.pending.get(key)
    if (existing) return existing.bytes

    // The same data URL may also name an external SVG document. The two
    // uses share the resolver decision, but need distinct fetch URLs.
    const peer = inline
      ? this.pending.get(this.key(url, kind, contentType, !inlinePoster))
      : undefined
    const entry: PendingRequest = {
      bytes: this.fetch(url, kind, contentType, inlinePoster, peer).then(
        ({ blob, ...response }) => {
          if (response.custom) entry.customURL = response.url
          if (this.pending.get(key) === entry) this.responses.set(key, response)
          return blob
        },
      ),
    }
    this.pending.set(key, entry)
    entry.bytes.catch(() => {
      if (this.pending.get(key) === entry) this.pending.delete(key)
    })
    return entry.bytes
  }

  private async fetch(
    url: string,
    kind: ResourceKind,
    contentType?: string,
    inlinePoster = false,
    peer?: PendingRequest,
  ) {
    const { signal } = this.context
    if (signal.aborted) throw signal.reason
    if (peer) {
      try {
        const blob = await peer.bytes
        if (peer.customURL && !signal.aborted)
          return { blob, url: peer.customURL, custom: true, imageFragment: '' }
      } catch (error) {
        // A failed transport says nothing about the other fetch URL.
        if (error instanceof ResourceResolverError) throw error
      }
      if (signal.aborted) throw signal.reason
    }
    const request = Object.freeze({ url, kind, contentType })
    const resolvers = peer
      ? []
      : [
          this.options.resources?.resolve,
          ...(this.options.plugins || []).map(
            (plugin) => plugin.resolveResource,
          ),
        ]
    for (let i = 0; i < resolvers.length; i += 1) {
      const resolve = resolvers[i]
      if (!resolve) continue
      try {
        // eslint-disable-next-line no-await-in-loop
        const result = await resolveWithAbort(resolve, request, this.context)
        if (signal.aborted) throw signal.reason
        if (result === undefined) continue
        if (result == null || typeof result.arrayBuffer !== 'function')
          throw new TypeError(
            'Resource resolvers must return a Blob or undefined',
          )
        return { blob: result, url, custom: true, imageFragment: '' }
      } catch (cause) {
        if (signal.aborted) throw signal.reason
        const error = new ResourceResolverError(cause)
        try {
          this.reportFailure(url, kind, error, 'reject')
        } catch {
          // Keep the resolver failure as the cause if a warning observer throws.
        }
        throw error
      }
    }
    const requestURL = new URL(url, readDocumentProperty(document, 'baseURI'))
    const fragment = requestURL.hash
    requestURL.hash = ''
    const originalURL = requestURL.href
    let originalNonce: string[] = []
    let nonce: string | undefined
    // A query string changes an object URL's lookup key in the Blob URL store.
    if (
      this.options.cacheBust &&
      requestURL.protocol !== 'blob:' &&
      !inlinePoster
    ) {
      nonce = String(Date.now())
      originalNonce = replaceCacheBuster(requestURL, ['_htmlToImage=' + nonce])
    }
    const init = this.options.fetchRequestInit
    let requestInit: RequestInit | undefined
    try {
      requestInit = typeof init === 'function' ? init(request) : init
    } catch (cause) {
      // A request-init function is user code; fail like a custom resolver.
      const error = new ResourceResolverError(cause)
      try {
        this.reportFailure(url, kind, error, 'reject')
      } catch {
        // Keep the request-init failure if a warning observer throws.
      }
      throw error
    }
    let response: Response
    try {
      response = await fetch(requestURL.href, { ...requestInit, signal })
    } catch (error) {
      if (signal.aborted) throw signal.reason
      throw new ResourceFetchError(errorMessage(error))
    }
    if (!response.ok) {
      throw new ResourceFetchError(
        `Resource request failed (${response.status}): ${url}`,
        response.status || undefined,
      )
    }
    const finalURL = new URL(response.url || requestURL.href)
    if (nonce && finalURL.searchParams.get('_htmlToImage') === nonce) {
      replaceCacheBuster(finalURL, originalNonce)
    }
    let blob = await response.blob()
    // Some engines omit charset parameters from Response.blob().type. CSS
    // decoding still needs the network response's declared encoding.
    let stylesheetType: string | undefined
    if (kind === 'stylesheet') {
      // Keep the full header so a repeated field isn't mistaken for a single
      // unambiguous charset after normalizing the Blob.
      stylesheetType = response.headers.get('Content-Type') || ''
      const type = firstMediaType(stylesheetType)
      if (/;\s*charset\s*=/i.test(type) && type !== blob.type)
        blob = blob.slice(0, blob.size, type)
    }
    return {
      blob,
      // A transport cache-buster is not part of the SVG document identity.
      url: response.url === requestURL.href ? originalURL : finalURL.href,
      custom: false,
      stylesheetType,
      // SVG views select pixels after the fetch. A redirect can supply a
      // different fragment even when it only removes our cache buster.
      imageFragment:
        kind === 'image' &&
        !response.redirected &&
        response.url === requestURL.href &&
        /^(?:https?|blob):$/.test(requestURL.protocol)
          ? fragment
          : '',
    }
  }

  clear() {
    this.pending.clear()
    this.responses.clear()
  }
}
