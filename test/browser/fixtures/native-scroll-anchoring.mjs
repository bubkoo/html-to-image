import { createNativeScrollScene } from './native-scroll.mjs'

export async function checkNativeScrollAnchoring(
  api,
  readNative,
  hook,
  priority = '',
) {
  const { root, panel } = await createNativeScrollScene('visible-text')
  panel.style.setProperty('overflow-anchor', 'auto', 'important')
  panel.scrollLeft = 40
  panel.scrollTop = 47
  await new Promise((resolve) => requestAnimationFrame(resolve))
  const source = root.outerHTML
  const sourceOffset = [panel.scrollLeft, panel.scrollTop]
  if (sourceOffset.join() !== '40,47')
    throw new Error('Font scroll oracle did not retain its requested offset')
  const override = (copy) =>
    copy.style.setProperty('overflow-anchor', 'auto', priority)
  const renderer = api.createRenderer({
    pixelRatio: 1,
    ...(hook === 'node'
      ? {
          onCloneNode: (original, copy) => {
            if (original === panel) override(copy)
          },
        }
      : hook === 'tree'
        ? {
            onClone: ({ root: copy }) => {
              override(copy.querySelector('#' + panel.id))
            },
          }
        : {}),
  })
  let capture
  try {
    const native = hook ? undefined : await readNative(root.id)
    capture = await renderer.capture(root)
    // The first raster is the regression: replaying a URL can hide font-load
    // scroll anchoring. Compare exact solid glyph coordinates independently
    // of the original full-RGBA oracle, which remains strict and unchanged.
    const actual = hook ? undefined : await capture.toImageData()
    const colors = [
      [255, 0, 0, 255],
      [0, 0, 255, 255],
      [0, 128, 0, 255],
    ]
    const positions = (image) =>
      colors.map((color) => {
        const points = []
        for (let index = 0; index < image.data.length; index += 4)
          if (
            color.every((channel, axis) => image.data[index + axis] === channel)
          )
            points.push(index / 4)
        if (!points.length)
          throw new Error('Visible native glyph color missing')
        return points
      })
    const svg = decodeURIComponent(
      (await capture.toSvg()).split(',').slice(1).join(','),
    )
    const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
    const copy = parsed.getElementById(panel.id)
    // Evaluate the final SVG's actual cascade, including private snap rules.
    // Reading only inline declarations would miss an !important override.
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden'
    const mounted = document.importNode(parsed.documentElement, true)
    host.append(mounted)
    document.body.append(host)
    let computedAnchor
    try {
      computedAnchor = getComputedStyle(
        mounted.querySelector('#' + panel.id),
      ).getPropertyValue('overflow-anchor')
    } finally {
      host.remove()
    }
    return {
      sourceUnchanged:
        root.outerHTML === source &&
        sourceOffset.join() === [panel.scrollLeft, panel.scrollTop].join(),
      sourceOffset,
      nativePositions: native ? positions(native) : undefined,
      capturedPositions: actual ? positions(actual) : undefined,
      anchor: copy.style.getPropertyValue('overflow-anchor'),
      priority: copy.style.getPropertyPriority('overflow-anchor'),
      computedAnchor,
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
}
