import { supportedWebKitGrid as isMeasuredSafari } from '../../src/webkit-fractional-grid'
import { expect, test, vi } from 'vitest'
import {
  detectExternalConstantFillSet,
  inactiveExternalFillSet,
  safeConstantFillDependency,
} from '../../src/svg-smil-policy'
import {
  createSVGStyleEnvironment,
  freezeSVGFragmentStyles,
} from '../../src/svg-style-scope'

const source = `<svg xmlns="http://www.w3.org/2000/svg"><symbol id="shape"><rect id="target" width="20" height="20" fill="url(assets/sprite.svg#paint) purple"/></symbol><set href="#target" attributeName="fill" to="red" begin="0s"/></svg>`
const parse = (xml = source) =>
  new DOMParser().parseFromString(xml, 'image/svg+xml')

test('only a qualified inactive external sibling constant fill set can release the fill guard', () => {
  const doc = parse(),
    original = doc.querySelector('symbol')!,
    before = doc.documentElement.outerHTML
  expect(inactiveExternalFillSet(original, doc, false, true)).toBe(true)
  expect(inactiveExternalFillSet(original, doc, true, true)).toBe(false)
  expect(inactiveExternalFillSet(original, doc, undefined, true)).toBe(false)
  expect(inactiveExternalFillSet(original, doc, false, false)).toBe(false)
  expect(inactiveExternalFillSet(original, doc, false)).toBe(false)
  expect(doc.documentElement.outerHTML).toBe(before)
})

test('internal animation, dependencies, timing, events, namespaces and ambiguous targets retain the guard', () => {
  const cases = [
    source
      .replace('<symbol', '<symbol xmlns="http://www.w3.org/1999/xhtml"')
      .replace(
        '<rect id="target"',
        '<rect xmlns="http://www.w3.org/2000/svg" id="target"',
      ),
    source.replace('</svg>', '<discard/></svg>'),
    source.replace('</svg>', '<mpath href="#target"/></svg>'),
    source.replace('</symbol>', '<foreign xmlns="urn:foreign"/></symbol>'),
    source
      .replace('</symbol><set', '<set')
      .replace('/></svg>', '/></symbol></svg>'),
    source.replace(
      '</svg>',
      '<defs><rect><animate attributeName="fill" to="red"/></rect></defs></svg>',
    ),
    source.replace(
      '</svg>',
      '<animateTransform attributeName="transform"/></svg>',
    ),
    source.replace('begin="0s"', 'begin="1s"'),
    source.replace('begin="0s"', 'begin="target.click"'),
    source.replace('begin="0s"', 'begin="0s" dur="1s"'),
    source.replace('begin="0s"', 'begin="0s" onbegin="void 0"'),
    source.replace('attributeName="fill"', 'attributeName="stroke"'),
    source.replace('to="red"', 'to="none"'),
    source.replace('to="red"', 'to="url(#paint)"'),
    source.replace('href="#target"', 'href="file.svg#target"'),
    source.replace(
      'href="#target"',
      'xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="#target"',
    ),
    source.replace('</svg>', '<rect id="target"/></svg>'),
    source.replace(
      'begin="0s"/>',
      'begin="0s"><desc>timing metadata</desc></set>',
    ),
    source
      .replace('<symbol', '<defs><symbol')
      .replace('</symbol>', '</symbol></defs>'),
  ]
  cases.forEach((xml) => {
    const doc = parse(xml),
      original = doc.querySelector('symbol')!,
      before = doc.documentElement.outerHTML
    expect(inactiveExternalFillSet(original, doc, false, true), xml).toBe(false)
    expect(doc.documentElement.outerHTML).toBe(before)
  })
})

test('file-relative native policy qualifies constant-set controls without changing the sandbox', async () => {
  const frames = Array.from(document.querySelectorAll('iframe')),
    environment = createSVGStyleEnvironment(document)
  try {
    const policy = await environment.measurePolicy(
      () => {},
      undefined,
      undefined,
      undefined,
      true,
    )
    expect(
      policy.relativePaint === 'file'
        ? typeof policy.externalConstantFillSet
        : policy.externalConstantFillSet,
    ).toBe(policy.relativePaint === 'file' ? 'boolean' : undefined)
    const target = await environment.getDocument()
    expect(
      (target.defaultView!.frameElement as HTMLIFrameElement).getAttribute(
        'sandbox',
      ),
    ).toBe('allow-same-origin')
    expect(target.querySelectorAll('svg')).toHaveLength(0)
  } finally {
    environment.dispose()
  }
  expect(Array.from(document.querySelectorAll('iframe'))).toEqual(frames)
})

test('unqualified hit controls remain unknown and release both URLs and the owned SVG', async () => {
  const environment = createSVGStyleEnvironment(document)
  try {
    const target = await environment.getDocument(true),
      before = target.documentElement.outerHTML
    const now = Date.now
    let expired = false
    vi.spyOn(target, 'elementFromPoint').mockImplementation(() => {
      expired = true
      return null
    })
    vi.spyOn(Date, 'now').mockImplementation(() => now() + (expired ? 6000 : 0))
    const create = vi.spyOn(URL, 'createObjectURL'),
      revoke = vi.spyOn(URL, 'revokeObjectURL')
    await expect(
      detectExternalConstantFillSet(target, () => {}),
    ).rejects.toThrow(/controls did not become ready/)
    expect(create).toHaveBeenCalledTimes(2)
    expect(revoke.mock.calls.map(([url]) => url)).toEqual(
      create.mock.results.map(({ value }) => value),
    )
    expect(target.documentElement.outerHTML).toBe(before)
  } finally {
    vi.restoreAllMocks()
    environment.dispose()
  }
})

test('cancellation preserves its reason and releases probe nodes and URLs', async () => {
  const environment = createSVGStyleEnvironment(document)
  try {
    const target = await environment.getDocument(true),
      before = target.documentElement.outerHTML
    const create = vi.spyOn(URL, 'createObjectURL'),
      revoke = vi.spyOn(URL, 'revokeObjectURL'),
      reason = Error('constant-set cancelled')
    await expect(
      detectExternalConstantFillSet(target, () => {
        throw reason
      }),
    ).rejects.toBe(reason)
    expect(create).toHaveBeenCalledTimes(2)
    expect(revoke.mock.calls.map(([url]) => url)).toEqual(
      create.mock.results.map(({ value }) => value),
    )
    expect(target.documentElement.outerHTML).toBe(before)
  } finally {
    vi.restoreAllMocks()
    environment.dispose()
  }
})

test('local sibling sets and unknown native capability keep the existing measured fill', async () => {
  const environment = createSVGStyleEnvironment(document)
  try {
    const measurement = await environment.getDocument()
    const scenarios = [
      [false, false, true],
      [true, undefined, true],
      [true, true, true],
      [true, false, false],
      [true, false, true],
    ] as const
    for (let index = 0; index < scenarios.length; index += 1) {
      const [external, applied, dependenciesSafe] = scenarios[index]
      const doc = parse(),
        original = doc.querySelector('symbol')!,
        copy = original.cloneNode(true) as Element,
        before = doc.documentElement.outerHTML
      const host = document.createElementNS('http://www.w3.org/2000/svg', 'use')
      // Each scenario must release its measurement tree before the next.
      // eslint-disable-next-line no-await-in-loop
      await freezeSVGFragmentStyles(
        original,
        copy,
        doc,
        host,
        measurement,
        {
          file: false,
          page: false,
          whole: true,
          dataImports: false,
          fileLayers: 'ordered',
          importLayers: 'ordered',
          relativePaint: 'file',
          externalConstantFillSet: applied,
        },
        (text) => text,
        Object.assign(() => '', { complete: true }),
        async () => '',
        () => {},
        async () => ({ text: '', complete: true }),
        () => 'https://paint.example/assets/source.svg',
        'https://paint.example/assets/source.svg',
        external,
        dependenciesSafe,
      )
      const fill = (copy.querySelector('rect') as SVGRectElement).style.fill
      expect(
        fill.includes('https://paint.example/assets/assets/sprite.svg'),
      ).toBe(external && applied === false && dependenciesSafe)
      if (!external || applied !== false || !dependenciesSafe)
        expect(fill).toContain(
          new URL('assets/sprite.svg', measurement.baseURI).href,
        )
      expect(doc.documentElement.outerHTML).toBe(before)
    }
  } finally {
    environment.dispose()
  }
})

test('constant-set dependencies must be static self-contained rectangle patterns', () => {
  const xml =
    '<svg xmlns="http://www.w3.org/2000/svg"><defs><pattern id="paint" width="1" height="1" patternContentUnits="objectBoundingBox"><rect width="1" height="1" fill="green"/></pattern></defs></svg>'
  expect(safeConstantFillDependency(parse(xml), 'paint')).toBe(true)
  const cases = [
    xml.replace(
      '</pattern>',
      '<set href="#paint" attributeName="fill" to="red" begin="0s"/></pattern>',
    ),
    xml.replace('fill="green"', 'fill="url(other.svg#paint)"'),
    xml.replace('fill="green"', 'style="fill:green"'),
    xml.replace('</svg>', '<style>rect{fill:red}</style></svg>'),
    xml.replace('</svg>', '<script>void 0</script></svg>'),
    xml.replace('<pattern ', '<pattern href="other.svg#paint" '),
    xml.replace('</svg>', '<image href="other.svg"/></svg>'),
    xml.replace('</svg>', '<rect id="paint"/></svg>'),
  ]
  cases.forEach((value) =>
    expect(safeConstantFillDependency(parse(value), 'paint'), value).toBe(
      false,
    ),
  )
  expect(safeConstantFillDependency(parse(xml), 'missing')).toBe(false)
})

test('qualified implicit-parent constant pattern sets remain unchanged while unknown animation retains the guard', () => {
  const xml =
    '<svg xmlns="http://www.w3.org/2000/svg"><defs><pattern id="paint" width="1" height="1" patternContentUnits="objectBoundingBox"><rect id="target" width="1" height="1" fill="green"><set attributeName="fill" to="blue" begin="0s"/></rect></pattern></defs></svg>'
  const doc = parse(xml),
    before = doc.documentElement.outerHTML
  expect(safeConstantFillDependency(doc, 'paint')).toBe(false)
  expect(
    safeConstantFillDependency(
      doc,
      'paint',
      isMeasuredSafari('Unknown', 'Unknown'),
    ),
  ).toBe(false)
  expect(safeConstantFillDependency(doc, 'paint', true)).toBe(true)
  expect(doc.documentElement.outerHTML).toBe(before)
  const dormant = parse(xml.replace('begin="0s"', 'begin="indefinite"'))
  const dormantBefore = dormant.documentElement.outerHTML
  expect(safeConstantFillDependency(dormant, 'paint')).toBe(false)
  expect(safeConstantFillDependency(dormant, 'paint', true)).toBe(true)
  expect(
    safeConstantFillDependency(
      dormant,
      'paint',
      isMeasuredSafari('Unknown', 'Unknown'),
    ),
  ).toBe(false)
  expect(dormant.documentElement.outerHTML).toBe(dormantBefore)
  const unknown = [
    xml.replace('begin="0s"', 'begin="1s"'),
    xml.replace('begin="0s"', 'begin="target.click"'),
    xml.replace(
      '</svg>',
      '<script>document.querySelector("set").beginElement()</script></svg>',
    ),
    xml.replace('begin="0s"', 'begin="0s" dur="1s"'),
    xml.replace('begin="0s"', 'begin="0s" onbegin="void 0"'),
    xml.replace('attributeName="fill"', 'attributeName="stroke"'),
    xml.replace('<set ', '<set href="#target" '),
    xml.replace('to="blue"', 'to="url(other.svg#paint)"'),
    xml.replace('to="blue"', 'to="rgba(0,0,255,.5)"'),
    xml.replace(
      '/></rect>',
      '/><set attributeName="fill" to="red" begin="0s"/></rect>',
    ),
    xml.replace(
      '</pattern>',
      '<rect><animate attributeName="fill" to="red"/></rect></pattern>',
    ),
    xml.replace('</svg>', '<style>rect[fill="green"]{fill:red}</style></svg>'),
    xml.replace('<pattern ', '<pattern href="other.svg#paint" '),
  ]
  unknown.forEach((value) => {
    const input = parse(value),
      literal = input.documentElement.outerHTML
    expect(safeConstantFillDependency(input, 'paint', true), value).toBe(false)
    expect(input.documentElement.outerHTML).toBe(literal)
  })
})
