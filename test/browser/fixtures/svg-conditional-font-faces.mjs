export const conditionalSVGFontModes = [
  'plain',
  'active-media',
  'inactive-media',
  'inactive-supports',
  'inactive-sheet-media',
  'inactive-cloned-style-media',
]

const family = 'Conditional SVG Metrics'
const font = '/test/browser/fixtures/font-metrics.ttf'

function redPixels({ data }) {
  let count = 0
  for (let i = 0; i < data.length; i += 4) {
    if (
      data[i] === 255 &&
      data[i + 1] === 0 &&
      data[i + 2] === 0 &&
      data[i + 3] === 255
    )
      count += 1
  }
  return count
}

export async function checkConditionalSVGFontFace(api, mode, nativePNG) {
  const fontURL = (face) => `${font}?conditional=${mode}&face=${face}`
  const primary = document.createElement('style')
  primary.textContent = `@font-face{font-family:"${family}";src:url("${fontURL('primary')}")}`
  const clonedStyle = mode === 'inactive-cloned-style-media'
  const alternative = clonedStyle
    ? document.createElementNS('http://www.w3.org/2000/svg', 'style')
    : document.createElement('style')
  const alternateFace = `@font-face{font-family:"${family}";src:url("${fontURL('alternate')}");size-adjust:50%}`
  const active = mode === 'active-media'
  const offscreen = '(max-width: 1px)'
  if (active || mode === 'inactive-media') {
    alternative.textContent = `@media ${active ? '(min-width: 100px)' : offscreen}{${alternateFace}}`
  } else if (mode === 'inactive-supports') {
    alternative.textContent = `@supports (not-a-property: yes){${alternateFace}}`
  } else if (mode !== 'plain') {
    alternative.setAttribute('media', offscreen)
    alternative.textContent = alternateFace
  }
  document.head.append(primary)
  const host = document.createElement('div')
  // An identity filter paints the glyph offscreen so native LCD color fringes
  // do not affect the comparison with the canvas glyph.
  host.innerHTML = `<svg id="svg-conditional-font-source" xmlns="http://www.w3.org/2000/svg" width="20" height="20" style="display:block;background:white"><text x="0" y="16" font-size="20" fill="red" style="filter:opacity(1)" font-family="${family}">A</text></svg>`
  const root = host.firstElementChild
  if (clonedStyle) root.append(alternative)
  else document.head.append(alternative)
  document.body.append(host)
  const source = host.outerHTML
  const fontRequests = []
  try {
    await document.fonts.load(`20px "${family}"`, 'A')
    const photo = new Image()
    photo.src = 'data:image/png;base64,' + (await nativePNG(root.id))
    await photo.decode()
    const photograph = document.createElement('canvas')
    photograph.width = photo.naturalWidth
    photograph.height = photo.naturalHeight
    const context = photograph.getContext('2d')
    context.drawImage(photo, 0, 0)
    const native = context.getImageData(
      0,
      0,
      photograph.width,
      photograph.height,
    )
    const copy = await api.toCanvas(root, {
      pixelRatio: 1,
      resources: {
        resolve: ({ url, kind }) => {
          if (kind === 'font')
            fontRequests.push(new URL(url).searchParams.get('face'))
          return undefined
        },
      },
    })
    const automatic = copy
      .getContext('2d')
      .getImageData(0, 0, copy.width, copy.height)
    const samePixels =
      native.width === automatic.width &&
      native.height === automatic.height &&
      native.data.every((value, index) => value === automatic.data[index])
    const expected = active ? 64 : 256
    const requested = active ? 'alternate,primary' : 'primary'
    if (
      redPixels(native) !== expected ||
      !samePixels ||
      fontRequests.sort().join(',') !== requested ||
      source !== host.outerHTML
    )
      throw new Error(
        `${mode}: native ${redPixels(native)}, cloned ${redPixels(automatic)}, exact pixels ${samePixels}, requested ${fontRequests}, source unchanged ${source === host.outerHTML}`,
      )
  } finally {
    host.remove()
    primary.remove()
    alternative.remove()
  }
}
