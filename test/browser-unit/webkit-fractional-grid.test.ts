import { expect, test, vi } from 'vitest'
import { server } from 'vitest/browser'
import * as api from '../../src'
import { prepareRasterSnapshot } from '../../src/opaque-snapshot'
import {
  sourceWebKitRatio,
  supportedSafari272,
} from '../../src/webkit-fractional-grid'

const safari =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15'
const vendor = 'Apple Computer, Inc.'
const fixtureURL = '/test/browser/fixtures/webkit-fractional-grid.mjs'
let sequence = 0
const freshProbe = () =>
  import(
    /* @vite-ignore */ `/src/webkit-fractional-grid.ts?probe-case=${++sequence}`
  ) as Promise<typeof import('../../src/webkit-fractional-grid')>
const probeKind = (value: unknown) =>
  value instanceof HTMLImageElement &&
  value.src.startsWith('data:image/svg+xml')
    ? decodeURIComponent(value.src).match(/data-hti-grid-probe="([^"]+)"/)?.[1]
    : undefined

test('explicit Safari routing rejects unmeasured versions and alternative brands', () => {
  expect(supportedSafari272(safari, vendor)).toBe(true)
  expect(
    supportedSafari272(
      safari
        .replace('Safari/605.1.15', 'Mobile/15E148 Safari/604.1')
        .replace(
          'Macintosh; Intel Mac OS X 10_15_7',
          'iPhone; CPU iPhone OS 18_7 like Mac OS X',
        ),
      vendor,
    ),
  ).toBe(true)
  ;[
    safari.replace('27.2', '27.3'),
    safari.replace('27.2', '27.1'),
    safari.replace('27.2', '27.2.1'),
    safari.replace('605.1.15', '606.1.1'),
    safari + ' CriOS/156.0',
    safari + ' FxiOS/157',
    safari.replace('Version/27.2', 'Chrome/156.0'),
    '',
  ].forEach((ua) => expect(supportedSafari272(ua, vendor)).toBe(false))
  expect(supportedSafari272(safari, 'Google Inc.')).toBe(false)
  expect(supportedSafari272(safari, '')).toBe(false)
})

test('source DPR lookup is synchronous, native-owner based and absent outside Safari', async () => {
  const frame = document.createElement('iframe')
  document.body.append(frame)
  const doc = frame.contentDocument!,
    view = frame.contentWindow!
  const form = doc.createElement('form'),
    input = doc.createElement('input')
  input.name = 'ownerDocument'
  form.append(input)
  doc.body.append(form)
  let reads = 0
  Object.defineProperty(view, 'devicePixelRatio', {
    configurable: true,
    get: () => {
      reads += 1
      return 3
    },
  })
  try {
    expect(Reflect.get(form, 'ownerDocument')).toBe(input)
    const actualRatio = window.devicePixelRatio
    expect(sourceWebKitRatio(form)).toBe(
      server.browser === 'webkit' && [1, 2, 3].includes(actualRatio)
        ? actualRatio
        : 0,
    )
    expect(reads).toBe(0)
    Object.defineProperty(view, 'devicePixelRatio', {
      configurable: true,
      get: () => {
        throw new Error('optional DPR refused')
      },
    })
    expect(sourceWebKitRatio(form)).toBe(
      server.browser === 'webkit' && [1, 2, 3].includes(actualRatio)
        ? actualRatio
        : 0,
    )
    const root = doc.createElement('div')
    root.style.cssText =
      'position:absolute;left:0;top:0;width:8px;height:8px;margin:0;padding:0;background:green'
    doc.body.append(root)
    const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true })
    const capture = await renderer.capture(root)
    try {
      const pixels = await capture.toImageData()
      expect(
        Array.from(pixels.data).every(
          (value, index) => value === [0, 128, 0, 255][index % 4],
        ),
      ).toBe(true)
    } finally {
      capture.dispose()
      renderer.dispose()
    }
  } finally {
    frame.remove()
  }
})

test('unsafe final snapshots and unsupported sizes retain the exact previous source', async () => {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  await fixture.densityFallbacks.reduce(
    async (previous: Promise<void>, mode: string) => {
      await previous
      const scene = await fixture.densityCapture(
        api,
        mode,
        mode === 'auto-scale' ? { canvasWidth: 20000 } : {},
      )
      try {
        const frozen = await scene.capture.toSvg()
        const canvasWidth = mode === 'auto-scale' ? 20000 : 40
        const previous = prepareRasterSnapshot(
          frozen,
          40,
          40,
          1,
          canvasWidth,
          40,
        )
        expect(
          prepareRasterSnapshot(frozen, 40, 40, 1, canvasWidth, 40, 3)
            .denseSource,
          mode,
        ).toBeUndefined()
        expect(
          prepareRasterSnapshot(frozen, 40, 40, 1, canvasWidth, 40, 3).source,
        ).toBe(previous.source)
        expect(await scene.capture.toSvg()).toBe(frozen)
        expect(scene.root.outerHTML).toBe(scene.before)
      } finally {
        scene.dispose()
      }
    },
    Promise.resolve(),
  )
  const scene = await fixture.densityCapture(api)
  try {
    const frozen = await scene.capture.toSvg()
    ;[
      [0, 1, 40, 40],
      [1, 3, 40, 40],
      [4, 1, 40, 40],
      [2.5, 1, 40, 40],
      [3, 2, 40, 40],
      [2, 1, 80, 40],
      [2, 1, 40, 80],
      [2, 1, 20000, 40],
    ].forEach(([nativeRatio, ratio, canvasWidth, canvasHeight]) => {
      expect(
        prepareRasterSnapshot(
          frozen,
          40,
          40,
          ratio,
          canvasWidth,
          canvasHeight,
          nativeRatio,
        ),
      ).toEqual(
        prepareRasterSnapshot(frozen, 40, 40, ratio, canvasWidth, canvasHeight),
      )
    })
    const mutate = (apply: (doc: Document, root: HTMLElement) => void) => {
      const parsed = new DOMParser().parseFromString(
        decodeURIComponent(frozen.slice(frozen.indexOf(',') + 1)),
        'image/svg+xml',
      )
      const root = parsed.querySelector('foreignObject')!
        .firstElementChild as HTMLElement
      apply(parsed, root)
      return (
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(new XMLSerializer().serializeToString(parsed))
      )
    }
    ;[' ', '\u00a0', 'AAAA AAAA'].forEach((text) => {
      const source = mutate((doc, root) => {
        root.style.fontFamily = 'serif'
        root.style.whiteSpace = 'normal'
        root.append(doc.createTextNode(text))
      })
      expect(prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 3)).toEqual(
        prepareRasterSnapshot(source, 40, 40, 1, 40, 40),
      )
    })
    ;[
      mutate((doc, root) => root.append(doc.createCDATASection('AAAA AAAA'))),
      mutate((_, root) =>
        root.style.setProperty('all', 'initial', 'important'),
      ),
      mutate((_, root) =>
        (root.lastElementChild as HTMLElement).style.setProperty(
          'all',
          'initial',
          'important',
        ),
      ),
      mutate((doc) => {
        const sheet = doc.createElementNS('http://www.w3.org/2000/svg', 'style')
        sheet.textContent = '@media(min-width:60px){#unmatched{color:red}}'
        doc.documentElement.prepend(sheet)
        const empty = doc.createElementNS('http://www.w3.org/2000/svg', 'style')
        doc.documentElement.append(empty)
      }),
    ].forEach((source) =>
      expect(prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 3)).toEqual(
        prepareRasterSnapshot(source, 40, 40, 1, 40, 40),
      ),
    )
    ;[
      ['font-weight', '700'],
      ['font-style', 'italic'],
      ['font-stretch', 'condensed'],
      ['text-transform', 'uppercase'],
      ['text-decoration-line', 'underline'],
      ['line-break', 'loose'],
    ].forEach(([name, value]) => {
      const source = mutate((doc, root) => {
        root.style.fontFamily = 'monospace'
        root.style.whiteSpace = 'pre'
        root.style.fontSize = '10px'
        root.style.lineHeight = '20px'
        root.style.setProperty(name, value)
        root.append(doc.createTextNode('AAA'))
      })
      expect(
        prepareRasterSnapshot(source, 40, 40, 1, 40, 40, 3).denseSource,
        name,
      ).toBeUndefined()
    })
    const large = mutate((doc, root) => {
      doc.documentElement.setAttribute('width', '600')
      doc.documentElement.setAttribute('height', '600')
      doc.documentElement.setAttribute('viewBox', '0 0 600 600')
      root.style.width =
        root.style.height =
        root.style.inlineSize =
        root.style.blockSize =
          '600px'
    })
    expect(prepareRasterSnapshot(large, 600, 600, 1, 600, 600, 2)).toEqual(
      prepareRasterSnapshot(large, 600, 600, 1, 600, 600),
    )
  } finally {
    scene.dispose()
  }
})

test('transparent fractional snapshots qualify only for guarded desktop WebKit density', async () => {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  const nativeDesktop =
    supportedSafari272() &&
    navigator.platform.startsWith('Mac') &&
    !CSS.supports('-webkit-touch-callout', 'none')
  await ['gradient', 'translucent', 'solid', 'integer', 'blend'].reduce(
    async (previous: Promise<void>, paint) => {
      await previous
      const { root, dispose } = fixture.createAlphaFractionalScene(paint)
      const before = root.outerHTML
      try {
        const frozen = await api.toSvg(root, { pixelRatio: 2, skipFonts: true })
        const prepared = prepareRasterSnapshot(frozen, 262, 214, 2, 262, 214, 2)
        const eligible = ['gradient', 'translucent', 'solid'].includes(paint)
        expect(Boolean(prepared.denseSource), paint).toBe(
          nativeDesktop && eligible,
        )
        expect(prepared.opaque, paint).toBe(false)
        expect(prepared.source, paint).toBe(frozen)
        expect(
          prepareRasterSnapshot(frozen, 262, 214, 1, 262, 214, 2).denseSource,
          paint,
        ).toBeUndefined()
        expect(
          prepareRasterSnapshot(frozen, 262, 214, 2, 100, 50, 2).denseSource,
          paint,
        ).toBeUndefined()
        expect(
          prepareRasterSnapshot(frozen, 262, 214, 3, 262, 214, 3).denseSource,
          paint,
        ).toBeUndefined()
        const touch = vi.spyOn(CSS, 'supports').mockReturnValue(true)
        try {
          expect(
            prepareRasterSnapshot(frozen, 262, 214, 2, 262, 214, 2).denseSource,
            paint,
          ).toBeUndefined()
        } finally {
          touch.mockRestore()
        }
        expect(root.outerHTML).toBe(before)
      } finally {
        dispose()
      }
    },
    Promise.resolve(),
  )
})

test('only stable contained bitmaps use the desktop device grid at native output size', async () => {
  const url = '/test/browser/fixtures/responsive-fit-grid.mjs'
  const { createContainedCandidate } = await import(/* @vite-ignore */ url)
  const desktop =
    supportedSafari272() &&
    navigator.platform.startsWith('Mac') &&
    !CSS.supports('-webkit-touch-callout', 'none')
  const { host, image, selected, dispose } = await createContainedCandidate()
  const original = image.outerHTML
  const prepare = (svg: string, ratio: number, native = ratio) =>
    prepareRasterSnapshot(svg, 52, 47, ratio, 52, 47, native)
  try {
    const frozen = await api.toSvg(image, { skipFonts: true })
    ;[2, 3].forEach((ratio) => {
      const actual = prepare(frozen, ratio)
      expect(actual.source).toBe(frozen)
      expect(actual.opaque).toBe(false)
      expect(Boolean(actual.denseSource)).toBe(desktop)
      if (actual.denseSource) {
        const xml = decodeURIComponent(actual.denseSource.split(',')[1])
        const doc = new DOMParser().parseFromString(xml, 'image/svg+xml')
        expect(doc.documentElement.getAttribute('width')).toBe(
          String(52 * ratio),
        )
        expect(doc.documentElement.getAttribute('height')).toBe(
          String(47 * ratio),
        )
        const scaled = doc.querySelector('img')!
        expect(scaled.style.zoom).toBe(String(ratio))
        expect(scaled.getAttribute('src')).toBe(
          selected.replace(';base64,', ';hti-device-grid=1;base64,'),
        )
      }
    })
    const phase = { x: 0.25, y: 0.4375 }
    const phased = prepareRasterSnapshot(
      frozen,
      52,
      47,
      2,
      52,
      47,
      2,
      false,
      undefined,
      undefined,
      undefined,
      phase,
    )
    expect(phased.source).toBe(frozen)
    expect(phased.denseCrop).toEqual(desktop ? { x: 0, y: 0 } : undefined)
    if (phased.denseSource) {
      const shifted = new DOMParser().parseFromString(
        decodeURIComponent(phased.denseSource.split(',')[1]),
        'image/svg+xml',
      )
      expect(shifted.documentElement.getAttribute('viewBox')).toBe('0 0 106 96')
      const image = shifted.querySelector('img')!
      expect(image.style.marginLeft).toBe('0.125px')
      expect(image.style.marginTop).toBe('0.21875px')
    }
    expect(prepare(frozen, 1, 2).denseSource).toBeUndefined()
    const nested = await api.toSvg(host, { skipFonts: true })
    expect(prepare(nested, 2).denseSource).toBeUndefined()
    const rejects = [
      'object-fit:cover',
      'object-fit:none',
      'filter:brightness(0.5)',
      'background-color:transparent',
      'overflow:auto',
      'opacity:.5',
      'object-position:calc(50% + 1px) 61%',
    ]
    const xml = decodeURIComponent(frozen.split(',')[1])
    rejects.forEach((style) => {
      const doc = new DOMParser().parseFromString(xml, 'image/svg+xml')
      const copy = doc.querySelector('img')!
      copy.style.cssText += ';' + style
      const variant = encodeURIComponent(
        new XMLSerializer().serializeToString(doc.documentElement),
      )
      const url = frozen.slice(0, frozen.indexOf(',') + 1) + variant
      expect(prepare(url, 2).denseSource, style).toBeUndefined()
    })
    const animated = new DOMParser().parseFromString(xml, 'image/svg+xml')
    animated
      .querySelector('img')!
      .setAttribute(
        'src',
        'data:image/png;base64,' +
          'iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAACGFjVEwAAAACAAAAAPONk3' +
          'AAAAAaZmNUTAAAAAAAAAAEAAAAAgAAAAAAAAAABdwD6AAA7PNWaAAAABRJREFUeJxjZGD4' +
          '/58BCTAhc0BsAD0pAgLKChdQAAAAGmZjVEwAAAABAAAABAAAAAIAAAAAAAAAAAXcA+gAAHe' +
          'AvLwAAAAYZmRBVAAAAAJ4nGNkaGD4z4AEmJA5IDYALkgBgzw7tvoAAAAASUVORK5CYII=',
      )
    const animatedURL =
      frozen.slice(0, frozen.indexOf(',') + 1) +
      encodeURIComponent(new XMLSerializer().serializeToString(animated))
    expect(prepare(animatedURL, 2).denseSource).toBeUndefined()
    expect(prepare(animatedURL, 3).denseSource).toBeUndefined()
    const phasedAnimated = prepareRasterSnapshot(
      animatedURL,
      52,
      47,
      2,
      52,
      47,
      2,
      false,
      undefined,
      undefined,
      undefined,
      phase,
    )
    expect(phasedAnimated.denseSource).toBeUndefined()
    expect(phasedAnimated.denseCrop).toBeUndefined()
    const touch = vi.spyOn(CSS, 'supports').mockReturnValue(true)
    try {
      expect(prepare(frozen, 2).denseSource).toBeUndefined()
      expect(prepare(frozen, 3).denseSource).toBeUndefined()
    } finally {
      touch.mockRestore()
    }
    expect(image.outerHTML).toBe(original)
    expect(image.currentSrc).toBe(selected)
  } finally {
    dispose()
  }
})

test('rounded solid readback accepts native desktop geometry and keeps complex snapshots on their original path', async () => {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  const desktop =
    supportedSafari272() &&
    navigator.platform.startsWith('Mac') &&
    !CSS.supports('-webkit-touch-callout', 'none')
  await [
    'round-solid',
    'round-alpha',
    'round-multiple',
    'round-square',
    'round-filter',
    'round-blend',
    'round-p3',
    'round-resource',
  ].reduce(async (previous: Promise<void>, paint) => {
    await previous
    const { root, dispose } = fixture.createAlphaFractionalScene(paint)
    const original = root.outerHTML
    try {
      await root.querySelector('img')?.decode()
      const svg = await api.toSvg(root, { skipFonts: true })
      const solid = ['round-solid', 'round-alpha', 'round-multiple'].includes(
        paint,
      )
      ;[1, 2, 3].forEach((ratio) => {
        const actual = prepareRasterSnapshot(
          svg,
          262,
          214,
          ratio,
          262,
          214,
          ratio,
        )
        expect(!!actual.readFrequently, paint).toBe(
          desktop && solid && ratio < 3,
        )
        expect(actual.opaque, paint).toBe(false)
        expect(actual.source, paint).toBe(svg)
        expect(actual.denseSource, paint).toBeUndefined()
      })
      expect(
        prepareRasterSnapshot(svg, 262, 214, 1, 262, 214, 2).readFrequently,
        paint,
      ).toBeUndefined()
      const supports = vi.spyOn(CSS, 'supports').mockReturnValue(true)
      try {
        expect(
          prepareRasterSnapshot(svg, 262, 214, 1, 262, 214, 1).readFrequently,
          paint,
        ).toBeUndefined()
      } finally {
        supports.mockRestore()
      }
      expect(root.outerHTML, paint).toBe(original)
    } finally {
      dispose()
    }
  }, Promise.resolve())
})

test('one raster preparation stays lazy and reuses immutable source across retries', async () => {
  const fixture = await import(/* @vite-ignore */ fixtureURL)
  const scene = await fixture.densityCapture(api, 'fractional', {
    pixelRatio: 2,
    stabilizationAttempts: 2,
  })
  const parse = vi.spyOn(DOMParser.prototype, 'parseFromString'),
    draw = CanvasRenderingContext2D.prototype.drawImage
  const records: { probe?: string; source: string; width: number }[] = []
  CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
    const image = args[0]
    if (
      image instanceof HTMLImageElement &&
      image.src.startsWith('data:image/svg+xml')
    )
      records.push({
        probe: probeKind(image),
        source: image.src,
        width: image.naturalWidth,
      })
    return Reflect.apply(draw, this, args)
  } as typeof draw
  try {
    const frozen = await scene.capture.toSvg(),
      xml = decodeURIComponent(frozen.slice(frozen.indexOf(',') + 1))
    expect(records).toEqual([])
    expect(parse.mock.calls.filter(([value]) => value === xml)).toHaveLength(0)
    await scene.capture.toImageData()
    expect(parse.mock.calls.filter(([value]) => value === xml)).toHaveLength(1)
    const sourceDraws = records.filter((record) => !record.probe)
    expect(sourceDraws).toHaveLength(2)
    const privateXML = (source: string) =>
      decodeURIComponent(source.slice(source.indexOf(',') + 1)).replace(
        /<!-- html-to-image retry [^>]+-->/,
        '',
      )
    expect(privateXML(sourceDraws[0].source)).toBe(
      privateXML(sourceDraws[1].source),
    )
    const count = records.length
    await scene.capture.toPng()
    await scene.capture.toCanvas()
    expect(records).toHaveLength(count)
    expect(await scene.capture.toSvg()).toBe(frozen)
    expect(scene.root.outerHTML).toBe(scene.before)
  } finally {
    parse.mockRestore()
    CanvasRenderingContext2D.prototype.drawImage = draw
    scene.dispose()
  }
})

test('independent probes compare full RGBA, coalesce and cache only their result', async () => {
  const probe = await freshProbe(),
    draw = CanvasRenderingContext2D.prototype.drawImage
  const draws: { kind: string; edge: number; data: number[] }[] = []
  CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
    const result = Reflect.apply(draw, this, args),
      kind = probeKind(args[0])
    if (kind)
      draws.push({
        kind,
        edge: this.canvas.width,
        data: Array.from(
          this.getImageData(0, 0, this.canvas.width, this.canvas.height).data,
        ),
      })
    return result
  } as typeof draw
  try {
    await [2, 3].reduce(async (previous, ratio) => {
      await previous
      const results = await Promise.all([
        probe.useWebKitGrid(ratio),
        probe.useWebKitGrid(ratio),
      ])
      expect(results).toEqual(
        server.browser === 'webkit' ? [true, true] : [false, false],
      )
      if (server.browser === 'webkit') {
        const pair = draws.slice(-2)
        expect(pair.map((record) => record.kind)).toEqual([
          'baseline',
          'candidate',
        ])
        const edge = 4 * ratio,
          start = ratio === 2 ? 1 : 2,
          expected = []
        for (let y = 0; y < edge; y++)
          for (let x = 0; x < edge; x++)
            expected.push(
              ...(x >= start &&
              x < start + ratio &&
              y >= start &&
              y < start + ratio
                ? [0, 0, 255, 255]
                : [255, 255, 255, 255]),
            )
        expect(pair[0].data).not.toEqual(expected)
        expect(pair[1].data).toEqual(expected)
      }
      const count = draws.length
      await probe.useWebKitGrid(ratio)
      expect(draws).toHaveLength(count)
    }, Promise.resolve())
    if (server.browser !== 'webkit') expect(draws).toEqual([])
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = draw
  }
})

test('exact future baseline revokes rewriting and unknown observations are retriable', async () => {
  const future = await freshProbe(),
    unknown = await freshProbe(),
    draw = CanvasRenderingContext2D.prototype.drawImage
  let draws = 0
  CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
    const result = Reflect.apply(draw, this, args)
    if (probeKind(args[0])) {
      draws++
      this.fillStyle = 'white'
      this.fillRect(0, 0, 8, 8)
      this.fillStyle = 'blue'
      this.fillRect(1, 1, 2, 2)
    }
    return result
  } as typeof draw
  try {
    expect(await future.useWebKitGrid(2)).toBe(false)
    expect(draws).toBe(server.browser === 'webkit' ? 1 : 0)
    await future.useWebKitGrid(2)
    expect(draws).toBe(server.browser === 'webkit' ? 1 : 0)
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = draw
  }
  const decode = vi
    .spyOn(HTMLImageElement.prototype, 'decode')
    .mockImplementation(() => {
      throw new Error('deliberate probe decode refusal')
    })
  try {
    expect(await unknown.useWebKitGrid(2)).toBe(
      server.browser === 'webkit' ? undefined : false,
    )
  } finally {
    decode.mockRestore()
  }
  expect(await unknown.useWebKitGrid(2)).toBe(
    server.browser === 'webkit' ? true : false,
  )
})

test('probe construction refusal stays optional and does not prevent source rendering', async () => {
  const probe = await freshProbe(),
    OriginalImage = window.Image
  let deny = true,
    refusals = 0
  window.Image = new Proxy(OriginalImage, {
    construct(target, args, newTarget) {
      if (deny) {
        refusals++
        throw new Error('deliberate tiny probe construction refusal')
      }
      return Reflect.construct(target, args, newTarget)
    },
  })
  const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true }),
    root = document.createElement('div')
  root.style.cssText =
    'position:absolute;left:0;top:0;width:8px;height:8px;margin:0;padding:0;background:green'
  document.body.append(root)
  let capture
  try {
    expect(await probe.useWebKitGrid(2)).toBe(
      server.browser === 'webkit' ? undefined : false,
    )
    expect(refusals).toBe(server.browser === 'webkit' ? 1 : 0)
    deny = false
    capture = await renderer.capture(root)
    const image = await capture.toImageData()
    expect(
      Array.from(image.data).every(
        (value, index) => value === [0, 128, 0, 255][index % 4],
      ),
    ).toBe(true)
    expect(await probe.useWebKitGrid(2)).toBe(
      server.browser === 'webkit' ? true : false,
    )
  } finally {
    window.Image = OriginalImage
    capture?.dispose()
    renderer.dispose()
    root.remove()
  }
})
