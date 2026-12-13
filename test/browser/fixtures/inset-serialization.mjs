import { maskBorder, setMaskBorder } from './mask-longhands.mjs'

export async function checkInsetSerialization(api, mode) {
  const source = document.createElement('div')
  source.style.cssText =
    'position:absolute;left:0;top:0;width:40px;height:40px;background:white'
  document.body.append(source)
  try {
    const withMask = mode === 'with-mask-border'
    if (withMask && !CSS.supports('-webkit-mask-box-image', maskBorder))
      throw new Error('Expected the native WebKit mask border')
    const before = source.outerHTML
    const image = await api.toImageData(source, {
      pixelRatio: 1,
      onClone: ({ root }) => {
        if (mode === 'with-reset') {
          root.style.cssText =
            'all:initial;position:absolute;top:0;right:auto;bottom:auto;left:0;width:40px;height:40px;background:white;inset-inline-start:0'
        }
        if (mode === 'logical-then-physical' || withMask)
          root.style.insetInlineStart = '4px'
        root.style.left = '8px'
        if (withMask) setMaskBorder(root.style)
      },
    })
    let differentChannels = 0
    for (let index = 0; index < image.data.length; index += 1) {
      const x = Math.floor(index / 4) % image.width
      const visible = x >= 8 && (!withMask || x < 28)
      if (image.data[index] !== (visible ? 255 : 0)) differentChannels += 1
    }
    return {
      dimensions: [image.width, image.height],
      differentChannels,
      sourceUnchanged: source.outerHTML === before,
    }
  } finally {
    source.remove()
  }
}
