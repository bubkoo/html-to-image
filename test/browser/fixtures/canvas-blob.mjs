export async function checkBlobFallback(api) {
  const node = document.createElement('div')
  node.style.cssText =
    'width:64px;height:32px;background:linear-gradient(90deg,red 44%,blue 44%)'
  const proto = HTMLCanvasElement.prototype
  const original = Object.getOwnPropertyDescriptor(proto, 'toBlob')
  const options = { skipFonts: true, pixelRatio: 1 }
  const renderer = api.createRenderer(options)
  document.body.append(node)
  try {
    Object.defineProperty(proto, 'toBlob', {
      configurable: true,
      value: undefined,
    })
    const png = await api.toBlob(node, {
      ...options,
      type: 'image/unsupported',
    })
    const bytes = new Uint8Array(await png.arrayBuffer())
    const bitmap = await createImageBitmap(png)
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d')
    context.drawImage(bitmap, 0, 0)
    bitmap.close()

    const capture = await renderer.capture(node)
    const sameJpeg = async (quality) => {
      const jpeg = await capture.toBlob({ type: 'image/jpeg', quality })
      const url = await capture.toJpeg({ quality: quality ?? 1 })
      const expected = atob(url.split(',')[1])
      const actual = new Uint8Array(await jpeg.arrayBuffer())
      return (
        jpeg.type === 'image/jpeg' &&
        actual.length === expected.length &&
        actual.every((byte, i) => byte === expected.charCodeAt(i))
      )
    }
    return {
      type: png.type,
      signature: Array.from(bytes.slice(0, 8)),
      size: [canvas.width, canvas.height],
      left: Array.from(context.getImageData(4, 4, 1, 1).data),
      right: Array.from(context.getImageData(60, 4, 1, 1).data),
      defaultQuality: await sameJpeg(),
      zeroQuality: await sameJpeg(0),
    }
  } finally {
    if (original) Object.defineProperty(proto, 'toBlob', original)
    else delete proto.toBlob
    renderer.dispose()
    node.remove()
  }
}
