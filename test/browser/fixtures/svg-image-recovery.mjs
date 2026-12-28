import { autoScaleDownPng } from './auto-scale-down-png.mjs'
import { createResourceFixture } from './resource-policy.mjs'

async function checkImage(api, legacy, allowed) {
  const session = await createResourceFixture()
  const root = document.createElement('div')
  try {
    const url = new URL(session.base + 'auto-scale-down.png', location.href)
    url.port = String(Number(location.port) + 1)
    url.searchParams.set('cors', allowed ? 'allow' : 'deny')

    const name = legacy ? 'xlink:href' : 'href'
    root.style.cssText = 'width:41px;height:73px'
    root.innerHTML =
      '<svg width="41" height="73" style="display:block"><image width="41" height="73"/></svg>'
    const original = root.querySelector('image')
    const loaded = new Promise((resolve, reject) => {
      original.addEventListener('load', resolve, { once: true })
      original.addEventListener(
        'error',
        () => reject(new Error('The source must display the image')),
        { once: true },
      )
    })
    if (legacy)
      original.setAttributeNS('http://www.w3.org/1999/xlink', name, url.href)
    else original.setAttribute(name, url.href)
    document.body.append(root)
    await loaded
    const before = root.outerHTML
    const initial = await session.stats()
    if (!initial.length || initial.some((row) => row.status !== 200))
      throw new Error('Expected a successful source load')

    const canvas = document.createElement('canvas')
    canvas.width = 41
    canvas.height = 73
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'lime'
    ctx.fillRect(0, 0, 41, 73)
    const fallback = canvas.toDataURL()
    const warnings = []
    let callbacks = 0
    const png = await api.toPng(root, {
      pixelRatio: 1,
      skipFonts: true,
      onEvent(event) {
        if (event.type === 'warning') warnings.push(event.diagnostic)
      },
      async onImageErrorHandler() {
        callbacks++
        if (
          this === original ||
          this.localName !== 'image' ||
          this.getAttribute('href') !== url.href
        )
          throw new Error('Expected the failed SVG image copy')
        await Promise.resolve()
        this.setAttribute('href', fallback)
      },
    })
    if (root.outerHTML !== before) throw new Error('Changed the source image')
    const requests = (await session.stats()).slice(initial.length)
    if (
      requests.length !== 1 ||
      requests[0].status !== 200 ||
      requests[0].corsAllowed !== allowed
    )
      throw new Error(
        'Unexpected capture requests: ' + JSON.stringify(requests),
      )
    if (
      callbacks !== (allowed ? 0 : 1) ||
      warnings.length !== callbacks ||
      warnings.some(
        (w) => w.reason !== 'network' || w.fallback !== 'image-error-handler',
      )
    )
      throw new Error('Unexpected image recovery: ' + JSON.stringify(warnings))
    root.remove()
    const decoded = new Image()
    decoded.src = png
    await decoded.decode()
    if (decoded.naturalWidth !== 41 || decoded.naturalHeight !== 73)
      throw new Error('Unexpected export size')
    ctx.clearRect(0, 0, 41, 73)
    ctx.drawImage(decoded, 0, 0)
    const pixels = ctx.getImageData(0, 0, 41, 73).data
    const reference = new Image()
    reference.src = allowed ? autoScaleDownPng : fallback
    await reference.decode()
    ctx.clearRect(0, 0, 41, 73)
    ctx.drawImage(reference, 0, 0)
    const expected = ctx.getImageData(0, 0, 41, 73).data
    if (!pixels.every((value, i) => value === expected[i]))
      throw new Error('Wrong pixels for ' + name + ' with ' + url.search)
  } finally {
    root.remove()
    await session.cleanup()
  }
}

export async function checkSVGImageRecovery(api) {
  await checkImage(api, false, true)
  await checkImage(api, true, true)
  await checkImage(api, false, false)
  await checkImage(api, true, false)
  return true
}
