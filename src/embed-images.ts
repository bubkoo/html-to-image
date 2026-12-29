import { serializeStyleRules } from './style-serialization.js'
import {
  copyDOMCollection,
  hasDOMProperty,
  queryElements,
  readDOMMethod,
  readDOMProperty,
  readRuleStyle,
  writeDOMProperty,
} from './dom.js'
import { readDocumentMethod, readDocumentProperty } from './document.js'
import { Options } from './types.js'
import { embedResources } from './embed-resources.js'
import { toArray, isInstanceOfElement, createImage } from './util.js'
import { getTask, type CaptureTask } from './task.js'
import { getResourceLoader, isDataUrl, loadResourceDataURL } from './dataurl.js'
import { blobToDataURL, ResourceResolverError } from './resource-loader.js'
import { getMimeType } from './mimes.js'
import { getSVGReference, svgNamespace } from './svg-references.js'
import { isUnchangedPseudoStyle } from './clone-pseudos.js'
import { staticPngSize } from './snapshot-density.js'
import { supportedSafari272 } from './webkit-fractional-grid.js'

async function embedProp(
  propName: string,
  style: CSSStyleDeclaration,
  baseURI: string,
  options: Options,
  shorthand?: string,
) {
  const value = readDOMMethod(style, 'getPropertyValue')
  if (!value(propName) && shorthand) {
    // A pending substitution, such as var(--image, url(...)), is exposed
    // through the shorthand while its image longhand is still empty.
    propName = shorthand
  }
  const before = value(propName)
  if (!before) return false
  const after = await embedResources(before, baseURI, options)
  if (after === before) return false
  const priority = readDOMMethod(style, 'getPropertyPriority')
  const set = readDOMMethod(style, 'setProperty')
  const border =
    propName === 'mask' || propName === '-webkit-mask'
      ? copyDOMCollection(style)
          .filter((name) =>
            /^(?:mask-border|-webkit-mask-box-image)(?:-|$)/.test(name),
          )
          .map((name) => ({
            name,
            value: value(name),
            priority: priority(name),
          }))
      : []
  set(propName, after, priority(propName))
  // Writing an unexpanded mask can reset separately authored border values.
  border.forEach((entry) => {
    if (
      entry.value &&
      (value(entry.name) !== entry.value ||
        priority(entry.name) !== entry.priority)
    )
      set(entry.name, entry.value, entry.priority)
  })
  return value(propName) !== before
}

async function embedBackground(
  style: CSSStyleDeclaration | undefined,
  baseURI: string,
  options: Options,
) {
  if (!style) return false
  // A shorthand write resets properties absent from its serialization. In
  // particular mask resets mask-border, even when the URL did not change.
  const background = await embedProp(
    'background-image',
    style,
    baseURI,
    options,
    'background',
  )
  const mask = await embedProp('mask-image', style, baseURI, options, 'mask')
  const webkitMask = await embedProp(
    '-webkit-mask-image',
    style,
    baseURI,
    options,
    '-webkit-mask',
  )
  const border = await embedProp(
    'mask-border-source',
    style,
    baseURI,
    options,
    'mask-border',
  )
  const webkitBorder = await embedProp(
    '-webkit-mask-box-image-source',
    style,
    baseURI,
    options,
    '-webkit-mask-box-image',
  )
  return background || mask || webkitMask || border || webkitBorder
}

interface StyleContext {
  parserDocument?: Document
}

interface EmbedContext extends StyleContext {
  root: HTMLElement
  recoveryImage?: Element
  recoveryInputs?: ReturnType<typeof recoveryInputs>
  hasStylesheets?: boolean
}

async function embedStyleRules(
  node: HTMLElement,
  options: Options,
  context: StyleContext,
) {
  if (
    readDOMProperty(node, 'localName') !== 'style' ||
    !readDOMProperty(node, 'textContent')
  )
    return
  // An inert stylesheet preserves @import rules without loading them. A
  // constructed CSSStyleSheet.replaceSync would silently remove those rules.
  const parserDocument = (context.parserDocument ||= readDOMMethod(
    readDocumentProperty(
      readDOMProperty(node, 'ownerDocument'),
      'implementation',
    ),
    'createHTMLDocument',
  )())
  const parser = Reflect.apply(
    readDocumentProperty(parserDocument, 'createElement'),
    parserDocument,
    ['style'],
  ) as HTMLStyleElement
  const type = readDOMMethod(node, 'getAttribute')('type')
  if (type) readDOMMethod(parser, 'setAttribute')('type', type)
  writeDOMProperty(parser, 'textContent', readDOMProperty(node, 'textContent'))
  readDOMMethod(readDocumentProperty(parserDocument, 'head'), 'append')(parser)
  try {
    const sheet = readDOMProperty(parser, 'sheet')
    if (!sheet) return
    const baseURI = readDOMProperty(node, 'baseURI')
    let changed = false
    const visit = async (rules: CSSRuleList): Promise<void> => {
      await Promise.all(
        copyDOMCollection(rules).map(async (rule) => {
          if (readDOMProperty(rule, 'type') === CSSRule.STYLE_RULE) {
            const style = readRuleStyle(rule)
            changed =
              (await embedBackground(style, baseURI, options)) || changed
          }
          if (hasDOMProperty('cssRules', rule)) {
            await visit(readDOMProperty(rule as CSSGroupingRule, 'cssRules'))
          }
        }),
      )
    }
    await visit(readDOMProperty(sheet, 'cssRules'))
    if (changed) {
      writeDOMProperty(
        node,
        'textContent',
        serializeStyleRules(readDOMProperty(sheet, 'cssRules')),
      )
    }
  } finally {
    // Retain the parser document across asynchronous embedding, as with the
    // clone document; its nodes alone are insufficient ownership in WebKit.
    readDOMMethod(
      readDocumentProperty(parserDocument, 'head'),
      'removeChild',
    )(parser)
  }
}

type ImageDensityCandidate = { sourceIndex?: number; descriptor: string }

// An iframe body is imported into the outer capture document. Keep the
// original base without rewriting href or hiding XLink from clone hooks.
const filterImageBases = new WeakMap<
  Element,
  { href: string; sourceBase: string; copyBase: string }
>()

export function rememberFilterImage(node: Element, copy: Element) {
  const href = getSVGReference(node)
  if (!href || href.startsWith('#') || isDataUrl(href)) return
  const sourceBase = readDOMProperty(node, 'baseURI')
  const copyBase = readDOMProperty(copy, 'baseURI')
  if (sourceBase !== copyBase)
    filterImageBases.set(copy, { href, sourceBase, copyBase })
}

const responsiveImages = new WeakMap<
  HTMLImageElement,
  {
    url: string
    inputs: string
    unitDensity: boolean
    localRecovery: boolean
    cellChoice?: boolean
    added?: boolean
    densityCandidate?: ImageDensityCandidate
    scaleDownHeight?: string
  }
>()

function pictureSources(image: HTMLImageElement) {
  const picture = readDOMProperty(image, 'parentElement')
  const sources: HTMLSourceElement[] = []
  if (!picture || !isInstanceOfElement(picture, HTMLPictureElement))
    return sources
  const children = copyDOMCollection(readDOMProperty(picture, 'children'))
  if (
    children.some(
      (child) =>
        child !== image && isInstanceOfElement(child, HTMLImageElement),
    )
  ) {
    return undefined
  }
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i]
    if (child === image) break
    if (
      isInstanceOfElement(child, HTMLSourceElement) &&
      readDOMProperty(child, 'srcset')
    ) {
      sources.push(child)
    }
  }
  return sources
}

function responsiveInputs(
  image: HTMLImageElement,
  sources: HTMLSourceElement[],
) {
  const imageAttribute = readDOMMethod(image, 'getAttribute')
  return JSON.stringify([
    readDOMProperty(image, 'baseURI'),
    imageAttribute('src'),
    imageAttribute('srcset'),
    imageAttribute('sizes'),
    sources.map((source) => {
      const attribute = readDOMMethod(source, 'getAttribute')
      return ['srcset', 'sizes', 'media', 'type'].map((name) => attribute(name))
    }),
  ])
}

const responsivePngDataURLLimit = 1_000_000
const singleDensityCandidate =
  /^(\S+)(?:[\t\n\f\r ]+((?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)x)?$/
const fixedSourceSize = /^[\t\n\f\r ]*([1-9]\d*)(?:\.0+)?px[\t\n\f\r ]*$/i

function responsiveSrcset(candidate: HTMLImageElement | HTMLSourceElement) {
  return readDOMProperty(candidate, 'srcset').replace(
    /^[\t\n\f\r ]+|[\t\n\f\r ]+$/g,
    '',
  )
}

function matchesUnitDensityWidthCandidate(
  candidate: HTMLImageElement | HTMLSourceElement,
  srcset: string,
  selected: string,
) {
  const size = fixedSourceSize.exec(readDOMProperty(candidate, 'sizes'))?.[1]
  if (!size || !Number.isSafeInteger(Number(size))) return undefined

  // Consume complete URL and descriptor pairs. A data URL can contain commas.
  const descriptor =
    /^(\S+)[\t\n\f\r ]+([1-9]\d*)w[\t\n\f\r ]*(?:,[\t\n\f\r ]*|$)/
  const baseURI = readDOMProperty(candidate, 'baseURI')
  let matches = false
  let rest = srcset
  while (rest) {
    const token = descriptor.exec(rest)
    if (!token || token[1].startsWith(',') || token[1].endsWith(','))
      return undefined
    if (new URL(token[1], baseURI).href === selected) {
      // currentSrc reports only the URL. Every occurrence of that URL must
      // imply the same intrinsic size after it is embedded as an ordinary src.
      if (token[2] !== size) return undefined
      matches = true
    }
    rest = rest.slice(token[0].length)
  }
  return matches
}

function hasUnitDensitySelection(
  image: HTMLImageElement,
  sources: HTMLSourceElement[],
  selected: string,
) {
  if (!readDOMProperty(image, 'complete')) return false
  let matches = readDOMProperty(image, 'src') === selected
  const candidates = [image, ...sources]
  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index]
    const srcset = responsiveSrcset(candidate)
    if (!srcset) continue
    const token = singleDensityCandidate.exec(srcset)
    if (token?.[2] && !/^1(?:\.0+)?$/.test(token[2])) return false
    try {
      const match = token
        ? new URL(token[1], readDOMProperty(candidate, 'baseURI')).href ===
          selected
        : matchesUnitDensityWidthCandidate(candidate, srcset, selected)
      if (match === undefined) return false
      matches ||= match
    } catch {
      return false
    }
  }
  return matches
}

function readResponsivePngSize(url: string) {
  if (url.length > responsivePngDataURLLimit) return undefined
  return staticPngSize(url)
}

function matchesOnlyPngDensity(
  image: HTMLImageElement,
  url: string,
  density: number,
) {
  const size = readResponsivePngSize(url)
  if (!size) return false
  const width = readDOMProperty(image, 'naturalWidth')
  const height = readDOMProperty(image, 'naturalHeight')
  // Density scales both axes equally, regardless of image orientation.
  const encodedMax = Math.max(size.width, size.height)
  const encodedMin = Math.min(size.width, size.height)
  const naturalMax = Math.max(width, height)
  const naturalMin = Math.min(width, height)
  // The implicit 1x candidate remains possible when both dimensions match.
  if (!naturalMin || (naturalMax === encodedMax && naturalMin === encodedMin))
    return false
  // The DOM reports integer dimensions. Allow either rounding of the ratio.
  const matchesAxis = (natural: number, encoded: number) =>
    Math.abs(natural - encoded / density) < 1
  return (
    matchesAxis(naturalMax, encodedMax) && matchesAxis(naturalMin, encodedMin)
  )
}

function parseSelectedCandidate(
  source: HTMLImageElement | HTMLSourceElement,
  selected: string,
  autoSize = false,
) {
  const size = fixedSourceSize.exec(readDOMProperty(source, 'sizes'))?.[1]
  const base = readDOMProperty(source, 'baseURI')
  let match: string | undefined
  let widthSet: boolean | undefined
  let rest = responsiveSrcset(source)
  try {
    while (rest) {
      // HTML ends the URL token at ASCII whitespace, so a comma inside a
      // data URL is only a separator when it trails the whole token.
      const url = /^[^\t\n\f\r ]+/.exec(rest)?.[0]
      if (!url || url.startsWith(',')) return undefined
      rest = rest.slice(url.length).replace(/^[\t\n\f\r ]+/, '')
      const bare = url.endsWith(',')
      const reference = bare ? url.slice(0, -1) : url
      const token = bare
        ? ['', '']
        : /^([^\t\n\f\r ,]*)[\t\n\f\r ]*(?:,[\t\n\f\r ]*|$)/.exec(rest)
      if (!token || reference.endsWith(',')) return undefined
      const descriptor = token[1]
      const width = /^[1-9]\d*w$/.test(descriptor)
      const number = Number(descriptor.slice(0, -1))
      if (
        (widthSet !== undefined && width !== widthSet) ||
        (width &&
          !autoSize &&
          (!size || !Number.isSafeInteger(Number(size)))) ||
        (descriptor &&
          (!Number.isFinite(number) ||
            number <= 0 ||
            (!width &&
              !singleDensityCandidate.test(`${reference} ${descriptor}`))))
      )
        return undefined
      widthSet = width
      if (new URL(reference, base).href === selected) {
        // currentSrc alone cannot distinguish repeated URLs at other densities.
        if (match !== undefined) return undefined
        match = descriptor || '1x'
      }
      rest = rest.slice(token[0].length)
    }
  } catch {
    return undefined
  }
  return { descriptor: match }
}

function findStandaloneDensityCandidate(
  image: HTMLImageElement,
  selected: string,
): ImageDensityCandidate | undefined {
  if (!readDOMProperty(image, 'complete')) return undefined
  const match = parseSelectedCandidate(image, selected)
  const descriptor = match?.descriptor
  if (!descriptor) return undefined
  if (
    readDOMProperty(image, 'src') === selected &&
    (descriptor.endsWith('w') ||
      !matchesOnlyPngDensity(image, selected, Number(descriptor.slice(0, -1))))
  )
    return undefined
  return { descriptor }
}

function findPictureDensityCandidate(
  image: HTMLImageElement,
  sources: HTMLSourceElement[],
  selected: string,
) {
  if (
    !readDOMProperty(image, 'complete') ||
    readDOMProperty(image, 'src') === selected
  )
    return undefined

  let candidate: ImageDensityCandidate | undefined
  const elements = [image, ...sources]
  for (let index = 0; index < elements.length; index += 1) {
    const match = parseSelectedCandidate(elements[index], selected)
    if (!match) return undefined
    if (!match.descriptor) continue
    // A URL shared with another candidate cannot identify the active source.
    if (candidate) return undefined
    candidate = {
      sourceIndex: index === 0 ? undefined : index - 1,
      descriptor: match.descriptor,
    }
  }
  return candidate
}

function isSingleCellChoice(
  image: HTMLImageElement,
  copy: HTMLImageElement,
  url: string,
) {
  const srcset = responsiveSrcset(image)
  const density = singleDensityCandidate.exec(srcset)
  if (density)
    return (
      density[1] === url &&
      url !== readDOMProperty(image, 'src') &&
      (isDataUrl(url) || !/[,?]/.test(url))
    )

  // The unit-density check already matched the width to a fixed sizes
  // value. Keep lists and any change to fallback requests out of this path.
  const width = /^(\S+)[\t\n\f\r ]+([1-9]\d*)w$/.exec(srcset)
  if (!width || width[1] !== url) return false
  const size = readResponsivePngSize(url)
  if (!size || size.width !== Number(width[2])) return false
  // Check the copied fallback without invoking a live src getter again.
  const fallback = Element.prototype.getAttribute.call(copy, 'src')
  return !!fallback && url !== fallback && !!readResponsivePngSize(fallback)
}

export function rememberResponsiveImage(
  source: HTMLImageElement,
  copy: HTMLImageElement,
  options: Options,
  isRoot?: boolean,
) {
  const sources = pictureSources(source)
  if (!sources) return
  if (!sources.length && !readDOMProperty(source, 'srcset')) return
  // The live image selects its candidate at the page's viewport and density.
  // Save that choice before the clone hooks run.
  const url = readDOMProperty(source, 'currentSrc')
  if (!url) return
  const unitDensity = hasUnitDensitySelection(source, sources, url)
  let densityCandidate: ImageDensityCandidate | undefined
  if (!unitDensity) {
    if (!sources.length)
      densityCandidate = findStandaloneDensityCandidate(source, url)
    else if (!isRoot)
      densityCandidate = findPictureDensityCandidate(source, sources, url)
  }
  const auto =
    !unitDensity && !densityCandidate && !sources.length
      ? observedAutoImage(source, url, options)
      : undefined
  const parent = readDOMProperty(source, 'parentElement')
  const inCell = !!parent && isInstanceOfElement(parent, HTMLTableCellElement)
  // Don't send fetchRequestInit to a new network destination. A replacement
  // resource may not contain the original SVG view.
  const local =
    (inCell || !!options.onImageErrorHandler) &&
    !sources.length &&
    unitDensity &&
    (isDataUrl(url) || (/^blob:/i.test(url) && !url.includes('#'))) &&
    readDOMProperty(source, 'naturalWidth') > 0 &&
    readDOMProperty(source, 'naturalHeight') > 0
  responsiveImages.set(copy, {
    url,
    inputs: responsiveInputs(copy, isRoot ? [] : sources),
    unitDensity,
    localRecovery: local,
    cellChoice: inCell && local && isSingleCellChoice(source, copy, url),
    densityCandidate: densityCandidate ?? auto?.densityCandidate,
    scaleDownHeight: auto?.scaleDownHeight,
  })
}

// An image added by a clone hook has no live currentSrc. A single 1x
// object URL with no fallback needs neither viewport nor density selection.
// Identify new nodes while the task can still distinguish original copies.
export function rememberAddedImages(root: HTMLElement, task: CaptureTask) {
  if (readDocumentProperty(readDOMProperty(root, 'ownerDocument'), 'defaultView')) return
  copyDOMCollection(queryElements(root, 'img[srcset]:not([src])')).forEach(
    (image) => {
      if (
        task.getCloneSource(image) ||
        !isInstanceOfElement(image, HTMLImageElement) ||
        readDOMProperty(
          readDOMProperty(image, 'parentElement')!,
          'localName',
        ) === 'picture' ||
        readDOMProperty(image, 'srcset').includes('\f')
      )
        return
      const candidate = singleDensityCandidate.exec(responsiveSrcset(image))
      if (
        !candidate ||
        !/^blob:[^,#?]+$/i.test(candidate[1]) ||
        (candidate[2] && !/^1(?:\.0+)?$/.test(candidate[2]))
      )
        return
      responsiveImages.set(image, {
        url: candidate[1],
        inputs: responsiveInputs(image, []),
        unitDensity: true,
        localRecovery: true,
        added: true,
        densityCandidate: {
          descriptor: candidate[2] ? candidate[2] + 'x' : '',
        },
      })
    },
  )
}

const pixelSize = /^\d+(?:\.\d+)?px$/

function hasZeroBorderAndPadding(value: (property: string) => string) {
  return ['top', 'right', 'bottom', 'left'].every((side) =>
    [`padding-${side}`, `border-${side}-width`].every((name) =>
      ['', '0px'].includes(value(name)),
    ),
  )
}

const autoImagePngAxisLimit = 2048

function isLargeScaleDownPng(source: string, height: number) {
  const size = readResponsivePngSize(source)
  return (
    size != null &&
    size.width <= autoImagePngAxisLimit &&
    size.height <= autoImagePngAxisLimit &&
    Math.min(size.width, size.height) > height
  )
}

const autoImageLayoutUnits = 64

function readOpaqueImageEdge(
  image: HTMLImageElement,
  natural: number,
  axis: 'width' | 'height',
  raster: boolean,
) {
  // The loaded auto size can predate layout. Read its opaque edge at
  // WebKit's 1/64 CSS-pixel layout precision, beside the rounded DOM size.
  const units = autoImageLayoutUnits
  const length = units * 2
  const origin = natural - 1
  const probe = readDocumentMethod(document, 'createElement')('canvas')
  writeDOMProperty(probe, 'width', length)
  writeDOMProperty(probe, 'height', 1)
  const reader = readDOMMethod(probe, 'getContext')('2d', {
    willReadFrequently: true,
  })
  if (!reader) return undefined
  if (raster) reader.imageSmoothingEnabled = false
  if (axis === 'width')
    reader.setTransform(units, 0, 0, raster ? units : 1, -units * origin, 0)
  else reader.setTransform(0, units, units, 0, -units * origin, 0)
  reader.drawImage(image, 0, 0)
  const { data } = reader.getImageData(0, 0, length, 1)
  let edge = 3
  while (edge < data.length && data[edge] === 255) edge += 4
  if (edge === 3 || edge >= data.length) return undefined
  for (let offset = edge; offset < data.length; offset += 4) {
    if (data[offset] !== 0) return undefined
  }
  return origin + (edge - 3) / (units * 4)
}

function hasOpaqueRasterBounds(
  image: HTMLImageElement,
  width: number,
  height: number,
) {
  const probe = readDocumentMethod(document, 'createElement')('canvas')
  writeDOMProperty(probe, 'width', 2)
  writeDOMProperty(probe, 'height', 2)
  const reader = readDOMMethod(probe, 'getContext')('2d', {
    willReadFrequently: true,
  })
  if (!reader) return false
  reader.imageSmoothingEnabled = false
  const x = width - 1
  const y = height - 1
  const sample = (repeat: 'repeat' | 'no-repeat') => {
    const pattern = reader.createPattern(image, repeat)
    if (!pattern) return undefined
    reader.setTransform(1, 0, 0, 1, -x, -y)
    reader.clearRect(x, y, 2, 2)
    reader.fillStyle = pattern
    reader.fillRect(x, y, 2, 2)
    return reader.getImageData(0, 0, 2, 2).data
  }
  // The raw raster stops at this corner and wraps to the other three
  // opaque corners. Padding can look like the edge in the no-repeat draw.
  const edge = sample('no-repeat')
  if (edge?.[3] !== 255 || edge[7] || edge[11] || edge[15]) return false
  const wrap = sample('repeat')
  return wrap?.[7] === 255 && wrap[11] === 255 && wrap[15] === 255
}

function observedAutoNoneDensity(
  image: HTMLImageElement,
  url: string,
  dataPng: boolean,
) {
  const size = dataPng ? staticPngSize(url, true) : undefined
  const descriptor = parseSelectedCandidate(image, url, true)?.descriptor
  if (!descriptor?.endsWith('w') || readDOMProperty(image, 'src') === url)
    return undefined
  const rasterWidth = Number(descriptor.slice(0, -1))
  const naturalWidth = readDOMProperty(image, 'naturalWidth')
  const naturalHeight = readDOMProperty(image, 'naturalHeight')
  if (
    !naturalWidth ||
    !naturalHeight ||
    Math.max(rasterWidth, size?.height || 0, naturalWidth, naturalHeight) >
      autoImagePngAxisLimit ||
    (dataPng
      ? rasterWidth !== size?.width
      : new URL(url).origin !== location.origin)
  )
    return undefined

  // With a valid width descriptor, even the lowest height allowed by the
  // rounded DOM dimensions would exceed the raster budget in this case.
  if (
    !dataPng &&
    (naturalHeight - 1) * rasterWidth >
      (naturalWidth + 1) * autoImagePngAxisLimit
  )
    return undefined

  const width = readOpaqueImageEdge(image, naturalWidth, 'width', !dataPng)
  if (width == null) return undefined
  if (size) {
    if (Math.abs((width * size.height) / rasterWidth - naturalHeight) >= 1)
      return undefined
  } else {
    // Test both axes. A transposed native bitmap must not validate against
    // the CSS width of the orientation-corrected image. Keep the sampling
    // grid fine enough to distinguish adjacent raster dimensions.
    const density = rasterWidth / width
    const height = readOpaqueImageEdge(image, naturalHeight, 'height', true)
    if (height == null || density > autoImageLayoutUnits / 4) return undefined
    const rasterHeight = Math.round(height * density)
    const ratio = rasterHeight / rasterWidth
    if (
      rasterHeight < 1 ||
      rasterHeight > autoImagePngAxisLimit ||
      Math.abs(height - width * ratio) > (1 + ratio) / autoImageLayoutUnits ||
      !hasOpaqueRasterBounds(image, rasterWidth, rasterHeight)
    )
      return undefined
  }
  if (readDOMProperty(image, 'currentSrc') !== url) return undefined
  return { descriptor: rasterWidth / width + 'x' }
}

function observedAutoImage(
  image: HTMLImageElement,
  url: string,
  options: Options,
):
  | { densityCandidate?: ImageDensityCandidate; scaleDownHeight?: string }
  | undefined {
  const dataPng = url.startsWith('data:image/png;base64,')
  if (
    options.onClone ||
    options.onCloneNode ||
    options.onImageErrorHandler ||
    options.stylePropertiesForNode ||
    options.includeStyleProperties?.length ||
    options.plugins?.length ||
    options.filter ||
    Object.keys(options.style || {}).length ||
    (dataPng
      ? url.length > responsivePngDataURLLimit
      : !/^https?:\/\//i.test(url)) ||
    !supportedSafari272()
  )
    return undefined

  try {
    const touch = CSS.supports('-webkit-touch-callout', 'none')
    const platform = navigator.platform
    if (
      !(touch ? platform === 'iPhone' : platform.startsWith('Mac')) ||
      (!dataPng && readDOMProperty(image, 'src') === url) ||
      !readDOMProperty(image, 'complete') ||
      readDOMProperty(image, 'ownerDocument') !== document ||
      readDOMProperty(image, 'loading') !== 'lazy' ||
      !/^\s*auto(?:\s*,|\s*$)/i.test(readDOMProperty(image, 'sizes'))
    )
      return undefined
    const style = readDOMMethod(window, 'getComputedStyle')(image)
    const value = readDOMMethod(style, 'getPropertyValue')
    const height = value('height')
    const width = value('width')
    const fit = value('object-fit')
    if (
      (fit !== 'scale-down' && !(fit === 'none' && !touch)) ||
      !['', 'none'].includes(value('object-view-box')) ||
      !['', 'normal'].includes(value('content')) ||
      !['', 'from-image'].includes(value('image-orientation')) ||
      !['', '1dppx'].includes(value('image-resolution')) ||
      !hasZeroBorderAndPadding(value) ||
      !pixelSize.test(height) ||
      !pixelSize.test(width)
    )
      return undefined

    if (fit === 'none') {
      const densityCandidate = observedAutoNoneDensity(image, url, dataPng)
      return densityCandidate && { densityCandidate }
    }

    const imageHeight = parseFloat(height)
    const probeWidth = Math.min(
      autoImagePngAxisLimit,
      Math.ceil(parseFloat(width)),
    )
    if (
      !imageHeight ||
      !probeWidth ||
      (dataPng && !isLargeScaleDownPng(url, imageHeight))
    )
      return undefined

    // On this WebKit, an unscaled image draw uses the currently selected
    // intrinsic size. Opaque pixels fully below the box prove that scale-down
    // uses contain here too, even if the loaded density predates a resize.
    const probe = readDocumentMethod(document, 'createElement')('canvas')
    writeDOMProperty(probe, 'width', probeWidth)
    writeDOMProperty(probe, 'height', 1)
    const reader = readDOMMethod(probe, 'getContext')('2d', {
      willReadFrequently: true,
    })
    if (!reader) return undefined
    reader.drawImage(image, 0, -Math.ceil(imageHeight) - 1)
    const { data } = reader.getImageData(0, 0, probeWidth, 1)
    if (readDOMProperty(image, 'currentSrc') !== url) return undefined
    for (let offset = 3; offset < data.length; offset += 4)
      if (data[offset] === 255) return { scaleDownHeight: height }
  } catch {
    // An unavailable or unreadable canvas leaves the ordinary resource path.
  }
  return undefined
}

function fixedImageBox(
  image: HTMLImageElement,
  fit: string,
  preservesIntrinsicSize: boolean,
  cellChoice?: boolean,
) {
  const value = readDOMMethod(
    readDOMProperty(image, 'style'),
    'getPropertyValue',
  )
  const animation = value('animation-name')
  if (
    (!['fill', 'contain', 'cover'].includes(fit) &&
      !(preservesIntrinsicSize && ['none', 'scale-down'].includes(fit))) ||
    value('all') ||
    (animation && animation !== 'none') ||
    ['width', 'height'].some((name) => !pixelSize.test(value(name))) ||
    ['inline-size', 'block-size'].some((name) => {
      const size = value(name)
      return size && !pixelSize.test(size)
    })
  ) {
    return
  }
  if (
    ['width', 'height', 'inline-size', 'block-size'].some((name) => {
      const min = value(`min-${name}`)
      const max = value(`max-${name}`)
      return (
        (min && min !== 'auto' && !pixelSize.test(min)) ||
        (max && max !== 'none' && !pixelSize.test(max))
      )
    })
  ) {
    return
  }

  // In ordinary flow, the copied pixel dimensions determine the box.
  // Contain and cover fit the selected bitmap by its aspect ratio, which
  // survives the switch to a single embedded image. None and scale-down also
  // need the selected candidate's intrinsic size.
  let parent = readDOMProperty(image, 'parentElement')
  while (parent) {
    const style = readDOMProperty(parent, 'style')
    const display = style && readDOMProperty(style, 'display')
    // A direct child of a cell also participates in normal flow. Keep
    // this path limited to the single local 1x choice observed in a cell.
    if (
      display === 'table-cell' &&
      cellChoice &&
      parent === readDOMProperty(image, 'parentElement') &&
      isInstanceOfElement(parent, HTMLTableCellElement)
    )
      return 'cell'
    if (display !== 'contents')
      return ['block', 'inline', 'inline-block', 'flow-root'].includes(display)
        ? 'flow'
        : undefined
    parent = readDOMProperty(parent, 'parentElement')
  }
  return 'flow'
}

function selectedImage(
  image: HTMLImageElement,
  options: Options,
  context: EmbedContext,
) {
  const snapshot = responsiveImages.get(image)
  if (!snapshot) return
  responsiveImages.delete(image)
  const { root } = context
  if (options.onImageErrorHandler) {
    const srcsetRoot =
      image === root && !readDOMMethod(image, 'hasAttribute')('src')
    if (
      !srcsetRoot &&
      (!snapshot.localRecovery || image !== context.recoveryImage)
    )
      return
  }
  const value = readDOMMethod(
    readDOMProperty(image, 'style'),
    'getPropertyValue',
  )
  const fit = value('object-fit') || (snapshot.added ? 'fill' : '')
  const densityCandidate =
    snapshot.added || ['none', 'scale-down'].includes(fit)
      ? snapshot.densityCandidate
      : undefined
  const scaleDownFits =
    fit === 'scale-down' &&
    snapshot.scaleDownHeight === value('height') &&
    hasZeroBorderAndPadding(value)
  const box = fixedImageBox(
    image,
    fit,
    snapshot.unitDensity || !!densityCandidate || scaleDownFits,
    snapshot.cellChoice,
  )
  if (!box) return
  // The copy is inert. A stylesheet in the snapshot can override the copied
  // box or object-fit when the browser paints the SVG.
  context.hasStylesheets ??= Boolean(
    copyDOMCollection(
      queryElements(root, 'style, link[rel~="stylesheet" i]'),
    ).some((style) => !isUnchangedPseudoStyle(style)) ||
    getTask(options)?.getClonedStyles(root).text,
  )
  if (context.hasStylesheets) return
  const sources = pictureSources(image)
  // A filter or clone transform may change the resource inputs. Keep those
  // changes by using the ordinary embedding path for the transformed image.
  if (!sources || snapshot.inputs !== responsiveInputs(image, sources)) return
  return {
    url: snapshot.url,
    // A previously decoded object URL can have been revoked. Check it
    // before replacing the fallback that the older cell path would use.
    verifyCell:
      box === 'cell' &&
      !isDataUrl(snapshot.url) &&
      !!readDOMMethod(image, 'getAttribute')('src'),
    sources,
    scaleDownPngHeight:
      scaleDownFits && !isDataUrl(snapshot.url)
        ? snapshot.scaleDownHeight
        : undefined,
    density: densityCandidate && {
      source:
        densityCandidate.sourceIndex === undefined
          ? image
          : sources[densityCandidate.sourceIndex],
      descriptor: densityCandidate.descriptor,
    },
  }
}

async function verifySelection(
  url: string,
  height: string | undefined,
  options: Options,
) {
  const type = getMimeType(url)
  const loader = getResourceLoader(options)
  let loaded = false
  try {
    // For scale-down, also check the new response against the measured box.
    const blob = await loader.load(url, 'image', type)
    loaded = true
    if (height && blob.size > (responsivePngDataURLLimit * 3) / 4)
      return undefined
    const dataURL = await blobToDataURL(
      blob.type || !type ? blob : blob.slice(0, blob.size, type),
    )
    if (height && !isLargeScaleDownPng(dataURL, parseFloat(height)))
      return undefined
    await createImage(dataURL, options)
    return dataURL
  } catch (error) {
    const signal = getTask(options)?.context.signal || options.signal
    if (signal?.aborted) throw signal.reason
    if (error instanceof ResourceResolverError) throw error
    loader.reportFailure(
      url,
      'image',
      error,
      'fallback-source',
      height || loaded ? { reason: 'decode' } : undefined,
    )
    return undefined
  }
}

// Sibling recovery can run before a slow background even reaches its child
// images. Record clone inputs once, immediately before the first handler.
function recoveryInputs(root: HTMLElement, options: Options) {
  const html = new WeakMap<
    Element,
    { src: string | null; srcset: string | null }
  >()
  copyDOMCollection(queryElements(root, 'img')).forEach((image) => {
    const attribute = readDOMMethod(image, 'getAttribute')
    html.set(image, { src: attribute('src'), srcset: attribute('srcset') })
  })
  const svg = new WeakMap<Element, string>()
  // A clone hook can give another writer access to these references before
  // the first recovery. Keep normal embedding in that case.
  if (
    !options.onClone &&
    !options.onCloneNode &&
    !options.plugins?.some(({ transformClone }) => transformClone)
  )
    copyDOMCollection(queryElements(root, 'image')).forEach((node) => {
      if (
        readDOMProperty(node, 'namespaceURI') !== svgNamespace ||
        readDocumentProperty(readDOMProperty(node, 'ownerDocument'), 'defaultView')
      )
        return
      const href = readDOMMethod(node, 'getAttribute')('href')
      if (href) svg.set(node, href)
    })
  return { html, svg }
}

function inlineRecovery(
  image: HTMLImageElement,
  context: EmbedContext,
  fallback: string,
) {
  const before = context.recoveryInputs?.html.get(image)
  if (!before) return
  const attribute = readDOMMethod(image, 'getAttribute')
  const srcset = attribute('srcset')
  const key = srcset && srcset !== before.srcset ? 'srcset' : 'src'
  const value = attribute(key)
  if (!value || value === before[key] || value.includes('\f')) return

  // A changed srcset takes precedence. Only a single unit-density bitmap
  // can replace the fallback without another request or viewport selection.
  let url = value
  if (key === 'srcset') {
    const candidate = singleDensityCandidate.exec(responsiveSrcset(image))
    if (!candidate || (candidate[2] && !/^1(?:\.0+)?$/.test(candidate[2])))
      return
    url = candidate[1]
  } else if (!fallback) {
    // An inline src was already read directly, with no pending request.
    return
  }
  if (
    !/^data:image\/(?:png|jpeg|gif|webp|avif);base64,[a-z\d+/]+={0,2}$/i.test(
      url,
    ) ||
    pictureSources(image)?.length !== 0
  )
    return

  return {
    key,
    url,
    discard() {
      // Another callback may have edited the clone during decoding.
      if (attribute(key) === value)
        writeDOMProperty(image, key, key === 'srcset' ? '' : fallback)
    },
  }
}

async function embedImageNode(
  clonedNode: HTMLElement | SVGImageElement,
  options: Options,
  context: EmbedContext,
) {
  const image = isInstanceOfElement(clonedNode, HTMLImageElement)
    ? clonedNode
    : undefined
  const isSVGImage =
    isInstanceOfElement(clonedNode, SVGImageElement) ||
    (readDOMProperty(clonedNode, 'namespaceURI') === svgNamespace &&
      readDOMProperty(clonedNode, 'localName') === 'feImage')
  if (!image && !isSVGImage) return
  let selection = image && selectedImage(image, options, context)
  let verifiedImage: string | undefined
  if (selection?.scaleDownPngHeight || selection?.verifyCell) {
    verifiedImage = await verifySelection(
      selection.url,
      selection.scaleDownPngHeight,
      options,
    )
    if (!verifiedImage) selection = undefined
  }
  // An empty src can resolve to the document URL. Keep the styled image box
  // and only embed it when it has a source or a selected responsive image.
  if (image && !selection && !readDOMMethod(image, 'getAttribute')('src')) return
  let url = image
    ? selection?.url || readDOMProperty(image, 'src')
    : getSVGReference(clonedNode) || ''
  // Fragment-only feImage links paint SVG elements. The SVG reference
  // pass already handled their targets, including copied definitions.
  if (
    isSVGImage &&
    (!url ||
      (readDOMProperty(clonedNode, 'localName') === 'feImage' &&
        url.startsWith('#')))
  )
    return
  if (!isDataUrl(url)) {
    try {
      const base = readDOMProperty(clonedNode, 'baseURI')
      const saved = isSVGImage ? filterImageBases.get(clonedNode) : undefined
      url = new URL(
        url,
        saved?.href === url && saved.copyBase === base
          ? saved.sourceBase
          : base,
      ).href
    } catch {
      // Let the resource loader and image error handler recover invalid URLs.
    }
  }
  const missing = options.onImageErrorHandler ? 'image-error-handler' : 'reject'
  const resource =
    verifiedImage || isDataUrl(url)
      ? undefined
      : await loadResourceDataURL(url, getMimeType(url), options, 'image', missing)
  const dataURL = verifiedImage ?? resource?.dataURL ?? url
  const activeImage =
    image &&
    readDocumentProperty(readDOMProperty(image, 'ownerDocument'), 'defaultView')
      ? image
      : undefined
  const recovery =
    image && !selection && !activeImage && !resource?.usedPlaceholder
      ? inlineRecovery(image, context, resource?.dataURL ?? '')
      : undefined
  if (image) {
    writeDOMProperty(image, 'loading', 'eager')
    if (recovery?.key !== 'srcset') writeDOMProperty(image, 'srcset', '')
    // The exported SVG has a different viewport. Keep its picture sources
    // from selecting a different resource when the original choice is frozen.
    selection?.sources.forEach((source) => {
      writeDOMProperty(source, 'srcset', '')
    })
    if (!activeImage) {
      writeDOMProperty(image, 'decoding', 'sync')
      writeDOMProperty(image, 'crossOrigin', 'anonymous')
      if (recovery?.key !== 'src') writeDOMProperty(image, 'src', dataURL)
    }
  }
  try {
    if (!verifiedImage || activeImage)
      await createImage(dataURL, options, activeImage)
  } catch (error) {
    getTask(options)?.check()
    recovery?.discard()
    if (image) writeDOMProperty(image, 'src', '')
    // An empty URL from a failed fetch has already been reported.
    const diagnostic = dataURL
      ? getResourceLoader(options).reportFailure(url, 'image', error, missing, {
          reason: 'decode',
        })
      : undefined
    if (options.onImageErrorHandler) {
      context.recoveryInputs ??= recoveryInputs(context.root, options)
      await options.onImageErrorHandler.call(clonedNode, new Event('error'))
      return
    }
    if (diagnostic && error instanceof Error) Object.assign(error, { diagnostic })
    throw error
  }
  if (recovery) {
    // A broken sibling replacement must not hide a usable fallback.
    try {
      await createImage(recovery.url, options)
    } catch {
      getTask(options)?.check()
      recovery.discard()
    }
  }
  if (image && selection?.density) {
    const { source, descriptor } = selection.density
    // Keep the selected candidate's intrinsic size in the export after
    // clearing the other candidates. A picture source no longer needs media.
    if (source !== image) readDOMMethod(source, 'removeAttribute')('media')
    writeDOMProperty(
      source,
      'srcset',
      descriptor ? `${dataURL} ${descriptor}` : dataURL,
    )
    readDOMMethod(image, 'removeAttribute')('src')
  }
  if (!image) {
    const before = context.recoveryInputs?.svg.get(clonedNode)
    const write = readDOMMethod(clonedNode, 'setAttribute')
    const current =
      before &&
      resource &&
      !resource.usedPlaceholder &&
      readDOMMethod(clonedNode, 'getAttribute')('href')
    const replacement =
      current && current !== before && readResponsivePngSize(current)
        ? current
        : undefined
    if (!replacement) write('href', dataURL)
    readDOMMethod(clonedNode, 'removeAttributeNS')(
      'http://www.w3.org/1999/xlink',
      'href',
    )
    if (replacement) {
      try {
        await createImage(replacement, options)
      } catch {
        getTask(options)?.check()
        // Do not undo a newer edit made while the replacement was decoding.
        if (readDOMMethod(clonedNode, 'getAttribute')('href') === replacement)
          write('href', dataURL)
      }
    }
  }
}

async function embedChildren<T extends HTMLElement>(
  clonedNode: T,
  options: Options,
  context: EmbedContext,
) {
  const children = toArray<HTMLElement>(
    readDOMProperty(clonedNode, 'childNodes'),
  )
  const deferreds = children.map((child) => embedNode(child, options, context))
  await Promise.all(deferreds).then(() => clonedNode)
}

async function embedNode<T extends HTMLElement>(
  clonedNode: T,
  options: Options,
  context: EmbedContext,
) {
  if (isInstanceOfElement(clonedNode, Element)) {
    await embedBackground(
      readDOMProperty(clonedNode, 'style'),
      readDOMProperty(clonedNode, 'baseURI'),
      options,
    )
    await embedImageNode(clonedNode, options, context)
    await embedStyleRules(clonedNode, options, context)
    await embedChildren(clonedNode, options, context)
  }
}

function isolatedImage(root: HTMLElement) {
  // A sibling's asynchronous recovery can change srcset or object-fit even
  // after removing itself. Identify the only possible target before embedding.
  const selector = 'img, image, feImage'
  const images = queryElements(root, selector)
  const count = readDOMProperty(images, 'length')
  if (Reflect.apply(Element.prototype.matches, root, [selector]))
    return count === 0 ? root : undefined
  if (count === 1) return readDOMProperty(images, 0)
}

export async function embedImages<T extends HTMLElement>(
  clonedNode: T,
  options: Options,
) {
  await embedNode(clonedNode, options, {
    root: clonedNode,
    recoveryImage: options.onImageErrorHandler
      ? isolatedImage(clonedNode)
      : undefined,
  })
}

export async function embedClonedStyles(
  css: string,
  document: Document,
  options: Options,
) {
  const style = readDOMMethod(document, 'createElement')('style')
  writeDOMProperty(style, 'textContent', css)
  await embedStyleRules(style, options, {})
  return readDOMProperty(style, 'textContent') || ''
}
