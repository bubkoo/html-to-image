let sequence = 0

export const contentVisibilityContractCases = [
  'comments-strings-list',
  'link-fallback',
  'visibility-variable-fallback',
  'containment-variable-fallback',
  'style-observer-fallback',
  'pseudo-fallback',
]

function createScene() {
  const viewport = document.createElement('div')
  viewport.style.cssText =
    'position:fixed;left:32px;top:32px;width:160px;height:80px;overflow:hidden;background:white;z-index:2147483647'
  const root = document.createElement('div')
  root.id = 'visibility-contract-' + ++sequence
  root.setAttribute('data-cv-contract', 'a,b')
  root.style.cssText =
    'display:block;width:160px;height:80px;margin:0;padding:0;border:0;background:red;content-visibility:auto'
  const child = document.createElement('section')
  child.id = root.id + '-child'
  child.setAttribute('data-cv-contract', 'a,b')
  child.style.cssText =
    'display:block;width:160px;height:40px;margin:24px 0 0;padding:0;border:0;background:blue;content-visibility:auto'
  child.innerHTML =
    '<div style="width:160px;height:40px;background:blue"></div>'
  root.append(child)
  const tail = document.createElement('div')
  tail.style.cssText = 'width:160px;height:40px;background:red'
  root.append(tail)
  viewport.append(root)
  document.body.append(viewport)
  return { viewport, root, child }
}

const properties = (node) =>
  ['content-visibility', 'contain'].map((name) => [
    name,
    node.style.getPropertyValue(name),
    node.style.getPropertyPriority(name),
  ])

function png(image) {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d').putImageData(image, 0, 0)
  return canvas.toDataURL().split(',')[1]
}

export async function checkContentVisibilityContract(
  api,
  kind,
  readNative,
  record,
) {
  const { viewport, root, child } = createScene()
  const sourceBefore = viewport.outerHTML
  const uri =
    'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E'
  const untouched = `--quoted-witness:"@layer { all:var(--x); } [style]";--uri-witness:url("${uri}");/* @ { } [style] */`
  let literalSheet, expectedSheet, expectedLink
  let atHook, visibilityAtHook
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    onClone({ root: copy }) {
      visibilityAtHook = copy.style.contentVisibility
      const style = copy.ownerDocument.createElement('style')
      literalSheet = `#${copy.id},[data-cv-contract="a,b"]{content-visibility:auto!important;contain:none!important;${untouched}}`
      style.textContent = literalSheet
      copy.append(style)
      if (kind === 'link-fallback') {
        const link = copy.ownerDocument.createElement('link')
        link.rel = 'stylesheet extra'
        link.href = 'data:text/css,%3Aroot%7B--author-link%3A1%7D'
        expectedLink = {
          href: link.getAttribute('href'),
          rel: link.getAttribute('rel'),
        }
        copy.append(link)
      }
      if (kind === 'visibility-variable-fallback') {
        copy.style.setProperty('--author-mode', 'auto')
        copy.style.setProperty(
          'content-visibility',
          'var(--author-mode)',
          'important',
        )
      }
      if (kind === 'containment-variable-fallback') {
        copy.style.setProperty('--author-contain', 'none')
        copy.style.setProperty('contain', 'var(--author-contain)', 'important')
      }
      if (kind === 'style-observer-fallback')
        style.textContent += '[style]{--author-observation:1}'
      if (kind === 'pseudo-fallback')
        style.textContent += `#${copy.id}::before{content-visibility:auto}`
      expectedSheet = style.textContent
      atHook = [copy, copy.querySelector('section')].map((node) => ({
        id: node.id,
        properties: properties(node),
      }))
    },
  })
  let capture
  try {
    const native = await readNative(root.id)
    const sourceActive = [root, child].every((node) =>
      node.firstElementChild.checkVisibility({ contentVisibilityAuto: true }),
    )
    capture = await renderer.capture(root)
    const svg = decodeURIComponent((await capture.toSvg()).split(',')[1])
    const xml = new DOMParser().parseFromString(svg, 'image/svg+xml')
    const actual = await capture.toImageData()
    if (actual.width !== native.width || actual.height !== native.height)
      throw new Error('Visibility contract dimensions differ')
    let differentChannels = 0
    let alphaDifferentPixels = 0
    for (let i = 0; i < actual.data.length; i += 4) {
      const alpha = actual.data[i + 3]
      if (alpha !== 255) alphaDifferentPixels += 1
      for (let c = 0; c < 3; c += 1) {
        const opaque = Math.round(
          (actual.data[i + c] * alpha + 255 * (255 - alpha)) / 255,
        )
        if (opaque !== native.data[i + c]) differentChannels += 1
      }
    }
    const styles = Array.from(xml.querySelectorAll('style')).map(
      (node) => node.textContent,
    )
    const result = {
      kind,
      sourceActive,
      sourceUnchanged: viewport.outerHTML === sourceBefore,
      visibilityAtHook,
      differentChannels,
      alphaDifferentPixels,
      privateCascade: svg.includes('--hti-cv-'),
      unrelatedBytesPreserved: styles.some((text) => text.includes(untouched)),
      userSheetPreserved: styles.includes(expectedSheet),
      allTargetDeclarationsPreserved: atHook.every(
        (item) =>
          JSON.stringify(properties(xml.querySelector('#' + item.id))) ===
          JSON.stringify(item.properties),
      ),
      linkPreserved:
        !expectedLink ||
        Array.from(xml.querySelectorAll('link')).some(
          (node) =>
            node.getAttribute('href') === expectedLink.href &&
            node.getAttribute('rel') === expectedLink.rel,
        ),
    }
    await record({
      ...result,
      native: png(native),
      capture: png(actual),
      sourceHTML: sourceBefore,
      authoredCSS: expectedSheet,
      frozenSVG: svg,
    })
    return result
  } finally {
    capture?.dispose()
    renderer.dispose()
    viewport.remove()
  }
}
