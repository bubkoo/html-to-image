import {
  isNativeViewportCornerMasked,
  readViewportScreenshot,
} from './document-viewport-scroll.mjs'

export const viewportSize = { width: 240, height: 120 }
let frameSequence = 0

export function topLevelViewportMarkup(
  gutter,
  verticalOverflow,
  direction = 'rtl',
  hideScrollbars = false,
  bodyOverflow = false,
  horizontalOverflow = true,
  oppositeBodyDirection = false,
) {
  const bodyDirection = oppositeBodyDirection
    ? `direction: ${direction === 'ltr' ? 'rtl' : 'ltr'}; `
    : ''
  const contentWidth =
    horizontalOverflow || (oppositeBodyDirection && !verticalOverflow)
      ? 450
      : 184
  const contentHeight = verticalOverflow ? 320 : 75
  const markerTop = verticalOverflow ? 103 : 40
  // Reverse the inline layout direction so the root can reach the overflow.
  const mixedHorizontal = oppositeBodyDirection && horizontalOverflow
  const grid = gutter === 'stable both-edges'
  const flowStyle = mixedHorizontal
    ? grid
      ? `display:grid;grid-template-columns:${contentWidth}px;justify-content:unsafe end`
      : 'display:flex;flex-direction:row-reverse;justify-content:flex-start'
    : ''
  return `<!doctype html><html dir="${direction}"><meta charset="utf-8"><style>
    html { overflow: ${bodyOverflow ? 'visible' : 'auto'}; scrollbar-gutter: ${gutter}; ${hideScrollbars ? 'scrollbar-width: none;' : ''} }
    body { margin: 7px; background: #ddee88; ${bodyDirection}${bodyOverflow ? 'overflow: auto;' : ''} }
    ::-webkit-scrollbar { width: 10px; height: 8px; }
    ::-webkit-scrollbar-button { display: none; }
    ::-webkit-scrollbar-track { background: #f1f1f1; }
    ::-webkit-scrollbar-thumb { background: #888; }
    ::-webkit-scrollbar-corner { background: #94469f; }
  </style>
  ${flowStyle ? `<section style="${flowStyle}">` : ''}<main style="width:${contentWidth}px;height:${contentHeight}px;position:relative;background:#3a60a3${mixedHorizontal && !grid ? ';flex:none' : ''}">
    <div style="position:absolute;top:25px;width:${contentWidth}px;height:18px;background:#087a58"></div>
    <div style="position:absolute;top:0;${direction === 'rtl' ? 'right' : 'left'}:93px;width:20px;height:100%;background:#ccc300"></div>
    <div style="position:absolute;left:4px;bottom:7px;width:20px;height:8px;background:#ff00bb"></div>
    <div style="position:absolute;right:4px;bottom:7px;width:20px;height:8px;background:#00ffbb"></div>
  </main>${flowStyle ? '</section>' : ''}
  <div style="position:fixed;bottom:9px;left:7px;width:17px;height:11px;background:#046add"></div>
  <div style="position:fixed;bottom:9px;right:7px;width:17px;height:11px;background:#c23a04"></div>
  <div style="position:absolute;left:83px;top:${markerTop}px;width:11px;height:9px;background:#eb27cc"></div>`
}

export async function scrollTopLevelViewport(
  view,
  verticalOverflow,
  atInlineEnd = false,
  horizontalOverflow = true,
  horizontalOffset,
) {
  const root = view.document.documentElement
  const rtl = root.dir === 'rtl'
  const offsetX = atInlineEnd ? (rtl ? 0 : 100000) : rtl ? -45 : 45
  const scrollX = horizontalOverflow ? (horizontalOffset ?? offsetX) : 0
  const scrollY = verticalOverflow
    ? atInlineEnd
      ? root.scrollHeight - root.clientHeight
      : 55
    : 0
  view.scrollTo(scrollX, scrollY)
  await new Promise((resolve) =>
    view.requestAnimationFrame(() => view.requestAnimationFrame(resolve)),
  )
  if (
    view.top !== view ||
    view.innerWidth !== viewportSize.width ||
    view.innerHeight !== viewportSize.height ||
    (!horizontalOverflow && root.scrollWidth !== root.clientWidth) ||
    ((!atInlineEnd || horizontalOffset != null) &&
      (view.scrollX !== scrollX || view.scrollY !== scrollY))
  ) {
    throw new Error(
      'Expected the fixture to occupy and scroll a top-level viewport',
    )
  }
}

export async function compareTopLevelViewport(
  api,
  view,
  png,
  contentOnly = false,
  expectedCorner,
) {
  const source = view.document.documentElement
  const markup = source.outerHTML
  const position = [view.scrollX, view.scrollY]
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  try {
    const native = await readViewportScreenshot(png)
    const capture = await renderer.capture(source)
    const exported = await capture.toImageData()
    const size = [exported.width, exported.height]
    let differentChannels = null
    if (native.width === size[0] && native.height === size[1]) {
      differentChannels = 0
      const documentBox = source.getBoundingClientRect()
      const left =
        typeof contentOnly === 'number'
          ? contentOnly
          : contentOnly
            ? documentBox.left + view.scrollX
            : 0
      const right = contentOnly === false ? size[0] : left + documentBox.width
      const bottom = contentOnly === false ? size[1] : source.clientHeight
      const maskedNativeCorner =
        expectedCorner &&
        left === 0 &&
        isNativeViewportCornerMasked(native, exported, expectedCorner)
      for (let y = 0; y < bottom; y += 1)
        for (
          let i =
            (y * size[0] + left) * 4 + (y === 0 && maskedNativeCorner ? 4 : 0);
          i < (y * size[0] + right) * 4;
          i += 1
        )
          differentChannels += Number(native.data[i] !== exported.data[i])
    }
    return {
      size,
      differentChannels,
      sourceUnchanged:
        markup === source.outerHTML &&
        position[0] === view.scrollX &&
        position[1] === view.scrollY,
    }
  } finally {
    renderer.dispose()
  }
}

export async function checkUnoccupiedViewport(
  api,
  readNative,
  direction,
  gutter,
) {
  const frame = document.createElement('iframe')
  frame.id = 'unoccupied-viewport-' + ++frameSequence
  frame.style.cssText =
    'display:block;position:fixed;top:0;left:0;width:240px;height:120px;border:0'
  const loaded = new Promise((resolve) =>
    frame.addEventListener('load', resolve, { once: true }),
  )
  frame.srcdoc = topLevelViewportMarkup(gutter, true, direction, true)
  document.body.append(frame)
  try {
    await loaded
    const view = frame.contentWindow
    const source = view.document.documentElement
    const scrollX = direction === 'rtl' ? -45 : 45
    view.scrollTo(scrollX, 55)
    await new Promise((resolve) =>
      view.requestAnimationFrame(() => view.requestAnimationFrame(resolve)),
    )
    if (
      source.clientWidth !== viewportSize.width ||
      source.clientHeight !== viewportSize.height ||
      view.scrollX !== scrollX ||
      view.scrollY !== 55
    ) {
      throw Error('Expected a scrolled viewport with no scrollbar reservation')
    }
    const png = await readNative(frame.id)
    const result = await compareTopLevelViewport(
      api,
      view,
      png,
      false,
      direction === 'ltr' ? [58, 96, 163, 255] : undefined,
    )
    const { callbackSize, callbackPriority } = await checkViewportCloneOverride(
      api,
      source,
    )
    return { ...result, callbackSize, callbackPriority }
  } finally {
    frame.remove()
  }
}

export async function checkViewportCloneOverride(api, source) {
  const svg = await api.toSvg(source, {
    onCloneNode(node, clone) {
      if (node !== source) return
      clone.style.setProperty('width', '173px', 'important')
      clone.style.setProperty('height', '91px', 'important')
    },
  })
  const image = new DOMParser().parseFromString(
    decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
    'image/svg+xml',
  ).documentElement
  const copy = image.querySelector('html')
  return {
    callbackSize: [copy.style.width, copy.style.height],
    callbackPriority: copy.style.getPropertyPriority('width'),
    viewport: [image.getAttribute('width'), image.getAttribute('height')],
  }
}
