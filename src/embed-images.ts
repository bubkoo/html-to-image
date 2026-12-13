import {
  copyDOMCollection,
  hasDOMProperty,
  readDOMMethod,
  readDOMProperty,
  writeDOMProperty,
} from './dom.js'
import { readDocumentProperty } from './document.js'
import { Options } from './types.js'
import { embedResources } from './embed-resources.js'
import { toArray, isInstanceOfElement, createImage } from './util.js'
import { getTask } from './task.js'
import { isDataUrl, resourceToDataURL } from './dataurl.js'
import { getMimeType } from './mimes.js'
import { getSVGReference, svgNamespace } from './svg-references.js'
import { isUnchangedPseudoStyle } from './clone-pseudos.js'

async function embedProp(
  propName: string,
  style: CSSStyleDeclaration,
  baseURI: string,
  options: Options,
) {
  const propValue = readDOMMethod(style, 'getPropertyValue')(propName)
  if (propValue) {
    const cssString = await embedResources(propValue, baseURI, options)
    readDOMMethod(style, 'setProperty')(
      propName,
      cssString,
      readDOMMethod(style, 'getPropertyPriority')(propName),
    )
    return true
  }
  return false
}

async function embedBackground(
  style: CSSStyleDeclaration | undefined,
  baseURI: string,
  options: Options,
) {
  if (!style) return
  ;(await embedProp('background', style, baseURI, options)) ||
    (await embedProp('background-image', style, baseURI, options))
  ;(await embedProp('mask', style, baseURI, options)) ||
    (await embedProp('-webkit-mask', style, baseURI, options)) ||
    (await embedProp('mask-image', style, baseURI, options)) ||
    (await embedProp('-webkit-mask-image', style, baseURI, options))
}

interface EmbedContext {
  parserDocument?: Document
  root?: HTMLElement
  hasStylesheets?: boolean
}

async function embedStyleRules(
  node: HTMLElement,
  options: Options,
  context: EmbedContext,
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
            const style = readDOMProperty(rule as CSSStyleRule, 'style')
            const before = readDOMProperty(style, 'cssText')
            await embedBackground(style, baseURI, options)
            changed = changed || before !== readDOMProperty(style, 'cssText')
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
        copyDOMCollection(readDOMProperty(sheet, 'cssRules'))
          .map((rule) => readDOMProperty(rule, 'cssText'))
          .join('\n'),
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

const responsiveImages = new WeakMap<
  HTMLImageElement,
  { url: string; inputs: string }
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

export function rememberResponsiveImage(
  source: HTMLImageElement,
  copy: HTMLImageElement,
  isRoot?: boolean,
) {
  const sources = pictureSources(source)
  if (!sources) return
  if (!sources.length && !readDOMProperty(source, 'srcset')) return
  // The live image selects its candidate at the page's viewport and density.
  // Save that choice before the clone hooks run.
  const url = readDOMProperty(source, 'currentSrc')
  if (!url) return
  responsiveImages.set(copy, {
    url,
    inputs: responsiveInputs(copy, isRoot ? [] : sources),
  })
}

const pixelSize = /^\d+(?:\.\d+)?px$/

function hasFixedFillBox(image: HTMLImageElement) {
  const value = readDOMMethod(
    readDOMProperty(image, 'style'),
    'getPropertyValue',
  )
  const animation = value('animation-name')
  if (
    value('object-fit') !== 'fill' ||
    value('all') ||
    (animation && animation !== 'none') ||
    ['width', 'height'].some((name) => !pixelSize.test(value(name))) ||
    ['inline-size', 'block-size'].some((name) => {
      const size = value(name)
      return size && !pixelSize.test(size)
    })
  ) {
    return false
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
    return false
  }

  // In ordinary flow, the copied pixel width and height determine the box.
  // Other layouts can still use intrinsic sizes to distribute space.
  let parent = readDOMProperty(image, 'parentElement')
  while (parent) {
    const style = readDOMProperty(parent, 'style')
    const display = style && readDOMProperty(style, 'display')
    if (display !== 'contents')
      return ['block', 'inline', 'inline-block', 'flow-root'].includes(display)
    parent = readDOMProperty(parent, 'parentElement')
  }
  return true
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
  // An asynchronous recovery callback can restyle sibling images after their
  // resources were embedded, including changing object-fit.
  if (!root || options.onImageErrorHandler || !hasFixedFillBox(image)) return
  // The copy is inert. A stylesheet in the snapshot can override the copied
  // box or object-fit when the browser paints the SVG.
  context.hasStylesheets ??= Boolean(
    copyDOMCollection(
      readDOMMethod(
        root,
        'querySelectorAll',
      )('style, link[rel~="stylesheet" i]'),
    ).some((style) => !isUnchangedPseudoStyle(style)) ||
    getTask(options)?.getClonedStyles(root).text,
  )
  if (context.hasStylesheets) return
  const sources = pictureSources(image)
  // A filter or clone transform may change the resource inputs. Keep those
  // changes by using the ordinary embedding path for the transformed image.
  if (!sources || snapshot.inputs !== responsiveInputs(image, sources)) return
  return { url: snapshot.url, sources }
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
  const selection = image && selectedImage(image, options, context)
  let url = image
    ? selection?.url || readDOMProperty(image, 'src')
    : getSVGReference(clonedNode) || ''
  if (isSVGImage && !url) return
  if (!isDataUrl(url)) {
    try {
      url = new URL(url, readDOMProperty(clonedNode, 'baseURI')).href
    } catch {
      // Let the resource loader and image error handler recover invalid URLs.
    }
  }
  const dataURL = isDataUrl(url)
    ? url
    : await resourceToDataURL(url, getMimeType(url), options)
  if (image) {
    writeDOMProperty(image, 'loading', 'eager')
    writeDOMProperty(image, 'srcset', '')
    // The exported SVG has a different viewport. Keep its picture sources
    // from selecting a different resource when the original choice is frozen.
    selection?.sources.forEach((source) => {
      writeDOMProperty(source, 'srcset', '')
    })
    if (
      !readDocumentProperty(
        readDOMProperty(image, 'ownerDocument'),
        'defaultView',
      )
    ) {
      writeDOMProperty(image, 'decoding', 'sync')
      writeDOMProperty(image, 'crossOrigin', 'anonymous')
      writeDOMProperty(image, 'src', dataURL)
    }
  }
  try {
    await createImage(
      dataURL,
      options,
      image &&
        readDocumentProperty(
          readDOMProperty(image, 'ownerDocument'),
          'defaultView',
        )
        ? image
        : undefined,
    )
  } catch (error) {
    getTask(options)?.check()
    if (image) writeDOMProperty(image, 'src', '')
    if (options.onImageErrorHandler) {
      await options.onImageErrorHandler.call(clonedNode, new Event('error'))
      return
    }
    throw error
  }
  if (!image) {
    readDOMMethod(clonedNode, 'setAttribute')('href', dataURL)
    readDOMMethod(clonedNode, 'removeAttributeNS')(
      'http://www.w3.org/1999/xlink',
      'href',
    )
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

export async function embedImages<T extends HTMLElement>(
  clonedNode: T,
  options: Options,
) {
  await embedNode(clonedNode, options, { root: clonedNode })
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
