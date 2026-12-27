import type { Options, ResourceFallback, ResourceKind } from './types.js'
import { getTask } from './task.js'
import {
  blobToDataURL,
  ResourceLoader,
  ResourceResolverError,
} from './resource-loader.js'

export function isDataUrl(url: string) {
  return /^data:/i.test(url)
}

export function makeDataUrl(content: string, mimeType: string) {
  return `data:${mimeType};base64,${content}`
}

export async function fetchAsDataURL<T>(
  url: string,
  init: RequestInit | undefined,
  process: (data: { result: string; res: Response }) => T,
): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok)
    throw new Error(`Resource request failed (${res.status}): ${url}`)
  return process({ res, result: await blobToDataURL(await res.blob()) })
}

export function getResourceLoader(options: Options) {
  return (
    getTask(options)?.resources ||
    new ResourceLoader(options, {
      signal: options.signal || new AbortController().signal,
    })
  )
}

export async function resourceToDataURL(
  ...args: Parameters<typeof loadResourceDataURL>
) {
  return (await loadResourceDataURL(...args)).dataURL
}

export async function loadResourceDataURL(
  resourceUrl: string,
  contentType: string | undefined,
  options: Options,
  usage: ResourceKind | 'poster' = 'image',
  missing: ResourceFallback = 'omit',
  requestType = contentType,
) {
  // A video poster can display the default SVG viewport even when an IMG
  // using the same HTTP URL displays a named view. Only share the request.
  const kind = usage === 'poster' ? 'image' : usage
  const loader = getResourceLoader(options)
  try {
    const blob = await loader.load(resourceUrl, usage, requestType)
    // Response MIME types are authoritative; extension guesses are a fallback.
    const dataURL = await blobToDataURL(
      blob.type || !contentType ? blob : blob.slice(0, blob.size, contentType),
    )
    const fragment =
      usage === 'image' && /^data:image\/svg\+xml;/i.test(dataURL)
        ? loader.imageFragment(resourceUrl, requestType)
        : ''
    return { dataURL: dataURL + fragment, usedPlaceholder: false }
  } catch (error) {
    const signal = getTask(options)?.context.signal || options.signal
    if (signal?.aborted) throw signal.reason
    if (error instanceof ResourceResolverError) throw error
    const placeholder = options.imagePlaceholder || ''
    const diagnostic = loader.reportFailure(
      resourceUrl,
      kind,
      error,
      placeholder ? 'placeholder' : missing,
    )
    if (!placeholder && missing === 'reject')
      throw Object.assign(new Error('Image could not be loaded'), {
        diagnostic,
        cause: error,
      })
    return { dataURL: placeholder, usedPlaceholder: !!placeholder }
  }
}
