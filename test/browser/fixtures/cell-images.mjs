export async function checkCellImage({ createRenderer }, mode) {
  const table = document.createElement('table')
  table.style.cssText = 'border-collapse:collapse;background:white'
  table.innerHTML = '<tbody><tr><td style="padding:0"></td></tr></tbody>'
  const image = new Image()
  image.style.cssText = 'display:block;width:16px;height:16px'
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 16
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'blue'
  ctx.fillRect(0, 0, 16, 16)
  const fallback = canvas.toDataURL()
  ctx.fillStyle = 'lime'
  ctx.fillRect(0, 0, 16, 16)
  const url = URL.createObjectURL(
    await new Promise((resolve) => canvas.toBlob(resolve)),
  )
  const widthMode = mode.startsWith('width')
  const inline = mode === 'data' || (widthMode && mode !== 'width-blob')
  const selected = inline ? canvas.toDataURL() : url
  const requests = []
  const warnings = []
  const renderer = createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    resources: {
      resolve({ kind, url: address }) {
        requests.push([kind, address])
        if (mode === 'broken') return new Blob(['bad'], { type: 'image/png' })
      },
    },
    onClone({ root }) {
      const copy = root.querySelector('img')
      if (mode === 'width-edited') copy.sizes = '8px'
      if (mode === 'limited') copy.style.maxWidth = '100%'
      if (mode === 'edited') copy.srcset = fallback + ' 1x'
      if (mode === 'moved-in') root.querySelector('td').append(copy)
      if (mode === 'sibling') {
        const sibling = root.ownerDocument.createElement('img')
        sibling.style.display = 'none'
        sibling.src = fallback
        copy.after(sibling)
      }
      if (mode === 'moved') {
        const wrapper = root.ownerDocument.createElement('span')
        wrapper.style.display = 'contents'
        copy.replaceWith(wrapper)
        wrapper.append(copy)
      }
    },
    onEvent(event) {
      if (event.type === 'warning') warnings.push(event.diagnostic.fallback)
    },
    onImageErrorHandler: [
      'handler',
      'moved-in',
      'sibling',
      'revoked-handler',
    ].includes(mode)
      ? () => {
          throw new Error('Unexpected image error')
        }
      : undefined,
  })
  let capture
  try {
    const cell = table.querySelector('td')
    if (mode === 'moved-in') {
      const wrapper = cell.appendChild(document.createElement('span'))
      wrapper.style.display = 'contents'
      wrapper.append(image)
    } else cell.append(image)
    document.body.append(table)
    if (mode !== 'only' && mode !== 'width-only') {
      await new Promise((resolve, reject) => {
        image.onload = resolve
        image.onerror = reject
        image.src = fallback
      })
      await image.decode()
    }
    // decode() alone can still resolve for the old request in Firefox.
    await new Promise((resolve, reject) => {
      image.onload = () => {
        if (image.currentSrc === selected) resolve()
      }
      image.onerror = reject
      if (widthMode) {
        image.sizes =
          mode === 'width-density'
            ? '8px'
            : mode === 'width-mislabeled'
              ? '32px'
              : '16px'
        image.srcset =
          selected +
          (mode === 'width-list'
            ? ' 16w, ' + selected + ' 16w'
            : mode === 'width-higher' || mode === 'width-mislabeled'
              ? ' 32w'
              : ' 16w')
      } else image.srcset = selected + ' 1x'
    })
    await image.decode()
    if (!image.complete || image.currentSrc !== selected)
      throw new Error('No native selection')
    if (mode === 'width') {
      // A custom element can count accesses or throw on a redundant read.
      let reads = 0
      Object.defineProperty(image, 'src', {
        get() {
          if (++reads > 2) throw new Error('Unexpected fallback read')
          return fallback
        },
      })
    }
    const original = table.outerHTML
    if (mode.startsWith('revoked')) URL.revokeObjectURL(url)
    capture = await renderer.capture(table)
    if (original !== table.outerHTML) throw new Error('Changed table')
    table.remove()
    URL.revokeObjectURL(url)
    const svg = decodeURIComponent(await capture.toSvg())
    if (svg.includes(url)) throw new Error('Object URL was not embedded')
    const { width, height, data } = await capture.toImageData()
    if (width !== 16 || height !== 16)
      throw new Error('Unexpected cell dimensions')
    const failed = mode.startsWith('revoked') || mode === 'broken'
    const unchanged = [
      'moved',
      'moved-in',
      'sibling',
      'edited',
      'limited',
      'width-blob',
      'width-edited',
      'width-higher',
      'width-mislabeled',
      'width-density',
      'width-list',
    ].includes(mode)
    const rgba = failed || unchanged ? [0, 0, 255, 255] : [0, 255, 0, 255]
    if (mode === 'width-only' && !svg.includes(selected + ' 16w'))
      throw new Error('Changed an image without a fallback')
    if (data.some((value, i) => value !== rgba[i % 4]))
      throw new Error('Wrong cell image')
    if (
      inline || unchanged
        ? requests.length
        : requests.length !== 1 ||
          requests[0][0] !== 'image' ||
          requests[0][1] !== url
    )
      throw new Error('Unexpected cell request')
    if (warnings.join() !== (failed ? 'fallback-source' : ''))
      throw new Error('Wrong fallback')
    return true
  } finally {
    table.remove()
    URL.revokeObjectURL(url)
    capture?.dispose()
    renderer.dispose()
  }
}
