import { createNativeScrollScene } from './native-scroll.mjs'

export const densityFallbacks = [
  'root-percent',
  'root-zoom',
  'descendant-zoom',
  'root-transform',
  'transform',
  'root-opacity',
  'opacity',
  'filter',
  'shadow',
  'text-shadow',
  'mask',
  'image',
  'animation',
  'fixed',
  'sticky',
  'float',
  'margin',
  'percent',
  'font-face',
  'style-selector',
  'media',
  'container',
  'viewport-unit',
  'container-unit',
  'variable',
  'environment',
  'attribute',
  'auto-scale',
]

function customize(root, mode) {
  const panel = root.querySelector('[id$="-panel"]')
  const marker = root.querySelector('[id$="-marker"]')
  const dot = marker.lastElementChild
  if (mode === 'root-percent') root.style.width = '100%'
  if (mode === 'root-zoom') root.style.zoom = '2'
  if (mode === 'descendant-zoom') marker.style.zoom = '2'
  if (mode === 'root-transform') root.style.transform = 'translateX(1px)'
  if (mode === 'transform') marker.style.transform = 'translateX(1px)'
  if (mode === 'root-opacity') root.style.opacity = '.5'
  if (mode === 'opacity') marker.style.opacity = '.5'
  if (mode === 'filter') marker.style.filter = 'blur(1px)'
  if (mode === 'shadow') marker.style.boxShadow = 'inset 1px 0 blue'
  if (mode === 'text-shadow') panel.style.textShadow = '1px 0 red'
  if (mode === 'mask')
    marker.style.maskImage = 'linear-gradient(black,transparent)'
  if (mode === 'image')
    marker.style.backgroundImage = 'linear-gradient(red,green)'
  if (mode === 'animation')
    marker.style.animationName = 'unknown-density-animation'
  if (mode === 'fixed') dot.style.position = 'fixed'
  if (mode === 'sticky') dot.style.position = 'sticky'
  if (mode === 'float') marker.style.cssFloat = 'left'
  if (mode === 'margin') dot.style.marginLeft = '1px'
  if (mode === 'percent') marker.style.width = '300%'
  if (mode === 'viewport-unit') marker.style.left = '10vw'
  if (mode === 'container-unit') marker.style.width = '10cqw'
  if (mode === 'variable') {
    marker.style.setProperty('--density-width', '120px')
    marker.style.width = 'var(--density-width)'
  }
  if (mode === 'environment')
    marker.style.left = 'env(safe-area-inset-left,0px)'
  if (mode === 'attribute')
    marker.setAttribute(
      'style',
      marker.style.cssText + ';width:attr(data-density-width px,120px)',
    )
  const rules = {
    'font-face':
      '@font-face{font-family:"Unused Density";src:local("monospace")}',
    'style-selector': '[style*="zoom: 2"] > div {background:purple!important}',
    media: '@media(min-width:60px){div{opacity:.5}}',
    container: '@container(min-width:60px){div{opacity:.5}}',
  }
  if (rules[mode]) {
    const style = root.ownerDocument.createElement('style')
    style.textContent = rules[mode]
    root.append(style)
  }
}

export async function densityCapture(api, mode = 'fractional', options = {}) {
  const scene = await createNativeScrollScene(
    mode === 'integer' ? 'direct-text' : 'fractional',
  )
  scene.panel.scrollLeft = mode === 'integer' ? 40 : 40.5
  scene.panel.scrollTop = mode === 'integer' ? 40 : 40.5
  await new Promise((resolve) => requestAnimationFrame(resolve))
  const before = scene.root.outerHTML
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    ...options,
    ...(mode !== 'fractional' && mode !== 'integer'
      ? { onClone: ({ root }) => customize(root, mode) }
      : {}),
  })
  try {
    const capture = await renderer.capture(scene.root)
    return {
      ...scene,
      before,
      renderer,
      capture,
      dispose: () => {
        capture.dispose()
        renderer.dispose()
        scene.root.remove()
      },
    }
  } catch (error) {
    renderer.dispose()
    scene.root.remove()
    throw error
  }
}

export async function checkFractionalGridNative(api, ratio, readNative) {
  const { root, panel } = await createNativeScrollScene('fractional')
  panel.style.scrollSnapType = 'none'
  panel.scrollLeft = panel.scrollTop = 40.5
  await new Promise((resolve) => requestAnimationFrame(resolve))
  const before = root.outerHTML,
    offsets = [panel.scrollLeft, panel.scrollTop]
  const renderer = api.createRenderer({ pixelRatio: ratio, skipFonts: true })
  let capture
  const draw = CanvasRenderingContext2D.prototype.drawImage,
    records = []
  try {
    capture = await renderer.capture(root)
    const frozen = await capture.toSvg(),
      expected = await readNative(root.id)
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      const image = args[0]
      if (
        image instanceof HTMLImageElement &&
        image.src.startsWith('data:image/svg+xml')
      )
        records.push({
          probe: decodeURIComponent(image.src).includes('data-hti-grid-probe'),
          sourceIsPublic: image.src === frozen,
        })
      return Reflect.apply(draw, this, args)
    }
    const actual = await capture.toImageData()
    await capture.toPng()
    let differentChannels = 0
    if (actual.width !== expected.width || actual.height !== expected.height)
      throw new Error('Native/export geometry differs')
    for (let index = 0; index < actual.data.length; index++)
      differentChannels += Number(actual.data[index] !== expected.data[index])
    const source = records.filter((record) => !record.probe)
    return {
      differentChannels,
      sourceDraws: source.length,
      sourceIsPublic: source[0]?.sourceIsPublic,
      probeDraws: records.length - source.length,
      sourceUnchanged: root.outerHTML === before,
      offsetsUnchanged: [panel.scrollLeft, panel.scrollTop].every(
        (value, axis) => value === offsets[axis],
      ),
      frozenUnchanged: (await capture.toSvg()) === frozen,
    }
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = draw
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
}

export function createAlphaFractionalScene(paint) {
  const viewport = document.createElement('div')
  viewport.style.cssText = 'position:fixed;top:0;left:0'
  const root = document.createElement('div')
  root.id = 'alpha-fractional-grid-' + crypto.randomUUID()
  root.style.cssText =
    'position:relative;width:262px;height:214px;overflow:hidden;isolation:isolate'
  const layer = document.createElement('div')
  layer.style.cssText =
    'position:absolute;left:19.5px;top:12px;width:226px;height:182px'
  if (paint.startsWith('round-')) {
    layer.style.left = '20px'
    layer.style.backgroundColor =
      paint === 'round-alpha' ? 'rgba(199,44,100,.5)' : 'rgb(199,44,100)'
    if (paint !== 'round-square') layer.style.borderRadius = '26px'
    if (paint === 'round-filter') layer.style.filter = 'blur(1.5px)'
    if (paint === 'round-blend') layer.style.mixBlendMode = 'multiply'
    if (paint === 'round-p3')
      layer.style.backgroundColor = 'color(display-p3 .92 .17 .43)'
    if (paint === 'round-resource') {
      const img = document.createElement('img')
      img.src =
        'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="20" height="20"%3E%3Crect width="20" height="20" fill="blue"/%3E%3C/svg%3E'
      layer.append(img)
    }
    if (paint === 'round-multiple') {
      layer.style.width = '104px'
      const second = layer.cloneNode()
      second.style.backgroundColor = 'rgba(43,111,210,.7)'
      second.style.left = '134px'
      root.append(second)
    }
  } else {
    if (paint === 'integer') layer.style.left = '20px'
    if (paint === 'blend') layer.style.mixBlendMode = 'multiply'
    if (paint === 'solid') layer.style.backgroundColor = 'rgba(199,44,100,.5)'
    else
      layer.style.backgroundImage =
        paint === 'translucent'
          ? 'linear-gradient(42deg, transparent, rgba(13,71,219,.8) 40%, rgba(199,44,100,.5))'
          : 'linear-gradient(42deg, white, rgb(13,71,219) 40%, rgb(199,44,100))'
  }
  root.append(layer)
  viewport.append(root)
  document.body.append(viewport)
  return { root, dispose: () => viewport.remove() }
}

async function readAlphaFractionalGrid(api, paint, readNative) {
  const { root, dispose } = createAlphaFractionalScene(paint)
  const before = root.outerHTML
  const renderer = api.createRenderer({
    pixelRatio: devicePixelRatio,
    skipFonts: true,
  })
  const draw = CanvasRenderingContext2D.prototype.drawImage
  const sourceDraws = []
  const readbackDraws = []
  let capture
  try {
    await root.querySelector('img')?.decode()
    capture = await renderer.capture(root)
    const frozen = await capture.toSvg()
    const expected = await readNative(root.id)
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      const image = args[0]
      if (
        image instanceof HTMLImageElement &&
        image.src.startsWith('data:image/svg+xml') &&
        !decodeURIComponent(image.src).includes('data-hti-grid-probe')
      ) {
        sourceDraws.push(image.src === frozen)
        readbackDraws.push(!!this.getContextAttributes?.().willReadFrequently)
      }
      return Reflect.apply(draw, this, args)
    }
    const actual = await capture.toImageData()
    if (actual.width !== expected.width || actual.height !== expected.height)
      throw new Error('Native/export geometry differs')
    const differentChannels = actual.data.reduce(
      (sum, value, index) => sum + Number(value !== expected.data[index]),
      0,
    )
    return {
      paint,
      differentChannels,
      sourceDraws,
      readbackDraws,
      sourceUnchanged: root.outerHTML === before,
      frozenUnchanged: (await capture.toSvg()) === frozen,
      corner: [...actual.data.slice(0, 4)],
    }
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = draw
    capture?.dispose()
    renderer.dispose()
    dispose()
  }
}

export function checkAlphaFractionalGridNative(api, readNative, dpr) {
  const paints = [
    'round-solid',
    'round-alpha',
    'round-multiple',
    'round-square',
    'round-filter',
    'round-blend',
    'round-p3',
    'round-resource',
  ]
  if (dpr === 2)
    paints.push('gradient', 'translucent', 'solid', 'integer', 'blend')
  return paints.reduce(
    async (previous, paint) => [
      ...(await previous),
      await readAlphaFractionalGrid(api, paint, readNative),
    ],
    Promise.resolve([]),
  )
}
