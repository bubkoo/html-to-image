import type { Options, ResourceKind } from './types.js'
import { splitCssList } from './css-list.js'
import { resolveUrl } from './util.js'
import { getMimeType } from './mimes.js'
import { isDataUrl, makeDataUrl, resourceToDataURL } from './dataurl.js'
import { fontGetIdentity, usesDefaultGet } from './resource-loader.js'
import { rewriteSVGStyleURLs } from './svg-style-imports.js'

const URL_WITH_FORMAT_REGEX = /url\([^)]+\)\s*format\((["']?)([^"']+)\1\)/g
const FONT_SRC_REGEX = /src:\s*(?:url\([^)]+\)\s*format\([^)]+\)[,;]\s*)+/g

export function parseURLs(cssText: string): string[] {
  const urls: string[] = []

  rewriteSVGStyleURLs(cssText, (url) => {
    const target = url.trim()
    if (target && !isDataUrl(target) && !target.startsWith('#')) urls.push(url)
    return undefined
  })
  return urls
}

export async function embed(
  cssText: string,
  resourceURL: string,
  baseURL: string | null,
  options: Options,
  getContentFromUrl?: (url: string) => Promise<string>,
  kind: ResourceKind = 'image',
): Promise<string> {
  const resolvedURL = baseURL ? resolveUrl(resourceURL, baseURL) : resourceURL
  const contentType = getMimeType(resourceURL)
  let dataURL: string
  if (getContentFromUrl) {
    const content = await getContentFromUrl(resolvedURL)
    dataURL = makeDataUrl(content, contentType)
  } else {
    // Derive the request hint from the shared font URL. Keep the original
    // hint for each rule when the server provides no response MIME type.
    const fontURL = fontGetIdentity(resolvedURL, kind, options)
    dataURL = await resourceToDataURL(
      resolvedURL,
      contentType,
      options,
      kind,
      'omit',
      fontURL === undefined ? contentType : getMimeType(fontURL),
    )
  }
  return rewriteSVGStyleURLs(
    cssText,
    (url) => (url === resourceURL ? dataURL : undefined),
    true,
  )
}

function filterPreferredFontFormat(
  str: string,
  { preferredFontFormat }: Options,
  fontSrc?: string,
): string {
  if (!preferredFontFormat) return str
  if (fontSrc && str.includes(`src: ${fontSrc};`)) {
    // A quoted URL can contain closing parentheses, commas and semicolons.
    // Preserve the existing handling of local() and unlabelled sources.
    const sources = splitCssList(fontSrc)
    let hasParenthesis = false
    let trailingTechnology = false
    const formats = sources.map((source, i) => {
      const simplePrefix = i > 0 && !hasParenthesis
      const token = rewriteSVGStyleURLs(source, (url) => {
        if (url.includes(')')) hasParenthesis = true
        return 'font'
      })
      const match =
        /^url\("font"\)\s*format\((["']?)([^"'()]+)\1\)(?: tech\(([a-zA-Z0-9-]+(?:, [a-zA-Z0-9-]+)*)\))?$/.exec(
          token,
        )
      if (match?.[3]) {
        // The legacy matcher removes "src:" with the preceding formats.
        // Keep leading tech() sources intact: a later URL can be a fallback.
        if (
          !simplePrefix ||
          i !== sources.length - 1 ||
          match[2] !== preferredFontFormat
        )
          return undefined
        try {
          // Every technology in the list is required, in any order.
          const supported = match[3]
            .split(', ')
            .every((name) => CSS.supports(`font-tech(${name})`))
          if (!supported) return undefined
        } catch {
          // Keep existing selection when the feature probe is unavailable.
          return undefined
        }
        trailingTechnology = true
      }
      return match?.[2]
    })
    // Repeated formats can be independent fallbacks. Do not drop a later
    // candidate or change the request policy when there is no exact match.
    const index = formats.indexOf(preferredFontFormat)
    if (
      (hasParenthesis || trailingTechnology) &&
      formats.every(Boolean) &&
      index !== -1 &&
      index === formats.lastIndexOf(preferredFontFormat)
    )
      return str.replace(`src: ${fontSrc};`, () => `src: ${sources[index]};`)
  }
  return str.replace(FONT_SRC_REGEX, (match: string) => {
    const preferred = Array.from(match.matchAll(URL_WITH_FORMAT_REGEX)).find(
      ([, , format]) => format === preferredFontFormat,
    )
    return preferred ? `src: ${preferred[0]};` : ''
  })
}

export function shouldEmbed(url: string): boolean {
  return /url\(/i.test(url)
}

export async function embedResources(
  cssText: string,
  baseUrl: string | null,
  options: Options,
  kind: ResourceKind = 'image',
  fontSrc?: string,
): Promise<string> {
  if (!shouldEmbed(cssText)) {
    return cssText
  }

  const filteredCSSText = filterPreferredFontFormat(cssText, options, fontSrc)
  const urls = parseURLs(filteredCSSText)
  // Each embed rewrites every matching token. Processing it again rereads
  // successful Blobs and retries failed requests after the URL is gone.
  // Keep observable retries for hooks, query aliases and URL replacements.
  const requests =
    urls.length > 1 &&
    usesDefaultGet(options) &&
    !options.onEvent &&
    options.includeQueryParams !== false &&
    (!options.imagePlaceholder || isDataUrl(options.imagePlaceholder))
      ? Array.from(new Set(urls))
      : urls
  return requests.reduce(
    (deferred, url) =>
      deferred.then((css) =>
        embed(css, url, baseUrl, options, undefined, kind),
      ),
    Promise.resolve(filteredCSSText),
  )
}
