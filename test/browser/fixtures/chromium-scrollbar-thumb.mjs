const width = 240
const height = 120
const cases = [
  { name: 'minimum 18', minimum: 18.75, scroll: 870, expectedHeight: 18 },
  {
    name: 'minimum 18 with resource resolver plugin',
    minimum: 18.75,
    scroll: 870,
    expectedHeight: 18,
    plugins: [{ name: 'resource-only', resolveResource: () => undefined }],
  },
  { name: 'minimum 28', minimum: 28.75, scroll: 1150, expectedHeight: 28 },
  { name: 'covered thumb', minimum: 18.75, scroll: 870, overlay: true },
  {
    name: 'fractional radius',
    minimum: 28.75,
    scroll: 1150,
    radius: 6.5,
    fallback: 'native',
  },
  { name: 'automatic minimum', scroll: 870, expectedHeight: 20 },
  {
    name: 'automatic minimum with a natural eighteen pixels',
    scroll: 370,
    contentHeight: 800,
    expectedHeight: 20,
  },
  {
    name: 'automatic minimum with a longer natural thumb',
    scroll: 55,
    contentHeight: 320,
    expectedHeight: 45,
  },
  {
    name: 'inset shadow at the start',
    minimum: 8.75,
    scroll: 0,
    contentHeight: 320,
    trackStyle: 'box-shadow:inset 0 0 5px grey;border-radius:10px',
  },
  {
    name: 'inset shadow underneath foreground paint',
    minimum: 8.75,
    scroll: 55,
    contentHeight: 320,
    trackStyle: 'box-shadow:inset 0 0 5px grey;border-radius:10px',
    overlay: true,
  },
  {
    name: 'offset colored inset shadow',
    minimum: 8.75,
    scroll: 55,
    contentHeight: 320,
    trackStyle:
      'background:#e9dcc0;box-shadow:inset 1px 2px 4px rgb(25 90 180 / .46);border-radius:7px',
  },
  {
    name: 'outset shadow on a square track',
    minimum: 8.75,
    scroll: 55,
    contentHeight: 320,
    trackStyle: 'background:#564a31;box-shadow:0 0 5px grey',
  },
  {
    name: 'offset outset shadow on a rounded track',
    minimum: 8.75,
    scroll: 55,
    contentHeight: 320,
    overlay: true,
    trackStyle:
      'background:#e9dcc0;box-shadow:-3px 2px 4px rgb(25 90 180 / .46);border-radius:7px',
  },
  {
    name: 'mixed inset and outset track shadows',
    minimum: 8.75,
    scroll: 55,
    contentHeight: 320,
    trackStyle:
      'background:#564a31;box-shadow:0 0 5px grey, inset 0 0 2px black',
  },
  {
    name: 'two inset track shadows under foreground paint',
    minimum: 8.75,
    scroll: 0,
    contentHeight: 320,
    overlay: true,
    trackStyle:
      'background:#e9dcc0;border-radius:7px;box-shadow:inset -1px 2px 4px rgb(25 90 180 / .46),inset 2px -1px 3px rgb(160 40 90 / .58)',
  },
  {
    name: 'two outset shadows with opposite offsets',
    minimum: 8.75,
    scroll: 200,
    contentHeight: 320,
    trackStyle:
      'background:#e9dcc0;border-radius:7px;box-shadow:-3px 2px 4px 1px rgb(25 90 180 / .46),2px -1px 3px -1px rgb(160 40 90 / .58)',
  },
  {
    name: 'important paint',
    minimum: 18.75,
    scroll: 870,
    important: true,
    fallback: true,
  },
  {
    name: 'stateful rule',
    minimum: 18.75,
    scroll: 870,
    state: true,
    fallback: true,
  },
  {
    name: 'plugin clone transform',
    minimum: 18.75,
    scroll: 870,
    plugins: [
      {
        name: 'clone-style',
        transformClone: ({ root }) => {
          root.style.filter = 'invert(1)'
        },
      },
    ],
    fallback: true,
  },
  {
    name: 'author clone',
    minimum: 18.75,
    scroll: 870,
    clone: true,
    fallback: true,
  },
]

export function supportsChromiumThumbFixture() {
  return (
    /Chrome\/156\./.test(navigator.userAgent) &&
    navigator.platform.startsWith('Mac') &&
    devicePixelRatio === 1
  )
}

async function read(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, width, height)
}

const difference = (a, b) =>
  a.data.reduce((sum, channel, i) => sum + Number(channel !== b.data[i]), 0)

function pixel(image, x, y) {
  const index = (y * width + x) * 4
  return Array.from(image.data.subarray(index, index + 4)).join(',')
}

export function mountChromiumThumb() {
  const root = document.createElement('div')
  root.id = 'chromium-thumb-frame'
  root.style.cssText = `position:absolute;left:0;top:0;width:${width}px;height:${height}px;background:white`
  const panel = document.createElement('div')
  panel.id = 'chromium-thumb-panel'
  panel.style.cssText = 'width:100%;height:100%;overflow:auto;background:white'
  const content = document.createElement('div')
  content.style.height = '3200px'
  panel.append(content)
  root.append(panel)
  const stylesheet = document.createElement('style')
  document.head.append(stylesheet)
  document.body.append(root)
  return {
    root,
    panel,
    setup(spec = cases[0]) {
      content.style.height = `${spec.contentHeight ?? 3200}px`
      stylesheet.textContent = `
        #${panel.id}::-webkit-scrollbar{width:20px}
        #${panel.id}::-webkit-scrollbar-track{${spec.trackStyle ?? 'background:#564a31'}}
        #${panel.id}::-webkit-scrollbar-thumb{background:red${spec.important ? '!important' : ''};border-radius:${spec.radius ?? 10}px;${spec.minimum ? `height:${spec.minimum}px` : ''}}
        ${spec.state ? `#${panel.id}::-webkit-scrollbar-thumb:hover{background:#b30000}` : ''}
        ${spec.overlay ? `#${panel.id}>div::after{content:"";position:fixed;left:216px;top:24px;width:24px;height:12px;background:lime;z-index:1;pointer-events:none}` : ''}
      `
      panel.scrollTop = spec.scroll
    },
    remove() {
      root.remove()
      stylesheet.remove()
    },
  }
}

export async function checkChromiumThumb(api, readNative) {
  const { root, panel, setup, remove } = mountChromiumThumb()
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
  const results = []
  try {
    await cases.reduce(async (previous, spec) => {
      await previous
      setup(spec)
      const native = await read(
        'data:image/png;base64,' + (await readNative(root.id)),
      )
      const markup = root.outerHTML
      const capture = await renderer.capture(root, {
        plugins: spec.plugins,
        onClone: spec.clone
          ? ({ root: copy }) => {
              copy.style.filter = 'invert(1)'
            }
          : undefined,
      })
      try {
        const nativeDifference = difference(native, await capture.toImageData())
        const [png, svg] = await Promise.all([capture.toPng(), capture.toSvg()])
        const [bitmap, publicSvg] = await Promise.all([read(png), read(svg)])
        const center = width - 10
        const track = pixel(native, center, 0)
        let nativeHeight = 0
        for (let y = 0; y < height; y += 1) {
          // The first and last painted rows can be partially covered.
          if (pixel(native, center, y) !== track) nativeHeight += 1
        }
        results.push({
          name: spec.name,
          fallback: spec.fallback || false,
          overlay: spec.overlay || false,
          expectedHeight: spec.expectedHeight ?? null,
          nativeHeight,
          nativeDifference,
          pngDifference: difference(native, bitmap),
          svgDifference: difference(native, publicSvg),
          replayDifference: difference(publicSvg, bitmap),
          overlayPreserved:
            !spec.overlay ||
            [native, bitmap].every(
              (image) => pixel(image, 229, 32) === '0,255,0,255',
            ),
          unchanged:
            root.outerHTML === markup && panel.scrollTop === spec.scroll,
        })
      } finally {
        capture.dispose()
      }
    }, Promise.resolve())
    return results
  } finally {
    renderer.dispose()
    remove()
  }
}

export function verifyChromiumThumb(rows) {
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i]
    const matchesNative = row.nativeDifference === 0 && row.pngDifference === 0
    const shouldMatch = row.fallback
      ? row.replayDifference === 0 &&
        (row.fallback !== 'native' || matchesNative)
      : matchesNative && row.svgDifference > 0
    if (
      !row.unchanged ||
      !row.overlayPreserved ||
      !shouldMatch ||
      (row.expectedHeight != null && row.nativeHeight !== row.expectedHeight)
    )
      throw new Error(JSON.stringify(row))
  }
}
