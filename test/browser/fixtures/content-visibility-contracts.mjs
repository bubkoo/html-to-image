let sequence = 0
const uri =
  'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E'
const untouched = `--quoted-witness:"@layer { all:var(--x); } [style]";--uri-witness:url("${uri}");/* @ { } [style] */`
const isCascade = (kind) =>
  kind === 'cascade-class-content' || kind === 'cascade-color-only-rule'
const colorRule = (root) => `#${root.id}.after{background-color:lime!important}`
const resetStyle =
  'all:initial!important;display:block!important;width:160px!important;height:80px!important;margin:0!important;padding:0!important;border:0!important;background:lime!important'

export const contentVisibilityContractCases = [
  'comments-strings-list',
  'link-fallback',
  'visibility-variable-fallback',
  'containment-variable-fallback',
  'style-observer-fallback',
  'pseudo-fallback',
  'cascade-class-content',
  'style-media-fallback',
  'style-type-fallback',
  'style-inherit-fallback',
  'callback-all-reset',
  'callback-replace-subtree',
  'cascade-color-only-rule',
]

function createScene(kind) {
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
  if (kind === 'style-inherit-fallback' || kind === 'callback-all-reset')
    child.style.contentVisibility = 'visible'
  child.innerHTML =
    '<div style="width:160px;height:40px;background:blue"></div>'
  root.append(child)
  const tail = document.createElement('div')
  tail.style.cssText = 'width:160px;height:40px;background:red'
  root.append(tail)
  if (kind === 'callback-replace-subtree') {
    root.style.contentVisibility = 'visible'
    root.style.display = 'flow-root'
  }
  if (isCascade(kind)) {
    root.className = 'before'
    root.style.position = 'relative'
    const witness = document.createElement('aside')
    witness.id = root.id + '-witness'
    witness.setAttribute('data-cv-witness', '')
    witness.style.cssText =
      'position:absolute;left:80px;top:0;width:40px;height:80px;background:lime;content-visibility:visible'
    witness.innerHTML =
      '<div style="width:80px;height:8px;background:blue"></div>'
    const style = document.createElement('style')
    style.textContent =
      `:is(#${root.id}.after,#${root.id}.unused),:where(#${root.id}.after){content-visibility:auto!important}` +
      `#${root.id}.after,#${root.id}>[data-cv-witness]{contain:content!important;${untouched}}`
    if (kind === 'cascade-color-only-rule') style.textContent += colorRule(root)
    root.append(witness, style)
  }
  viewport.append(root)
  document.body.append(viewport)
  return { viewport, root, child }
}

function replaceSubtree(root) {
  const replacement = root.ownerDocument.createElement('div')
  replacement.id = root.id + '-replacement'
  replacement.style.cssText =
    'width:160px;height:80px;background:lime;content-visibility:visible'
  root.replaceChildren(replacement)
}

function activateCascade(root) {
  root.style.removeProperty('content-visibility')
  root.style.removeProperty('contain')
  root.classList.replace('before', 'after')
  // This non-target must now obtain paint containment from the shared rule,
  // rather than from an already-copied computed inline declaration.
  root.querySelector('[data-cv-witness]').style.removeProperty('contain')
}

function literalCSS(root, kind) {
  const selector =
    kind === 'style-inherit-fallback' || kind === 'callback-all-reset'
      ? `#${root.id}`
      : `#${root.id},[data-cv-contract="a,b"]`
  const competingReset =
    kind === 'callback-all-reset' ? 'opacity:.25!important;' : ''
  return `${selector}{content-visibility:auto!important;contain:none!important;${competingReset}${untouched}}`
}

const properties = (node) =>
  ['content-visibility', 'contain'].map((name) => [
    name,
    node.style.getPropertyValue(name),
    node.style.getPropertyPriority(name),
  ])

function authorResetXML() {
  // Native CSSOM may expand `all` when later longhands override it. Compare
  // with an independent author-to-XML roundtrip, rather than its HTML getters.
  const author = document.createElement('div')
  author.style.cssText = resetStyle
  return new DOMParser()
    .parseFromString(
      '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject>' +
        new XMLSerializer().serializeToString(author) +
        '</foreignObject></svg>',
      'image/svg+xml',
    )
    .querySelector('div')
}

const resetDeclarations = (node) =>
  ['content-visibility', 'contain', 'opacity', 'background-color'].map(
    (name) => [
      name,
      node.style.getPropertyValue(name),
      node.style.getPropertyPriority(name),
    ],
  )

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
  const { viewport, root, child } = createScene(kind)
  const sourceBefore = viewport.outerHTML
  let expectedSheet, expectedLink, expectedMetadata
  let atHook, visibilityAtHook, nonTargetAtHook
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    onClone({ root: copy }) {
      visibilityAtHook = copy.style.contentVisibility
      if (kind === 'callback-replace-subtree') {
        replaceSubtree(copy)
        atHook = [copy, copy.firstElementChild].map((node) => ({
          id: node.id,
          properties: properties(node),
        }))
        return
      }
      if (isCascade(kind)) {
        activateCascade(copy)
        expectedSheet = copy.querySelector('style').textContent
        atHook = [copy, copy.querySelector('section')].map((node) => ({
          id: node.id,
          properties: properties(node),
        }))
        nonTargetAtHook = properties(copy.querySelector('[data-cv-witness]'))
        return
      }
      const style = copy.ownerDocument.createElement('style')
      style.textContent = literalCSS(copy, kind)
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
      if (kind === 'style-media-fallback') style.media = 'not all'
      if (kind === 'style-type-fallback') style.type = 'text/plain'
      if (kind === 'style-inherit-fallback')
        style.textContent += `#${copy.id}{content-visibility:inherit!important}`
      if (kind === 'callback-all-reset') copy.style.cssText = resetStyle
      expectedSheet = style.textContent
      if (kind === 'style-media-fallback' || kind === 'style-type-fallback')
        expectedMetadata = [
          style.getAttribute('media'),
          style.getAttribute('type'),
        ]
      atHook = [copy, copy.querySelector('section')].map((node) => ({
        id: node.id,
        properties:
          kind === 'callback-all-reset' && node === copy
            ? properties(authorResetXML())
            : properties(node),
      }))
    },
  })
  let capture, expected
  try {
    let native = await readNative(root.id)
    const sourceActive = [root, child].every((node) =>
      node.firstElementChild.checkVisibility({ contentVisibilityAuto: true }),
    )
    capture = await renderer.capture(root)
    const svg = decodeURIComponent((await capture.toSvg()).split(',')[1])
    const xml = new DOMParser().parseFromString(svg, 'image/svg+xml')
    const actual = await capture.toImageData()
    let nativeTopInset = 0
    let nativeFinalVisibility, nativeFinalContainment, nativeWitnessContainment
    let nativeFinalBackground, nativeFinalOpacity
    if (
      isCascade(kind) ||
      kind === 'style-inherit-fallback' ||
      kind === 'callback-all-reset' ||
      kind === 'callback-replace-subtree'
    ) {
      // The oracle is a real, separately authored final DOM state. It never
      // receives the library's SVG/private declarations or computed rewrite.
      expected = createScene(kind)
      expected.viewport.id = expected.root.id + '-viewport'
      if (isCascade(kind)) activateCascade(expected.root)
      else if (kind === 'callback-replace-subtree')
        replaceSubtree(expected.root)
      else {
        const style = expected.root.ownerDocument.createElement('style')
        style.textContent =
          literalCSS(expected.root, kind) +
          (kind === 'style-inherit-fallback'
            ? `#${expected.root.id}{content-visibility:inherit!important}`
            : '')
        expected.root.append(style)
        if (kind === 'callback-all-reset')
          expected.root.style.cssText = resetStyle
      }
      native = await readNative(expected.viewport.id)
      nativeTopInset = Math.max(
        0,
        Math.round(
          expected.root.getBoundingClientRect().top -
            expected.viewport.getBoundingClientRect().top,
        ),
      )
      const nativeStyle = getComputedStyle(expected.root)
      nativeFinalVisibility = nativeStyle.contentVisibility
      nativeFinalContainment = nativeStyle.contain
      nativeFinalBackground = nativeStyle.backgroundColor
      nativeFinalOpacity = nativeStyle.opacity
      const witness = expected.root.querySelector('[data-cv-witness]')
      if (witness) nativeWitnessContainment = getComputedStyle(witness).contain
    }
    if (actual.width !== native.width || actual.height !== native.height)
      throw new Error('Visibility contract dimensions differ')
    let differentChannels = 0
    let alphaDifferentPixels = 0
    for (let i = 0; i < actual.data.length; i += 4) {
      const alpha = actual.data[i + 3]
      const y = Math.floor(i / 4 / actual.width)
      if (alpha !== (y < nativeTopInset ? 0 : 255)) alphaDifferentPixels += 1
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
      nativeTopInset,
      nativeFinalVisibility,
      nativeFinalContainment,
      nativeWitnessContainment,
      nativeFinalBackground,
      nativeFinalOpacity,
      privateCascade: svg.includes('--hti-cv-'),
      unrelatedBytesPreserved:
        kind === 'callback-replace-subtree' ||
        styles.some((text) => text.includes(untouched)),
      userSheetPreserved:
        expectedSheet == null
          ? styles.length === 0
          : styles.includes(expectedSheet),
      unrelatedColorRulePreserved:
        kind !== 'cascade-color-only-rule' ||
        styles.some((text) => text.includes(colorRule(root))),
      resetPriorityPreserved:
        kind !== 'callback-all-reset' ||
        JSON.stringify(resetDeclarations(xml.querySelector('#' + root.id))) ===
          JSON.stringify(resetDeclarations(authorResetXML())),
      replacedSubtreePreserved:
        kind !== 'callback-replace-subtree' ||
        (!xml.querySelector('#' + child.id) &&
          xml.querySelector('#' + root.id + '-replacement')?.style
            .backgroundColor === 'lime'),
      sheetMetadataPreserved:
        !expectedMetadata ||
        Array.from(xml.querySelectorAll('style')).some(
          (node) =>
            node.textContent === expectedSheet &&
            JSON.stringify([
              node.getAttribute('media'),
              node.getAttribute('type'),
            ]) === JSON.stringify(expectedMetadata),
        ),
      nonTargetDeclarationsPreserved:
        !nonTargetAtHook ||
        JSON.stringify(properties(xml.querySelector('[data-cv-witness]'))) ===
          JSON.stringify(nonTargetAtHook),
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
    expected?.viewport.remove()
    viewport.remove()
  }
}
