let sequence = 0

const width = 240
const height = 120
const background = 'rgb(221, 238, 136)'
const scrollbar = `
  ::-webkit-scrollbar { width: 10px; height: 8px; }
  ::-webkit-scrollbar-track { background: #f1f1f1; }
  ::-webkit-scrollbar-thumb { background: #888; }
`
const bodyContent = `
  <main style="height:320px">
    <div style="height:50px;background:blue"></div>
    <div style="height:20px;background:green"></div>
  </main>
  <div style="position:fixed;top:7px;right:9px;width:17px;height:11px;background:orange"></div>
`

const row = `
  <main style="width:450px;height:105px;display:flex">
    <div style="width:58px;flex:none;background:blue"></div>
    <div style="width:100px;flex:none;background:green"></div>
    <div style="width:292px;flex:none;background:yellow"></div>
  </main>
`

const grid = `
  <main style="width:450px;height:320px;position:relative;background:#3a60a3">
    <div style="position:absolute;top:68px;left:0;width:450px;height:35px;background:#087a58"></div>
    <div style="position:absolute;top:0;left:93px;width:20px;height:320px;background:#ccc300"></div>
  </main>
  <div style="position:fixed;bottom:9px;right:7px;width:17px;height:11px;background:#c23a04"></div>
`

export function isNativeViewportCornerMasked(native, exported, corner) {
  // The Linux WebKit 27.2 viewport screenshot can darken its first pixel.
  // Ignore that native screenshot correction only when the exported pixel is
  // exactly the authored opaque color and the native bytes match its mask.
  return (
    navigator.platform.startsWith('Linux') &&
    /Version\/27\.2\s+Safari\//.test(navigator.userAgent) &&
    corner.every(
      (value, channel) =>
        exported.data[channel] === value &&
        native.data[channel] ===
          (channel === 3 ? value : Math.floor((value * 217) / 255)),
    )
  )
}

function compareContent(
  native,
  exported,
  contentWidth,
  contentHeight,
  corner,
  contentStart,
) {
  const maskedNativeCorner =
    contentStart === 0 && isNativeViewportCornerMasked(native, exported, corner)
  let differentChannels = 0
  for (let y = 0; y < contentHeight; y++) {
    const row = (y * width + contentStart) * 4
    const start = y === 0 && maskedNativeCorner ? row + 4 : row
    for (let i = start; i < row + contentWidth * 4; i++) {
      if (native.data[i] !== exported.data[i]) differentChannels++
    }
  }
  return differentChannels
}

function pixel(data, x, y) {
  const start = (y * data.width + x) * 4
  return Array.from(data.data.slice(start, start + 4))
}

async function readViewportScrollWidth(capture) {
  const url = await capture.toSvg()
  const markup = decodeURIComponent(url.slice(url.indexOf(',') + 1))
  const xml = new DOMParser().parseFromString(markup, 'image/svg+xml')
  const svg = document.importNode(xml.documentElement, true)
  svg.style.cssText = 'position:fixed;left:-10000px;top:0'
  document.body.append(svg)
  try {
    return svg.querySelector('foreignObject').firstElementChild.scrollWidth
  } finally {
    svg.remove()
  }
}

async function captureStyles(renderer, node, options) {
  const capture = await renderer.capture(node, options)
  try {
    const url = await capture.toSvg()
    const svg = decodeURIComponent(url.slice(url.indexOf(',') + 1))
    const xml = new DOMParser().parseFromString(svg, 'image/svg+xml')
    const root = xml.getElementsByTagName('foreignObject')[0].firstElementChild
    const body = root.querySelector('body')
    return {
      size: [
        Number(xml.documentElement.getAttribute('width')),
        Number(xml.documentElement.getAttribute('height')),
      ],
      rootTag: root.localName,
      overflowX: root.style.overflowX,
      overflowY: root.style.overflowY,
      overflowPriority: root.style.getPropertyPriority('overflow-y'),
      bodyOverflowX: body?.style.overflowX ?? null,
      bodyOverflowY: body?.style.overflowY ?? null,
      bodyMarginRight: body?.style.marginRight ?? null,
      rootBackground: root.style.backgroundColor,
      bodyBackground: body?.style.backgroundColor ?? null,
    }
  } finally {
    capture.dispose()
  }
}

export async function checkDocumentViewportScroll(api, readNative, kind) {
  const frame = document.createElement('iframe')
  frame.id = 'document-viewport-scroll-' + ++sequence
  frame.style.cssText =
    'position:fixed;left:0;top:0;width:240px;height:120px;border:0;display:block'
  const loaded = new Promise((resolve) =>
    frame.addEventListener('load', resolve, { once: true }),
  )
  const horizontal = kind === 'horizontal'
  const rtl = kind.startsWith('root-rtl')
  const independentBody = kind.startsWith('independent-body')
  const bodyAbsolute = kind === 'independent-body-absolute'
  const bodyPadded = kind === 'independent-body-padded'
  const bodyScrollbars = kind === 'independent-body-scrollbars'
  const rootOverflow =
    {
      'root-auto': 'auto',
      'root-scroll': 'scroll',
      'root-hidden': 'hidden',
      'root-clip': 'clip',
      'root-mixed': 'hidden scroll',
    }[kind] ?? (independentBody ? 'auto' : undefined)
  const bothAxes = kind === 'both-axes' || rtl || rootOverflow !== undefined
  const twoAxisContent = rtl
    ? grid.replace('top:0;left:93px', 'top:0;right:93px')
    : grid
  const bodyClip = kind === 'body-clip'
  const frameBackdrop = [37, 29, 61, 255]
  if (bothAxes) frame.style.backgroundColor = 'rgb(37, 29, 61)'
  const bodyOverflow = bodyClip
    ? 'clip'
    : kind === 'body-hidden'
      ? 'hidden'
      : ''
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><style>
    ${rootOverflow ? `html{overflow:${rootOverflow}}` : ''}
    ${rtl ? `html{direction:rtl;${kind === 'root-rtl' ? 'scrollbar-width:none' : ''}}` : ''}
    ${bodyOverflow ? 'html{overflow:visible!important}' : ''}
    body{margin:${horizontal ? 0 : 7}px;background:${background};${bodyOverflow ? `overflow:${bodyOverflow}!important;height:80px` : ''}}
    ${independentBody ? 'body{overflow:auto;width:310px;height:206px}' : ''}
    ${independentBody && !bodyScrollbars ? 'html,body{scrollbar-width:none}' : ''}
    ${bodyScrollbars ? 'body{margin-inline-end:7px!important}' : ''}
    ${bodyPadded ? 'body{padding:6px 9px 4px 5px;border:3px solid #224477}' : ''}
    ${bothAxes ? '::-webkit-scrollbar-button{display:none}::-webkit-scrollbar-corner{background:#94469f}' : ''}
    ${scrollbar}
  </style>${bothAxes ? twoAxisContent : horizontal ? row : bodyContent}
  ${rtl ? '<div style="position:fixed;bottom:9px;left:7px;width:17px;height:11px;background:#046add"></div><div style="position:absolute;left:83px;top:103px;width:11px;height:9px;z-index:2;background:#eb27cc"></div>' : ''}
  ${bodyAbsolute ? '<div id="viewport-absolute" style="position:absolute;left:183px;top:103px;width:11px;height:9px;z-index:2;background:#eb27cc"></div>' : ''}`
  document.body.append(frame)
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  const dimensions = { width, height }
  let capture
  try {
    await loaded
    const view = frame.contentWindow
    const doc = frame.contentDocument
    const source = doc.documentElement
    const requestedOffsets = [
      rtl ? -45 : horizontal || bothAxes ? 45 : 0,
      horizontal ? 0 : 55,
    ]
    const bodyOffsets = () => [doc.body.scrollLeft, doc.body.scrollTop]
    if (independentBody) doc.body.scrollTo(35, 24)
    view.scrollTo(...requestedOffsets)
    await new Promise((resolve) =>
      view.requestAnimationFrame(() => view.requestAnimationFrame(resolve)),
    )
    const offsets = [view.scrollX, view.scrollY]
    if (
      view.innerWidth !== width ||
      view.innerHeight !== height ||
      doc.scrollingElement !== source ||
      offsets.join() !== requestedOffsets.join()
    ) {
      throw Error('Viewport fixture does not have the required source geometry')
    }
    if (
      independentBody &&
      (bodyOffsets().join() !== '35,24' ||
        (!bodyScrollbars &&
          (source.clientWidth !== width ||
            source.clientHeight !== height ||
            doc.body.clientWidth !== (bodyPadded ? 324 : 310) ||
            doc.body.clientHeight !== (bodyPadded ? 216 : 206))))
    ) {
      throw Error('The body and viewport must scroll independently')
    }
    const outer = source.outerHTML
    const scroll = bodyOffsets()
    const absolute = doc
      .getElementById('viewport-absolute')
      ?.getBoundingClientRect()
    const native = await readNative(frame.id)
    capture = await renderer.capture(source, dimensions)
    const exported = await capture.toImageData()
    if (
      native.width !== width ||
      native.height !== height ||
      exported.width !== width ||
      exported.height !== height
    ) {
      throw Error('Viewport fixture dimensions changed during capture')
    }
    const { clientWidth, clientHeight } = source
    const supportsLegacy = view.CSS.supports('selector(::-webkit-scrollbar)')
    const expectedScrollbar =
      supportsLegacy &&
      (horizontal
        ? clientHeight === height - 8
        : (kind === 'styled' || bothAxes) && clientWidth === width - 10)
    const expectedHorizontalScrollbar =
      bothAxes && supportsLegacy && clientHeight === height - 8
    const expectedCorner = expectedHorizontalScrollbar && expectedScrollbar
    // Some WebKit screenshot paths expose the enclosing frame's backdrop in
    // place of viewport scrollbar layers. Compare the whole frame whenever a
    // gutter contains real paint.
    const inset = rtl ? width - clientWidth : 0
    let nativeGutterPixels = 0
    if (bothAxes) {
      for (let y = 0; y < height; y++) {
        const start = y < clientHeight && !rtl ? clientWidth : 0
        const end = y < clientHeight && rtl ? inset : width
        for (let x = start; x < end; x++) {
          const rgba = (y * width + x) * 4
          if (
            native.data[rgba + 3] !== 0 &&
            frameBackdrop.some(
              (value, index) => native.data[rgba + index] !== value,
            )
          ) {
            nativeGutterPixels++
          }
        }
      }
    }
    const compareStart = nativeGutterPixels ? 0 : inset
    const compareWidth = nativeGutterPixels ? width : clientWidth
    const compareHeight = nativeGutterPixels ? height : clientHeight
    // The viewport background is the body's solid color. In the horizontal
    // fixture the blue first column still covers the corner after scrolling.
    const corner =
      independentBody && !bodyPadded
        ? [8, 122, 88, 255]
        : bothAxes
          ? [58, 96, 163, 255]
          : horizontal
            ? [0, 0, 255, 255]
            : [221, 238, 136, 255]
    const gutterX = rtl ? 5 : 235
    const track = horizontal ? [2, 115] : [gutterX, 2]
    const thumb = horizontal ? [55, 115] : [gutterX, 55]
    const scrollbarPixels = (image) => ({
      paintedTrack: expectedScrollbar ? pixel(image, ...track) : null,
      paintedThumb: expectedScrollbar ? pixel(image, ...thumb) : null,
      paintedHorizontalTrack: expectedHorizontalScrollbar
        ? pixel(image, rtl ? 237 : 2, 115)
        : null,
      paintedHorizontalThumb: expectedHorizontalScrollbar
        ? pixel(image, rtl ? 145 : 65, 115)
        : null,
      paintedCorner: expectedCorner ? pixel(image, gutterX, 115) : null,
    })
    const result = {
      offsets,
      bodyOffsets: independentBody ? scroll : undefined,
      absoluteMarker: absolute
        ? {
            position: [absolute.x, absolute.y],
            native: pixel(native, 143, 52),
            exported: pixel(exported, 143, 52),
          }
        : undefined,
      differentChannels: compareContent(
        native,
        exported,
        compareWidth,
        compareHeight,
        corner,
        compareStart,
      ),
      expectedScrollbar,
      expectedHorizontalScrollbar,
      expectedCorner,
      nativeGutterPixels,
      nativeCorner: bothAxes ? pixel(native, gutterX, 115) : null,
      ...scrollbarPixels(exported),
      sourceUnchanged: false,
    }
    // Omit both dimensions and each axis in turn at the public entry point.
    // Each rendition should use the same full viewport as the explicit size.
    result.implicitSizes = await Promise.all(
      [{}, { width }, { height }].map(async (size) => {
        const url = await api.toPng(source, {
          ...size,
          pixelRatio: 1,
          skipFonts: true,
        })
        const image = await readViewportImage(url)
        const matchesSize = image.width === width && image.height === height
        return {
          size: [image.width, image.height],
          differentChannels: matchesSize
            ? compareContent(
                native,
                image,
                compareWidth,
                compareHeight,
                corner,
                compareStart,
              )
            : null,
          ...(matchesSize ? scrollbarPixels(image) : {}),
        }
      }),
    )
    if (bodyScrollbars) {
      result.viewportScrollWidth = [
        source.scrollWidth,
        await readViewportScrollWidth(capture),
      ]
      result.bodyMarginCallback = (
        await captureStyles(renderer, source, {
          ...dimensions,
          onCloneNode(original, copy) {
            if (original === doc.body) copy.style.marginRight = '19px'
          },
        })
      ).bodyMarginRight
    }
    if (kind === 'styled') {
      result.body = await captureStyles(renderer, doc.body, dimensions)
      result.bodySize = [doc.body.clientWidth, doc.body.clientHeight]
      result.bodyDefault = await captureStyles(renderer, doc.body, {})
      result.crop = await captureStyles(renderer, source, {
        width: 180,
        height: 90,
      })
      result.partialCrop = await captureStyles(renderer, source, { width: 180 })
      result.partialCropSize = [180, source.clientHeight]
      result.options = await captureStyles(renderer, source, {
        ...dimensions,
        style: { overflowY: 'hidden', backgroundColor: 'magenta' },
      })
      result.callback = await captureStyles(renderer, source, {
        ...dimensions,
        style: { overflowY: 'hidden', backgroundColor: 'magenta' },
        onClone({ root }) {
          root.style.overflowY = 'scroll'
          root.style.backgroundColor = 'cyan'
        },
      })
      result.plugin = await captureStyles(renderer, source, {
        plugins: [
          {
            name: 'replace-body-background',
            transformClone({ root }) {
              root.querySelector('body').style.backgroundColor = 'magenta'
            },
          },
        ],
      })
    } else if (bodyOverflow) {
      if (bodyClip) result.bodyClip = await captureStyles(renderer, source, {})
      result.bodyCallback = await captureStyles(renderer, source, {
        ...dimensions,
        onCloneNode(original, copy) {
          if (original === doc.body) copy.style.overflowY = 'scroll'
        },
      })
    }
    result.sourceUnchanged =
      outer === source.outerHTML &&
      offsets.join() === [view.scrollX, view.scrollY].join() &&
      (!independentBody || scroll.join() === bodyOffsets().join())
    return result
  } finally {
    capture?.dispose()
    renderer.dispose()
    frame.remove()
  }
}

export function readViewportScreenshot(base64) {
  return readViewportImage('data:image/png;base64,' + base64)
}

async function readViewportImage(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}
