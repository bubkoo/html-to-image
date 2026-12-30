const xlink = 'http://www.w3.org/1999/xlink'

export async function checkSVGSiblingRecovery(api, mode) {
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 16
  const ctx = canvas.getContext('2d')
  const tile = (color) => {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 16, 16)
    return canvas.toDataURL()
  }
  const red = tile('red')
  const green = tile('lime')
  const blue = tile('blue')
  const blob = await fetch(red).then((response) => response.blob())
  const url = URL.createObjectURL(blob)
  const root = document.createElement('div')
  root.style.cssText = 'width:16px;height:16px'
  root.innerHTML =
    '<img style="display:none" src="data:image/png;base64,YnJva2Vu">' +
    '<svg width="16" height="16" style="display:block"><image width="16" height="16"/></svg>'
  const original = root.querySelector('image')
  if (mode === 'legacy') original.setAttributeNS(xlink, 'xlink:href', url)
  else original.setAttribute('href', url)
  if (mode === 'noop')
    root.insertAdjacentHTML(
      'beforeend',
      '<svg width="0" height="0"><image/></svg><math style="display:none"><image/></math>',
    )
  document.body.appendChild(root)
  const before = root.outerHTML
  let ready
  const started = new Promise((resolve) => {
    ready = resolve
  })
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  let requests = 0
  let calls = 0
  let copied
  let observer
  let updated
  try {
    const result = await api.toImageData(root, {
      pixelRatio: 1,
      skipFonts: true,
      onClone:
        mode === 'resolver'
          ? ({ root: copy }) => {
              copied = copy.querySelector('image')
            }
          : undefined,
      plugins:
        mode === 'plugin'
          ? [
              {
                name: 'saved image',
                transformClone({ root: copy }) {
                  copied = copy.querySelector('image')
                },
              },
            ]
          : undefined,
      resources: {
        async resolve(request) {
          if (request.url !== url) return undefined
          requests++
          ready()
          await gate
          if (copied) copied.setAttribute('href', blue)
          return blob
        },
      },
      async onImageErrorHandler() {
        calls++
        if (this.localName !== 'img') throw new Error('Unexpected image error')
        const sibling = this.parentNode.querySelector('image')
        this.remove()
        await started
        if (mode === 'inactive')
          sibling.setAttributeNS(xlink, 'xlink:href', green)
        if (mode === 'before' || mode === 'legacy')
          sibling.setAttribute('href', green)
        if (mode === 'broken' || mode === 'later' || mode === 'metadata') {
          // Retain the PNG structure but invalidate the IHDR width and CRC.
          const bytes = atob(green.split(',')[1])
          const invalid = bytes.slice(0, 16) + '\0\0\0\0' + bytes.slice(20)
          const broken = 'data:image/png;base64,' + btoa(invalid)
          sibling.setAttribute('href', broken)
          if (mode === 'later' || mode === 'metadata') {
            sibling.setAttributeNS(xlink, 'xlink:href', red)
            observer = new MutationObserver((records) => {
              observer.disconnect()
              // Change the image during validation, before a failed decode
              // can restore the original PNG.
              if (
                records[0].attributeNamespace === xlink &&
                sibling.getAttribute('href') === broken
              ) {
                if (mode === 'metadata') {
                  // The plain href still needs recovery. An unrelated attribute
                  // now appears first in qualified-name lookups.
                  sibling.removeAttributeNS(null, 'href')
                  sibling.setAttributeNS('urn:meta', 'href', 'keep')
                  sibling.setAttributeNS(null, 'href', broken)
                  updated = sibling
                } else {
                  sibling.setAttribute('href', blue)
                }
              }
            })
            observer.observe(sibling, { attributes: true })
          }
        }
        release()
      },
    })
    if (
      result.width !== 16 ||
      result.height !== 16 ||
      root.outerHTML !== before ||
      requests !== 1 ||
      calls !== 1
    )
      throw new Error('Unexpected sibling capture or source change')
    if (
      mode === 'metadata' &&
      updated?.getAttributeNS('urn:meta', 'href') !== 'keep'
    )
      throw new Error('The unrelated SVG metadata was overwritten')
    const expected =
      mode === 'before' || mode === 'legacy'
        ? [0, 255, 0, 255]
        : mode === 'later'
          ? [0, 0, 255, 255]
          : [255, 0, 0, 255]
    result.data.forEach((value, i) => {
      if (value !== expected[i % 4])
        throw new Error('Unexpected SVG image channel ' + i + ': ' + value)
    })
    return true
  } finally {
    release()
    observer?.disconnect()
    root.remove()
    URL.revokeObjectURL(url)
  }
}
