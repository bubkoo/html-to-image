export async function checkQuotedClip(api) {
  const scene = document.createElement('div')
  scene.style.cssText = 'width:40px;height:40px;background:green'
  scene.innerHTML =
    '<svg width="40" height="40"><defs><clipPath id="package(1)"><rect width="20" height="40"/></clipPath></defs><rect data-paint="" width="40" height="40" fill="red"/></svg>'
  const rect = scene.querySelector('[data-paint]')
  const url = new URL(document.URL)
  url.hash = 'package(1)'
  const original = `url("${url.href}")`
  rect.setAttribute('clip-path', original)
  document.body.append(scene)
  try {
    const options = {
      includeStyleProperties: [
        'width',
        'height',
        'background-color',
        'display',
      ],
      skipFonts: true,
      pixelRatio: 1,
    }
    const svg = await fetch(await api.toSvg(scene, options)).then((response) =>
      response.text(),
    )
    const clone = new DOMParser()
      .parseFromString(svg, 'image/svg+xml')
      .querySelector('[data-paint]')
    const png = new Image()
    png.src = await api.toPng(scene, options)
    await png.decode()
    const canvas = document.createElement('canvas')
    canvas.width = png.naturalWidth
    canvas.height = png.naturalHeight
    const context = canvas.getContext('2d')
    context.drawImage(png, 0, 0)
    return {
      reference: clone.getAttribute('clip-path'),
      unchanged: rect.getAttribute('clip-path') === original,
      size: [canvas.width, canvas.height],
      inside: Array.from(context.getImageData(10, 20, 1, 1).data),
      outside: Array.from(context.getImageData(30, 20, 1, 1).data),
    }
  } finally {
    scene.remove()
  }
}
