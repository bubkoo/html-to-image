function sprite(encoding, color) {
  const xml =
    '<svg xmlns="http://www.w3.org/2000/svg"><g id="icon"><title>雪😀</title>' +
    '<rect width="8" height="8" fill="' + color + '"/></g></svg>'
  const text = encoding === 'utf8' ? xml : '\ufeff' + xml
  if (encoding.startsWith('utf8')) return new TextEncoder().encode(text)

  const bytes = new DataView(new ArrayBuffer(2 * text.length))
  for (let i = 0; i < text.length; i++)
    bytes.setUint16(2 * i, text.charCodeAt(i), encoding === 'le')
  return bytes
}

export async function checkSVGDocumentEncoding(api) {
  const host = document.createElement('div')
  host.style.cssText = 'width:32px;height:8px'
  const encodings = ['le', 'be', 'utf8', 'utf8bom']
  const colors = ['lime', 'red', 'blue', 'white']
  const urls = encodings.map((name) => new URL('/' + name + '.svg', location.href).href)
  host.innerHTML =
    '<svg width="32" height="8" style="display:block">' +
    encodings.map((_, i) => '<use x="' + i * 8 + '"/>').join('') +
    '</svg>'
  document.body.appendChild(host)
  const seen = []
  const renderer = api.createRenderer({
    skipFonts: true,
    pixelRatio: 1,
    onClone: ({ root }) => {
      root.querySelectorAll('use').forEach((use, i) => {
        use.setAttribute('href', urls[i] + '#icon')
      })
    },
    resources: {
      resolve: ({ url }) => {
        const i = urls.indexOf(url)
        if (i < 0) throw new Error('Unexpected sprite URL')
        seen.push(url)
        return new Blob([sprite(encodings[i], colors[i])], { type: 'image/svg+xml' })
      },
    },
  })
  try {
    const captured = await renderer.capture(host)
    try {
      host.remove()
      const image = await captured.toImageData()
      if (image.width !== 32 || image.height !== 8)
        throw new Error('Unexpected SVG dimensions')
      const bands = [
        [0, 255, 0, 255],
        [255, 0, 0, 255],
        [0, 0, 255, 255],
        [255, 255, 255, 255],
      ]
      image.data.forEach((value, i) => {
        if (value !== bands[Math.floor(i / 32) % 4][i % 4])
          throw new Error('Unexpected sprite channel ' + i + ': ' + value)
      })
      const xml = decodeURIComponent((await captured.toSvg()).split(',')[1])
      if (urls.some((url) => xml.includes(url)) || xml.split('雪😀').length !== 5)
        throw new Error('Sprite not frozen with its original title')
      if (seen.length !== 4 || new Set(seen).size !== 4)
        throw new Error('Unexpected sprite requests')
      return true
    } finally {
      captured.dispose()
    }
  } finally {
    renderer.dispose()
    host.remove()
  }
}
