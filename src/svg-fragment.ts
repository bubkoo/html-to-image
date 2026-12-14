import { readDocumentMethod } from './document.js'
import { readDOMMethod, writeDOMProperty } from './dom.js'
import type { Options } from './types.js'
import { createImage } from './util.js'

type FragmentEncoding = 'ascii' | 'isomorphic' | 'utf8' | 'raw'

export interface SVGFragmentDecoding {
  link?: FragmentEncoding
  paint?: FragmentEncoding
}

const controls: [string, string, FragmentEncoding][] = [
  ['k%E9', '#ff0000', 'ascii'],
  ['ké', '#00ff00', 'isomorphic'],
  ['k�', '#0000ff', 'utf8'],
  ['%6B%E9', '#000000', 'raw'],
]

export async function measureSVGFragmentDecoding(
  document: Document,
  options: Options,
): Promise<SVGFragmentDecoding> {
  const definitions = controls
    .map(
      ([id, fill]) =>
        `<rect id="link-${id}" width="1" height="1" fill="${fill}"/>` +
        `<pattern id="paint-${id}" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="${fill}"/></pattern>`,
    )
    .join('')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="1">' +
    `<defs>${definitions}</defs><use href="#link-%6B%E9"/>` +
    '<rect x="1" width="1" height="1" fill="url(#paint-%6B%E9)"/></svg>'
  try {
    const image = await createImage(
      'data:image/svg+xml,' + encodeURIComponent(svg),
      options,
    )
    const canvas = readDocumentMethod(document, 'createElement')('canvas')
    writeDOMProperty(canvas, 'width', 2)
    writeDOMProperty(canvas, 'height', 1)
    const context = readDOMMethod(canvas, 'getContext')('2d')
    if (!context) return {}
    readDOMMethod(context, 'drawImage')(image, 0, 0)
    const { data } = readDOMMethod(context, 'getImageData')(0, 0, 2, 1)
    const mode = (offset: number) => {
      if (data[offset + 3] !== 255) return undefined
      const color = data
        .slice(offset, offset + 3)
        .reduce((rgb, channel) => rgb * 256 + channel, 0)
      return controls.find(
        ([, hex]) => Number.parseInt(hex.slice(1), 16) === color,
      )?.[2]
    }
    return { link: mode(0), paint: mode(4) }
  } catch {
    // The renderer can still resolve unambiguous fragments if the probe fails.
    return {}
  }
}

export function decodeSVGFragment(
  fragment: string,
  authoredFragment?: string,
  encoding?: FragmentEncoding,
  charset = 'utf-8',
) {
  const unescape = (value: string, escapes: RegExp) =>
    value.replace(escapes, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    )
  if (authoredFragment !== undefined) {
    if (encoding === 'ascii')
      return unescape(authoredFragment, /%([0-7][\da-f])/gi)
    if (encoding === 'raw') return authoredFragment
  }
  if (encoding === 'utf8' || encoding === 'ascii') {
    const bytes = unescape(fragment, /%([\da-f]{2})/gi)
    return new TextDecoder(encoding === 'ascii' ? charset : 'utf-8', {
      ignoreBOM: true,
    }).decode(Uint8Array.from(bytes, (byte) => byte.charCodeAt(0)))
  }
  try {
    // A literal percent sign must survive while valid escapes decode once.
    return decodeURIComponent(fragment.replace(/%(?![\da-f]{2})/gi, '%25'))
  } catch {
    if (encoding === 'isomorphic') return unescape(fragment, /%([\da-f]{2})/gi)
    return undefined
  }
}

export function encodeLocalSVGFragment(
  id: string,
  escaped: string,
  encoding: FragmentEncoding | undefined,
) {
  if (encoding === 'raw') return id
  if (encoding !== 'ascii') return escaped
  // A fragment-only URL in an ASCII-decoding engine needs literal Unicode.
  return Array.from(id, (character) =>
    character.charCodeAt(0) < 128 ? encodeURIComponent(character) : character,
  ).join('')
}
