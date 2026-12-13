import { serializeMaskRules } from './style-serialization.js'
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

interface EmbedContext {
  parserDocument?: Document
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
        serializeMaskRules(readDOMProperty(sheet, 'cssRules')),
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

async function embedImageNode<T extends HTMLElement | SVGImageElement>(
  clonedNode: T,
  options: Options,
) {
  const isImageElement = isInstanceOfElement(clonedNode, HTMLImageElement)
  const isSVGImage =
    isInstanceOfElement(clonedNode, SVGImageElement) ||
    (readDOMProperty(clonedNode, 'namespaceURI') === svgNamespace &&
      readDOMProperty(clonedNode, 'localName') === 'feImage')
  if (!isImageElement && !isSVGImage) return
  let url = isImageElement
    ? readDOMProperty(clonedNode, 'src')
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
  if (isImageElement) {
    const image = clonedNode as HTMLImageElement
    writeDOMProperty(image, 'loading', 'eager')
    writeDOMProperty(image, 'srcset', '')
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
      isImageElement &&
        readDocumentProperty(
          readDOMProperty(clonedNode, 'ownerDocument'),
          'defaultView',
        )
        ? (clonedNode as HTMLImageElement)
        : undefined,
    )
  } catch (error) {
    getTask(options)?.check()
    if (isImageElement)
      writeDOMProperty(clonedNode as HTMLImageElement, 'src', '')
    if (options.onImageErrorHandler) {
      await options.onImageErrorHandler.call(clonedNode, new Event('error'))
      return
    }
    throw error
  }
  if (!isImageElement) {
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
    await embedImageNode(clonedNode, options)
    await embedStyleRules(clonedNode, options, context)
    await embedChildren(clonedNode, options, context)
  }
}

export async function embedImages<T extends HTMLElement>(
  clonedNode: T,
  options: Options,
) {
  await embedNode(clonedNode, options, {})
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
