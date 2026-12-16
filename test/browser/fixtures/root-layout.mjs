let sequence = 0
const marginUnrelated = String.raw`--quoted-witness:"escaped \";{}";--uri-witness:url("data:image/svg+xml,%3Csvg/%3E");/* unrelated ;{} */`

export const rootLayoutCases = [
  ['zero-margin', 'margin:0'],
  ['margin-top16', 'margin:16px 0 0'],
  ['margin-left16', 'margin:0 0 0 16px'],
  ['margin-top-left16', 'margin:16px 0 0 16px'],
  ['margin-auto-horizontal', 'margin:0 auto'],
  ['margin-auto-flex', 'margin:auto', 'display:flex'],
  ['margin-left-percentage', 'margin:0 0 0 10%'],
  ['margin-top-percentage', 'margin:10% 0 0'],
  ['collapse-through-parent', 'margin:16px 0 0', 'display:block'],
  [
    'collapsed-child-zero-root-margin',
    'display:block;margin:0',
    'display:block',
    true,
  ],
  [
    'collapsed-child-root-margin16',
    'display:block;margin:16px 0 0',
    'display:block',
    true,
  ],
  ['contained-child-margin-control', 'display:flow-root;margin:0', '', true],
  ['negative-margin-control', 'margin:-8px 0 0 -8px'],
  ['columns', 'display:block;column-count:2', '', true],
  [
    'content-visibility-hidden',
    'display:block;content-visibility:hidden',
    '',
    true,
  ],
  [
    'content-visibility-auto',
    'display:block;content-visibility:auto',
    '',
    true,
  ],
  ['flex-through-contents', 'display:block', 'display:flex', true],
  ['grid-item', 'display:block', 'display:grid', true],
  ['contained-relative-child', 'display:flow-root', '', true],
  ['empty-prefix', 'display:block', 'display:block', true],
  ['nested-empty-prefix', 'display:block', 'display:block', true],
  ['nested-text-barrier', 'display:block', 'display:block', true],
  ['nested-whitespace-barrier', 'display:block', 'display:block', true],
  ['fieldset-content', 'display:block;min-inline-size:0', '', true],
  ['important-root', 'margin:16px'],
  ['important-child', 'display:block', '', true],
  ['nested-fieldset', 'display:block', '', true],
  ['zero-height-image', 'display:block;width:40px;height:40px'],
  ['nonzero-bottom', 'display:block', '', true],
  ['selected-logical-bottom', 'display:block', '', true],
  ['selected-priority-bottom', 'display:block', '', true],
  ['policy-logical-bottom', 'display:block', '', true],
]

function createScene(entry) {
  const stage = document.createElement('div')
  stage.style.cssText =
    'position:fixed;left:32px;top:32px;width:300px;height:240px;display:flow-root;background:white;z-index:2147483647'
  const parent = document.createElement('div')
  parent.style.cssText =
    'display:flow-root;width:240px;height:160px;margin:0;padding:0;' +
    (entry[2] || '')
  const root = document.createElement(
    entry[0] === 'fieldset-content' ? 'fieldset' : 'div',
  )
  root.id = 'root-layout-' + ++sequence
  root.style.cssText =
    'display:flex;width:160px;height:80px;margin:0;padding:0;border:0;background:red;' +
    entry[1]
  root.innerHTML = entry[3]
    ? '<div style="width:160px;height:40px;margin-top:24px;background:blue"></div><div style="width:160px;height:40px;background:red"></div>'
    : '<div style="flex:none;width:80px;height:80px;background:red"></div><div style="flex:none;width:80px;height:80px;background:blue"></div>'
  if (entry[0] === 'flex-through-contents') {
    const contents = document.createElement('div')
    contents.style.display = 'contents'
    contents.append(root)
    parent.append(contents)
  } else parent.append(root)
  if (entry[0] === 'contained-relative-child') {
    root.firstElementChild.style.position = 'relative'
    root.firstElementChild.style.top = '-24px'
  }
  if (entry[0] === 'empty-prefix') {
    const empty = document.createElement('div')
    empty.style.cssText = 'height:0;min-height:0;margin:0 0 12px'
    root.prepend(empty)
  }
  if (entry[0].startsWith('nested-') && entry[0] !== 'nested-fieldset') {
    const prefix = document.createElement('div')
    prefix.setAttribute('data-collapse-prefix', '')
    prefix.style.cssText =
      'display:block;height:0;min-height:0;margin:0 0 12px;border:0;padding:0;font-size:0;line-height:8px'
    const inner = document.createElement('div')
    inner.style.cssText =
      'display:block;height:0;min-height:0;margin:0;border:0;padding:0'
    prefix.append(
      document.createTextNode(' '),
      document.createComment('prefix'),
      inner,
    )
    if (entry[0] === 'nested-text-barrier')
      inner.append(document.createTextNode('x'))
    if (entry[0] === 'nested-whitespace-barrier') {
      inner.style.whiteSpace = 'pre'
      inner.append(document.createTextNode(' '))
    }
    root.prepend(prefix)
  }
  if (entry[0] === 'important-root' || entry[0] === 'important-child') {
    const style = document.createElement('style')
    style.textContent =
      entry[0] === 'important-root'
        ? `#${root.id}{margin:16px!important}`
        : `#${root.id}>div:first-of-type{margin-top:24px!important}`
    root.prepend(style)
  }
  if (entry[0] === 'nested-fieldset') {
    const fieldset = document.createElement('fieldset')
    fieldset.style.cssText =
      'display:block;margin:0;border:0;padding:0;min-inline-size:0'
    fieldset.append(...root.childNodes)
    root.append(fieldset)
  }
  if (entry[0] === 'zero-height-image') {
    const image = document.createElement('img')
    image.src =
      'data:image/svg+xml,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"/>',
      )
    image.style.cssText =
      'display:block;width:40px;height:0;min-height:0;overflow:visible;margin:0 0 24px;padding:0;border:0'
    const blue = document.createElement('div')
    blue.style.cssText = 'height:16px;background:blue'
    root.replaceChildren(image, blue)
  }
  if (entry[0].endsWith('-bottom')) {
    if (entry[0] === 'nonzero-bottom')
      root.firstElementChild.style.marginBottom = '12px'
    else
      root.firstElementChild.style.setProperty(
        'margin-block-end',
        '12px',
        entry[0] === 'selected-priority-bottom' ? 'important' : '',
      )
    root.lastElementChild.style.background = 'lime'
  }
  stage.append(parent)
  document.body.append(stage)
  return { stage, root }
}

function differences(a, b) {
  if (a.width !== b.width || a.height !== b.height)
    throw new Error(
      `Root-layout dimensions ${a.width}x${a.height} != ${b.width}x${b.height}`,
    )
  let count = 0
  for (let i = 0; i < a.data.length; i += 1)
    if (a.data[i] !== b.data[i]) count += 1
  return count
}

export async function checkRootLayout(api, name, readNative) {
  const entry = rootLayoutCases.find((item) => item[0] === name)
  if (!entry) throw new Error('Unknown root-layout case: ' + name)
  const { stage, root } = createScene(entry)
  const before = stage.outerHTML
  const options = { pixelRatio: 1, skipFonts: true }
  if (name === 'selected-logical-bottom')
    options.includeStyleProperties = ['margin-block-end']
  if (name === 'selected-priority-bottom') options.includeStyleProperties = []
  const calls = new Map()
  if (name === 'policy-logical-bottom')
    options.stylePropertiesForNode = (node) => {
      calls.set(node, (calls.get(node) || 0) + 1)
      return ['margin-block-end']
    }
  let preservedBottom
  let preservedPriority
  if (name.includes('bottom'))
    options.onCloneNode = (source, copy) => {
      if (source === root.firstElementChild) {
        preservedBottom = copy.style.marginBottom
        preservedPriority = copy.style.getPropertyPriority('margin-bottom')
      }
    }
  try {
    const native = await readNative(root.id)
    const actual = await api.toImageData(root, options)
    return {
      differentChannels: differences(native, actual),
      sourceUnchanged: stage.outerHTML === before,
      preservedBottom,
      preservedPriority,
      policyCalls: [...calls.values()],
    }
  } finally {
    stage.remove()
  }
}

const retainedInsetLayerOrder = '@layer retained-early, retained-late;'
const retainedImportantLayerRules = [
  '@layer retained-late{div.retained-position{left:9px!important;top:auto!important}}',
  '@layer retained-early{.retained-position{left:auto!important;top:16px!important}}',
  '@layer retained-early{.retained-position{left:24px!important}}',
]

const layersWithExternalOrder = [
  '@layer retained-late{div.retained-position{left:9px!important;top:6px!important}}',
  '@layer retained-early{.retained-position{left:24px!important;top:16px!important}}',
]

const retainedLogicalStarts =
  '.retained-position{inset-inline-start:24px!important;inset-block-start:16px!important}'

const retainedMixedInsets =
  '.retained-position{left:24px;inset-inline-start:24px;inset-block-start:16px}'

const retainedHorizontalInsets =
  '.retained-position{writing-mode:horizontal-tb!important;left:24px;inset-inline-start:24px;inset-block-start:16px}'

const retainedInsetCases = {
  'retained-cascade-old-important': {
    authorRule: 'left:9px;top:6px',
    shift: [0, 0],
  },
  'retained-cascade-author-important': {
    authorRule: 'left:9px!important;top:6px!important',
    authorInline: ['left', '21px'],
    shift: [9, 6],
  },
  'retained-cascade-opposite-edges': {
    authorRule: 'right:12px!important;bottom:9px',
    shift: [-12, -9],
  },
  'retained-cascade-same-value-inline': {
    authorInline: ['left', '24px', 'important'],
    shift: [24, 0],
  },
  'retained-cascade-inline-options': {
    sourceInline: true,
    optionsStyle: { right: '12px', bottom: '9px' },
    shift: [-12, -9],
  },
  'retained-cascade-css-text-fallback': {
    sourceInline: true,
    originalRule: '.retained-position{left:9px;top:6px}',
    optionsStyle: {
      cssText:
        'display:block;position:absolute;width:160px;height:80px;background:#173b73',
    },
    shift: [9, 6],
  },
  'retained-cascade-inline-removal-fallback': {
    sourceInline: true,
    authorRemove: 'left',
    authorRule: 'left:9px!important',
    shift: [9, 16],
  },
  'retained-cascade-logical-fallback': {
    authorInline: ['inset-inline-start', '9px'],
    shift: [24, 16],
  },
  'retained-cascade-external-fallback': {
    outsideRule: 'left:7px!important;top:5px!important',
    shift: [24, 16],
  },
  'retained-cascade-external-nested-fallback': {
    outsideRule: '.unmatched{color:red}left:7px!important;top:5px!important',
    shift: [24, 16],
  },
  'retained-cascade-cssom-edit-fallback': {
    cssomPosition: [7, 5],
    shift: [24, 16],
  },
  'retained-cascade-author-media-fallback': {
    authorMedia: '(max-width: 200px)',
    authorRule: 'right:12px!important;top:6px!important',
    shift: [24, 6],
  },
  'retained-layer-important-order': {
    sourceRules: [retainedInsetLayerOrder, ...retainedImportantLayerRules],
    shift: [0, 0],
  },
  'retained-layer-normal-order': {
    sourceRules: [
      retainedInsetLayerOrder,
      '@layer retained-late{.retained-position{left:24px;top:16px}}',
      '@layer retained-early{div.retained-position{left:auto;top:6px}}',
    ],
    shift: [0, 0],
  },
  'retained-layer-explicit-options': {
    sourceRules: [
      '@layer retained{.retained-position{left:24px;top:16px!important}}',
    ],
    optionsStyle: { left: '9px' },
    shift: [9, 0],
  },
  'retained-layer-external-order': {
    sourceRules: layersWithExternalOrder,
    outsideCSS: retainedInsetLayerOrder,
    shift: [9, 6],
  },
  'retained-layer-filtered-order': {
    sourceRules: [retainedInsetLayerOrder, ...layersWithExternalOrder],
    filterFirstSheet: true,
    shift: [9, 6],
  },
  'retained-layer-anonymous-fallback': {
    sourceRules: [
      '@layer{.retained-position{left:24px!important;top:16px!important}}',
    ],
    shift: [24, 16],
  },
  'retained-layer-hook-fallback': {
    sourceRules: [retainedInsetLayerOrder, ...retainedImportantLayerRules],
    readLeftInHook: true,
    shift: [24, 16],
  },
  'retained-logical-horizontal': {
    sourceRules: [retainedLogicalStarts],
    shift: [0, 0],
  },
  'retained-logical-hook-color': {
    sourceRules: [
      retainedLogicalStarts,
      '.retained-recolored{background-color:#057864!important}',
    ],
    authorClass: 'retained-recolored',
    shift: [0, 0],
  },
  'retained-logical-hook-same-physical': {
    sourceRules: [retainedLogicalStarts],
    authorInline: ['left', '24px', 'important'],
    shift: [24, 0],
  },
  'retained-logical-hook-new-logical': {
    sourceRules: [retainedLogicalStarts],
    authorInline: ['inset-inline-start', '9px', 'important'],
    shift: [9, 0],
  },
  'retained-logical-hook-authored-flow': {
    sourceRules: [retainedLogicalStarts],
    authorInline: ['writing-mode', 'vertical-lr', 'important'],
    shift: [16, 24],
  },
  'retained-logical-upright': {
    sourceRules: [retainedLogicalStarts],
    sourceStyle: {
      direction: 'rtl',
      writingMode: 'vertical-rl',
      textOrientation: 'upright',
    },
    shift: [0, 0],
  },
  'retained-mixed-logical-order': {
    sourceRules: [
      '.retained-position{left:auto!important;inset-inline-start:24px!important;inset-block-start:16px!important}',
    ],
    optionsStyle: { right: '0px' },
    shift: [0, 0],
  },
  'retained-mixed-auto-fallback': {
    sourceRules: [
      '.retained-position{inset-inline-start:24px!important;left:auto!important;inset-block-start:16px!important}',
    ],
    optionsStyle: { right: '0px' },
    shift: [0, 16],
  },
  'retained-mixed-same-value-option': {
    sourceRules: [retainedMixedInsets],
    optionsStyle: { insetInlineStart: '24px' },
    shift: [24, 0],
  },
  'retained-mixed-hook-color': {
    sourceRules: [
      retainedMixedInsets,
      '.retained-recolored{background-color:#057864!important}',
    ],
    authorClass: 'retained-recolored',
    shift: [0, 0],
  },
  'retained-mixed-hook-same-physical': {
    sourceRules: [retainedMixedInsets],
    authorInline: ['left', '24px'],
    shift: [24, 0],
  },
  'retained-mixed-hook-same-logical': {
    sourceRules: [retainedMixedInsets],
    authorInline: ['inset-inline-start', '24px'],
    shift: [24, 0],
  },
  'retained-mixed-hook-new-logical': {
    sourceRules: [retainedMixedInsets],
    authorInline: ['inset-inline-start', '9px'],
    shift: [9, 0],
  },
  'retained-mixed-ambiguous-alias': {
    sourceRules: [
      '.retained-position{left:24px;right:24px;inset-inline-start:24px;top:16px}',
    ],
    shift: [0, 0],
  },
  'retained-mixed-ambiguous-priority': {
    sourceRules: [
      '.retained-position{left:24px;right:24px;inset-inline-start:24px!important;top:16px}',
    ],
    shift: [24, 16],
  },
  'retained-mixed-changing-flow': {
    sourceStyle: { writingMode: 'vertical-rl' },
    sourceRules: [retainedHorizontalInsets],
    shift: [0, 0],
  },
  'retained-mixed-serialized-flow': {
    sourceStyle: { writingMode: 'vertical-rl' },
    sourceRules: [
      retainedHorizontalInsets,
      '*|svg .retained-position{writing-mode:vertical-rl!important}',
    ],
    shift: [24, 16],
  },
  'retained-mixed-serialized-flow-webkit': {
    sourceStyle: { writingMode: 'vertical-rl' },
    sourceRules: [
      retainedHorizontalInsets,
      '*|svg .retained-position{-webkit-writing-mode:vertical-rl!important}',
    ],
    shift: [24, 16],
  },
  'retained-mixed-authored-flow': {
    sourceRules: [
      '.retained-position{writing-mode:horizontal-tb;left:24px;inset-inline-start:24px;inset-block-start:16px}',
    ],
    optionsStyle: { writingMode: 'vertical-rl' },
    shift: [24, 16],
  },
  'retained-mixed-upright-bottom': {
    sourceRules: [
      '.retained-position{left:12px;inset-inline-start:24px;inset-block-start:16px}',
    ],
    sourceStyle: {
      direction: 'rtl',
      writingMode: 'vertical-rl',
      textOrientation: 'upright',
    },
    optionsStyle: { bottom: '24px' },
    shift: [0, -24],
  },
}

export async function checkRootInsets(api, kind, readNative) {
  if (kind.startsWith('fixed-hook-'))
    return checkFixedRootHooks(api, kind, readNative)
  if (kind.startsWith('fixed-nested-anchor'))
    return checkFixedRootPlacement(api, kind.slice('fixed-'.length), readNative)
  if (kind.startsWith('fixed-') || kind === 'zero-fixed-hook')
    return checkFixedRootInsets(api, kind, readNative)
  const relative = kind === 'external-logical' || kind === 'relative-end'
  const zeroOrigin = kind.startsWith('zero-')
  const retained = retainedInsetCases[kind]
  const { stage, root } = createScene([
    'positioned-root',
    `display:block;position:${relative ? 'relative' : 'absolute'};background:#173b73`,
  ])
  root.firstElementChild.style.cssText =
    'position:absolute;left:29px;top:13px;width:23px;height:17px;background:#e33a5c'
  root.lastElementChild.style.cssText =
    'position:absolute;left:91px;top:33px;width:37px;height:33px;background:#e8cc13'
  let filteredSheet
  if (retained) {
    const rules = retained.sourceRules || [
      retained.originalRule ||
        (retained.sourceInline
          ? '.retained-position{color:#173b73}'
          : '.retained-position{left:24px!important;top:16px!important}'),
    ]
    const sheets = rules.map((css) => {
      const sheet = document.createElement('style')
      sheet.textContent = css
      return sheet
    })
    root.className = 'retained-position'
    Object.assign(root.style, retained.sourceStyle)
    if (!retained.cssomPosition && !retained.sourceRules)
      root.firstElementChild.className = 'retained-position'
    root.prepend(...sheets)
    if (retained.filterFirstSheet) filteredSheet = sheets[0]
    if (retained.cssomPosition) {
      const [left, top] = retained.cssomPosition
      const style = sheets[0].sheet.cssRules[0].style
      style.setProperty('left', `${left}px`, 'important')
      style.setProperty('top', `${top}px`, 'important')
    }
    if (retained.sourceInline) {
      root.style.setProperty('left', '24px', 'important')
      root.style.setProperty('top', '16px', 'important')
    }
    if (retained.outsideRule || retained.outsideCSS) {
      const outside = document.createElement('style')
      outside.textContent =
        retained.outsideCSS || `#${root.id}{${retained.outsideRule}}`
      stage.prepend(outside)
    }
  } else if (kind === 'external-logical') {
    root.style.direction = 'rtl'
    const style = document.createElement('style')
    style.textContent = `#${root.id}{inset-inline-start:-24px;inset-block-start:16px}`
    stage.prepend(style)
  } else if (kind === 'relative-end') {
    root.style.right = '-24px'
    root.style.bottom = '-16px'
  } else if (kind === 'absolute-auto-size') {
    root.style.width = 'auto'
    root.style.height = 'auto'
    root.style.inset = '16px 116px 144px 24px'
  } else if (kind === 'retained-winner-switch') {
    const style = document.createElement('style')
    style.textContent = `#${root.id}.back{left:12px!important;top:6px!important}#${root.id}.front{left:24px!important;top:16px!important}`
    root.className = 'back front'
    root.prepend(style)
  } else {
    root.style.setProperty('left', zeroOrigin ? '0px' : '24px', 'important')
    root.style.setProperty('top', zeroOrigin ? '0px' : '16px', 'important')
  }
  const options = { pixelRatio: 1, skipFonts: true }
  let x = 0
  let y = 0
  let hookLeft
  if (retained) {
    ;[x, y] = retained.shift
    options.style = retained.optionsStyle
    if (filteredSheet) options.filter = (node) => node !== filteredSheet
    if (retained.readLeftInHook) {
      options.onClone = ({ root: copy }) => {
        hookLeft = copy.style.left
        copy.lastElementChild.style.backgroundColor =
          hookLeft === '24px' ? '#e8cc13' : '#5b2da8'
        const style = copy.ownerDocument.createElement('style')
        style.textContent = '@layer{.retained-position{top:6px!important}}'
        copy.append(style)
      }
    } else if (
      retained.authorClass ||
      retained.authorInline ||
      retained.authorRemove ||
      retained.authorRule
    )
      options.onClone = ({ root: copy }) => {
        if (retained.authorClass) copy.classList.add(retained.authorClass)
        if (retained.authorRemove)
          copy.style.removeProperty(retained.authorRemove)
        if (retained.authorInline)
          copy.style.setProperty(...retained.authorInline)
        if (retained.authorRule) {
          const style = copy.ownerDocument.createElement('style')
          if (retained.authorMedia) style.media = retained.authorMedia
          style.textContent = `#${copy.id}{${retained.authorRule}}`
          copy.append(style)
        }
      }
  } else if (kind.endsWith('options-end')) {
    options.style = { right: '12px', bottom: '9px' }
    x = -12
    y = -9
  } else if (kind.endsWith('clone-logical-end')) {
    options.onClone = ({ root: copy }) => {
      copy.style.insetInlineEnd = '12px'
      copy.style.insetBlockEnd = '9px'
    }
    x = -12
    y = -9
  } else if (kind === 'node-same-value') {
    options.onCloneNode = (source, copy) => {
      if (source === root) {
        copy.style.setProperty('left', '24px', 'important')
        copy.style.setProperty('top', '16px', 'important')
      }
    }
    x = 24
    y = 16
  } else if (kind === 'retained-winner-switch') {
    options.onClone = ({ root: copy }) => copy.classList.remove('front')
    x = 12
    y = 6
  }
  try {
    const native = await readNative(root.id)
    const before = stage.outerHTML
    const rect = root.getBoundingClientRect()
    const outer = stage.getBoundingClientRect()
    const canvas = document.createElement('canvas')
    canvas.width = native.width
    canvas.height = native.height
    const context = canvas.getContext('2d')
    let reference = native
    if (retained?.authorClass) {
      const recolored = root.cloneNode(true)
      recolored.id += '-recolored'
      recolored.classList.add(retained.authorClass)
      stage.append(recolored)
      try {
        reference = await readNative(recolored.id)
      } finally {
        recolored.remove()
      }
    }
    context.putImageData(reference, x, y)
    const expected = context.getImageData(0, 0, native.width, native.height)
    const actual = await api.toImageData(root, options)
    let serializedFlowInsets
    let prefixedWritingModeSupported
    if (kind.startsWith('retained-mixed-serialized-flow')) {
      const url = await api.toSvg(root, options)
      const markup = decodeURIComponent(url.slice(url.indexOf(',') + 1))
      const svg = new DOMParser().parseFromString(markup, 'image/svg+xml')
      const style = svg.getElementById(root.id).style
      serializedFlowInsets = [style.left, style.top]
      prefixedWritingModeSupported = CSS.supports('-webkit-writing-mode', 'vertical-rl')
    }
    const live = await readNative(root.id)
    const after = root.getBoundingClientRect()
    return {
      sourceBox: [rect.x - outer.x, rect.y - outer.y, rect.width, rect.height],
      hookLeft,
      serializedFlowInsets,
      prefixedWritingModeSupported,
      sourceMatchesAuthorMedia: retained?.authorMedia
        ? matchMedia(retained.authorMedia).matches
        : undefined,
      differentChannels: differences(expected, actual),
      nativeDifferentChannels: differences(native, live),
      sourceUnchanged:
        stage.outerHTML === before &&
        rect.x === after.x &&
        rect.y === after.y &&
        rect.width === after.width &&
        rect.height === after.height,
    }
  } finally {
    stage.remove()
  }
}

function createFixedRootScene(left = 24, top = 16) {
  const { stage, root } = createScene([
    'positioned-fixed-root',
    `display:block;position:absolute;left:${left}px;top:${top}px;background:#173b73`,
  ])
  const fixed = root.firstElementChild
  fixed.style.cssText =
    'position:fixed;width:23px;height:17px;left:90px;top:70px;background:#e33a5c'
  root.lastElementChild.style.cssText =
    'position:absolute;left:91px;top:33px;width:37px;height:33px;background:#e8cc13'
  return { stage, root, fixed }
}

async function checkFixedRootHooks(api, kind, readNative) {
  const { stage, root, fixed } = createFixedRootScene()
  fixed.id = root.id + '-fixed'
  const translated = kind.includes('-translated-')
  if (translated) fixed.style.transform = 'translate(7px, 4px)'
  const color = '#0e895b'
  const background = '#173b73'
  const rebased = /-(?:color|same)$/.test(kind)
  const seen = { root: [], fixed: [] }
  const nativeSet = CSSStyleDeclaration.prototype.setProperty
  const edit = (layoutRoot, node, stylesheet) => {
    node.style.backgroundColor = color
    if (kind.endsWith('-same'))
      Reflect.apply(nativeSet, node.style, ['left', '90px'])
    if (kind.endsWith('-110')) node.style.left = '110px'
    if (kind.endsWith('-transform')) node.style.transform = 'translate(9px, -3px)'
    if (kind.endsWith('-axis')) {
      node.style.left = 'auto'
      node.style.right = '27px'
    }
    if (!layoutRoot) return
    if (kind.endsWith('-margin')) layoutRoot.style.marginLeft = '16px'
    if (kind.endsWith('-anchor')) layoutRoot.style.transform = 'translateZ(0)'
    if (kind.endsWith('-stylesheet')) {
      if (!stylesheet) node.style.left = '110px'
      else {
        const sheet = layoutRoot.ownerDocument.createElement('style')
        sheet.textContent = `#${node.id}{left:110px!important}`
        layoutRoot.prepend(sheet)
      }
    }
  }
  const options = {
    pixelRatio: 1,
    skipFonts: true,
    backgroundColor: background,
  }
  if (kind.startsWith('fixed-hook-node-')) {
    options.onCloneNode = (original, copy) => {
      if (original === root) seen.root = [copy.style.left, copy.style.top]
      if (original === fixed) {
        seen.fixed = [copy.style.left, copy.style.top]
        edit(undefined, copy, false)
      }
    }
  } else {
    options.onClone = ({ root: copy }) => {
      const node = copy.firstElementChild
      seen.root = [copy.style.left, copy.style.top]
      seen.fixed = [node.style.left, node.style.top]
      edit(copy, node, true)
    }
  }
  const renderer = api.createRenderer()
  let capture
  try {
    const before = stage.outerHTML
    const native = await readNative(root.id)
    const { x, y, width, height } = root.getBoundingClientRect()
    const outer = stage.getBoundingClientRect()
    const box = fixed.getBoundingClientRect()
    const fixedAnchor = fixed.offsetParent ? 'inside' : 'viewport'
    let expected
    if (rebased) {
      const originalStyle = fixed.getAttribute('style')
      try {
        fixed.style.backgroundColor = color
        expected = await readNative(root.id)
      } finally {
        fixed.setAttribute('style', originalStyle)
      }
    } else {
      // A real, cropped containing block renders the fallback at its retained
      // coordinates, including the root origin and any authored anchor.
      const viewport = document.createElement('div')
      viewport.id = root.id + '-expected'
      viewport.style.cssText =
        'position:absolute;left:0;top:128px;width:160px;height:80px;overflow:hidden;transform:translateZ(0);background:' +
        background
      const reference = root.cloneNode(true)
      reference.id += '-native'
      const node = reference.firstElementChild
      node.id += '-native'
      edit(reference, node, false)
      viewport.append(reference)
      stage.append(viewport)
      try {
        expected = await readNative(viewport.id)
      } finally {
        viewport.remove()
      }
    }
    capture = await renderer.capture(root, options)
    const actual = await capture.toImageData()
    const url = await capture.toSvg()
    const markup = decodeURIComponent(url.slice(url.indexOf(',') + 1))
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml')
    const rootStyle = doc.getElementById(root.id).style
    const fixedStyle = doc.getElementById(fixed.id).style
    const left = kind.endsWith('-110')
      ? '110px'
      : kind.endsWith('-axis')
        ? 'auto'
        : '90px'
    const transform = translated ? new DOMMatrix(fixedStyle.transform) : undefined
    const translation = kind.endsWith('-transform') ? [9, -3] : [7, 4]
    const live = await readNative(root.id)
    const after = root.getBoundingClientRect()
    return {
      sourceBox: [x - outer.x, y - outer.y, width, height],
      fixedAnchor,
      seen,
      placement: {
        root: [rootStyle.left, rootStyle.top, rootStyle.marginLeft],
        fixed: [fixedStyle.left, fixedStyle.top, fixedStyle.right],
      },
      placementMatches:
        rootStyle.left === (rebased ? '' : '24px') &&
        rootStyle.top === (rebased ? '' : '16px') &&
        fixedStyle.left === (rebased ? `${box.x - x - (translated ? 7 : 0)}px` : left) &&
        fixedStyle.top === (rebased ? `${box.y - y - (translated ? 4 : 0)}px` : '70px') &&
        (!transform || (transform.e === translation[0] && transform.f === translation[1])) &&
        (!kind.endsWith('-axis') || fixedStyle.right === '27px') &&
        (!kind.endsWith('-margin') || rootStyle.marginLeft === '16px'),
      differentChannels: differences(expected, actual),
      nativeDifferentChannels: differences(native, live),
      sourceUnchanged:
        stage.outerHTML === before &&
        x === after.x &&
        y === after.y &&
        width === after.width &&
        height === after.height,
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    stage.remove()
  }
}

async function checkFixedRootInsets(api, kind, readNative) {
  const authorAnchor = kind === 'zero-fixed-hook'
  const { stage, root, fixed } = authorAnchor
    ? createFixedRootScene(0, 0)
    : createFixedRootScene()
  if (kind === 'fixed-viewport-end')
    fixed.style.inset = 'auto calc(100% - 112px) calc(100% - 94px) auto'
  if (kind === 'fixed-viewport-auto-size') {
    fixed.style.width = fixed.style.height = 'auto'
    fixed.style.inset = '72px calc(100% - 105px) calc(100% - 92px) 80px'
  }
  if (kind === 'fixed-external-contained') {
    stage.style.contain = 'layout'
    fixed.style.inset = '10px auto auto 13px'
    fixed.style.margin = '3px 2px 0 5px'
  }
  if (kind === 'fixed-external-translated') {
    stage.style.transform = 'translate(12px, -5px)'
    root.style.position = 'relative'
    fixed.style.inset = 'auto 177px 155px auto'
  }
  if (kind.endsWith('-child-translated')) {
    if (kind.startsWith('fixed-external-')) stage.style.contain = 'layout'
    fixed.style.transform = 'translate(7px, 4px)'
  }
  if (kind === 'fixed-multiple') {
    const second = fixed.cloneNode()
    second.style.inset = '98px auto auto 207px'
    second.style.background = '#a4d759'
    root.append(second)
  }

  const options = { pixelRatio: 1, skipFonts: true }
  try {
    const native = await readNative(root.id)
    const before = stage.outerHTML
    const rect = root.getBoundingClientRect()
    const outer = stage.getBoundingClientRect()
    const fixedBox = fixed.getBoundingClientRect()
    const offsetParent = fixed.offsetParent
    let expected = native
    let authorFixedAnchor
    if (authorAnchor) {
      options.onClone = ({ root: copy }) => {
        copy.style.transform = 'translateZ(0)'
      }
      const nativeAuthorAnchor = root.cloneNode(true)
      nativeAuthorAnchor.id += '-author'
      nativeAuthorAnchor.style.left = '184px'
      nativeAuthorAnchor.style.transform = 'translateZ(0)'
      stage.append(nativeAuthorAnchor)
      try {
        authorFixedAnchor =
          nativeAuthorAnchor.firstElementChild.offsetParent ===
          nativeAuthorAnchor
        expected = await readNative(nativeAuthorAnchor.id)
      } finally {
        nativeAuthorAnchor.remove()
      }
    }
    const actual = await api.toImageData(root, options)
    const live = await readNative(root.id)
    const after = root.getBoundingClientRect()
    const fixedAfter = fixed.getBoundingClientRect()
    return {
      sourceBox: [rect.x - outer.x, rect.y - outer.y, rect.width, rect.height],
      fixedBox: [
        fixedBox.x - rect.x,
        fixedBox.y - rect.y,
        fixedBox.width,
        fixedBox.height,
      ],
      fixedAnchor:
        offsetParent === stage ? 'outer' : offsetParent ? 'inside' : 'viewport',
      authorFixedAnchor,
      differentChannels: differences(expected, actual),
      nativeDifferentChannels: differences(native, live),
      sourceUnchanged:
        stage.outerHTML === before &&
        rect.x === after.x &&
        rect.y === after.y &&
        rect.width === after.width &&
        rect.height === after.height &&
        fixedBox.x === fixedAfter.x &&
        fixedBox.y === fixedAfter.y &&
        fixedBox.width === fixedAfter.width &&
        fixedBox.height === fixedAfter.height &&
        fixed.offsetParent === offsetParent,
    }
  } finally {
    stage.remove()
  }
}

const fixedFallbackStyles = {
  'fractional-root': { root: 'left:24.5px;top:16.5px' },
  'fractional-child': { fixed: 'left:90.5px;top:70.5px;width:22.5px' },
  'fractional-ancestor': {
    stage: 'transform:translate(.5px,.5px)',
    root: 'left:23.5px;top:15.5px',
    fixed: 'left:89.5px;top:63.5px',
  },
  'root-anchor': { root: 'contain:layout' },
  'nested-anchor': {},
  'nested-anchor-only': {},
  'nested-anchor-scaled': {},
  'child-fractional-transform': {
    fixed: 'left:89.75px;transform:translate(7.25px,4px)',
  },
  'child-scale-transform': { fixed: 'transform:scale(2);transform-origin:0 0' },
}

export async function checkFixedRootPlacement(api, kind, readNative) {
  const { stage, root, fixed } = createFixedRootScene()
  const overrides = fixedFallbackStyles[kind]
  stage.style.cssText += ';' + (overrides.stage || '')
  root.style.cssText += ';' + (overrides.root || '')
  fixed.style.cssText += ';' + (overrides.fixed || '')
  const nestedAnchor = kind.startsWith('nested-anchor')
  const rebased = nestedAnchor && kind !== 'nested-anchor-scaled'
  const onlyLocal = kind === 'nested-anchor-only'
  const markers = onlyLocal ? [] : [fixed]
  if (nestedAnchor) {
    const local = document.createElement('div')
    local.style.cssText =
      'position:absolute;left:38px;top:16px;width:72px;height:42px;transform:translateZ(0)'
    if (kind === 'nested-anchor-scaled') local.style.transform = 'scale(2)'
    const nested = fixed.cloneNode()
    nested.style.inset = '9px auto auto 12px'
    if (onlyLocal) fixed.remove()
    local.append(nested)
    root.append(local)
    markers.push(nested)
  }
  markers.forEach((node, index) => (node.id = root.id + '-fixed-' + index))
  const nodes = [root, ...markers]
  const geometry = () =>
    nodes.map((node) => {
      const box = node.getBoundingClientRect()
      return [box.x, box.y, box.width, box.height]
    })
  const anchor = (node) => {
    const parent = node.offsetParent
    if (parent === stage) return 'outer'
    if (parent === root) return 'root'
    return parent ? 'nested' : 'viewport'
  }
  const placement = (style) =>
    ['position', 'left', 'top', 'transform'].map((name) =>
      style.getPropertyValue(name),
    )
  const options = { pixelRatio: rebased ? 1 : 2, skipFonts: true }
  const renderer = api.createRenderer()
  let capture
  try {
    const sourceNative = await readNative(root.id)
    const before = stage.outerHTML
    const sourceGeometry = geometry()
    const sourceAnchors = markers.map(anchor)
    const sourcePlacement = nodes.map((node) =>
      placement(getComputedStyle(node)),
    )
    capture = await renderer.capture(root, options)
    const encoded = await capture.toSvg()
    const snapshot = new DOMParser().parseFromString(
      decodeURIComponent(encoded.slice(encoded.indexOf(',') + 1)),
      'image/svg+xml',
    )
    const frozenPlacement = nodes.map((node) =>
      placement(snapshot.getElementById(node.id).style),
    )
    // A clone hook preserves the prior fixed placement. The no-op hook keeps
    // the same DOM and gives the default path an independent fallback control.
    const legacy = await api.toImageData(root, { ...options, onClone() {} })
    const actual = await capture.toImageData()
    const after = await readNative(root.id)
    const [x, y, width, height] = sourceGeometry[0]
    const outer = stage.getBoundingClientRect()
    const legacyDifferentChannels = differences(legacy, actual)
    return {
      sourceBox: [x - outer.x, y - outer.y, width, height],
      pixelAligned: sourceGeometry.map((box) => box.every(Number.isInteger)),
      sourceAnchors,
      sourcePlacement,
      frozenPlacement,
      expectedPlacement: rebased
        ? sourcePlacement.map((entry, index) => {
            if (index === 0) return [entry[0], '', '', entry[3]]
            if (sourceAnchors[index - 1] === 'nested') return entry
            const [left, top] = sourceGeometry[index]
            return [entry[0], `${left - x}px`, `${top - y}px`, entry[3]]
          })
        : sourcePlacement,
      nativeDifferentChannels: differences(sourceNative, after),
      differentChannels: rebased
        ? differences(sourceNative, actual)
        : legacyDifferentChannels,
      legacyDifferentChannels,
      sourceUnchanged:
        stage.outerHTML === before &&
        JSON.stringify(sourceGeometry) === JSON.stringify(geometry()) &&
        sourceAnchors.every((value, index) => value === anchor(markers[index])),
    }
  } finally {
    capture?.dispose()
    renderer.dispose()
    stage.remove()
  }
}

export async function checkRootLayoutIntent(api, kind, readNative, record) {
  const childIntent = kind.startsWith('child-')
  const { stage, root } = createScene([
    'intent',
    (childIntent ? 'display:block;' : '') + 'margin:16px',
    '',
    childIntent,
  ])
  const sourceChild = root.firstElementChild
  const before = stage.outerHTML
  const options = { pixelRatio: 1, skipFonts: true }
  const transform = kind.startsWith('transform-') ? kind.slice(10) : ''
  const margin = kind.endsWith('-zero') ? '0px' : '16px'
  if (kind === 'style-margin' || kind === 'style-zero')
    options.style = { margin }
  else if (kind === 'clone-margin' || kind === 'clone-zero')
    options.onClone = ({ root: copy }) => {
      copy.style.margin = margin
    }
  else if (kind === 'node-margin' || kind === 'node-zero')
    options.onCloneNode = (source, copy) => {
      if (source === root) copy.style.margin = margin
    }
  else if (kind === 'style-logical')
    options.style = { marginBlockStart: '16px', marginInlineStart: '16px' }
  else if (kind === 'clone-logical')
    options.onClone = ({ root: copy }) => {
      copy.style.marginBlockStart = '16px'
      copy.style.marginInlineStart = '16px'
    }
  else if (kind === 'node-logical')
    options.onCloneNode = (source, copy) => {
      if (source !== root) return
      copy.style.marginBlockStart = '16px'
      copy.style.marginInlineStart = '16px'
    }
  else if (childIntent)
    options.onCloneNode = (source, copy) => {
      if (source !== sourceChild) return
      if (kind === 'child-physical') copy.style.marginTop = '16px'
      else copy.style.marginBlockStart = '16px'
    }
  else if (kind === 'clone-physical-important')
    options.onClone = ({ root: copy }) => {
      copy.style.setProperty('margin-top', '0px', 'important')
      copy.style.marginBlockStart = '16px'
      copy.style.marginInlineStart = '16px'
    }
  else if (kind === 'clone-new-style')
    options.onClone = ({ root: copy }) => {
      const style = copy.ownerDocument.createElement('style')
      style.textContent = `#${copy.id}{margin:16px!important}`
      copy.append(style)
    }
  else if (transform) options.style = { transform }
  else if (kind === 'border-dimensions') {
    root.style.border = '2px solid lime'
    root.style.boxSizing = 'border-box'
    options.width = 120
    options.height = 60
    options.style = { margin: '16px', transform: 'translateX(8px)' }
  } else throw new Error('Unknown intent: ' + kind)
  if (kind === 'child-logical-zero-root') options.style = { margin: '0' }
  // Independent normal DOM viewport: the external source margin is absent;
  // only the declared user override is applied. White is an opaque RGB oracle.
  const shell = document.createElement('div')
  shell.id = root.id + '-oracle'
  const width = options.width || root.offsetWidth
  const height = options.height || root.offsetHeight
  shell.style.cssText = `position:absolute;left:0;top:0;display:flow-root;width:${width}px;height:${height}px;overflow:hidden;background:white`
  const expected = root.cloneNode(true)
  expected.removeAttribute('id')
  expected.style.margin = transform || childIntent ? '0' : margin
  if (kind === 'clone-physical-important') expected.style.margin = '0 0 0 16px'
  if (childIntent) expected.firstElementChild.style.marginTop = '16px'
  if (options.width) expected.style.width = options.width + 'px'
  if (options.height) expected.style.height = options.height + 'px'
  if (transform) expected.style.transform = transform
  if (kind === 'border-dimensions') expected.style.transform = 'translateX(8px)'
  shell.append(expected)
  stage.append(shell)
  const sourceBeforeCapture = root.outerHTML
  const renderer = api.createRenderer()
  try {
    const native = await readNative(shell.id)
    shell.remove()
    const capture = await renderer.capture(root, options)
    const actual = await capture.toImageData()
    const canvas = document.createElement('canvas')
    canvas.width = actual.width
    canvas.height = actual.height
    const context = canvas.getContext('2d')
    context.putImageData(actual, 0, 0)
    context.globalCompositeOperation = 'destination-over'
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    const opaque = context.getImageData(0, 0, canvas.width, canvas.height)
    let alphaDifferentPixels = 0
    for (let y = 0; y < actual.height; y += 1) {
      for (let x = 0; x < actual.width; x += 1) {
        let transparent
        if (kind.endsWith('-zero') || transform === 'scale(2)')
          transparent = false
        else if (transform === 'scale(0.5)')
          transparent = x < 40 || x >= 120 || y < 20 || y >= 60
        else if (transform === 'translateX(8px)') transparent = x < 8
        else if (kind === 'border-dimensions') transparent = x < 24 || y < 16
        else if (kind === 'clone-physical-important') transparent = x < 16
        else if (childIntent) transparent = y < 16
        else transparent = x < 16 || y < 16
        if (
          actual.data[4 * (y * actual.width + x) + 3] !==
          (transparent ? 0 : 255)
        )
          alphaDifferentPixels += 1
      }
    }
    const differentChannels = differences(native, opaque)
    if (differentChannels && record) {
      const png = (image) => {
        const buffer = document.createElement('canvas')
        buffer.width = image.width
        buffer.height = image.height
        buffer.getContext('2d').putImageData(image, 0, 0)
        return buffer.toDataURL('image/png').split(',')[1]
      }
      await record({
        engine: 'root-layout',
        kind: kind + '-' + crypto.randomUUID(),
        userAgent: navigator.userAgent,
        nativeDifferentChannels: differentChannels,
        native: png(native),
        capture: png(actual),
        frozenSVG: await capture.toSvg(),
        sourceHTML: sourceBeforeCapture,
        alphaDifferentPixels,
      })
    }
    return {
      differentChannels,
      sourceUnchanged: root.outerHTML === sourceBeforeCapture,
      sourceBeforeSetup: before,
      topLeftAlpha: actual.data[3],
      alphaDifferentPixels,
    }
  } finally {
    renderer.dispose()
    stage.remove()
  }
}

export const rootMarginCascadeCases = [
  'color-only',
  'loser-winner',
  'equal-loser-winner',
  'new-rule16',
  'inline0',
  'inline16',
  'inline24',
  'style-text16',
  'mixed-normal-important',
  'normal-loser-winner',
  'non-target-insert',
  'selected-margin',
  'selected-no-margin',
  'named-form',
  'initially-unmatched',
  'child-shorthand',
  'layer',
  'layer-order-important',
  'layer-order-normal',
  'layer-unlayered-important',
  'layer-anonymous-important',
  'layer-nested-important',
  'layer-new-rule16',
  'layer-unwrap',
  'layer-document-order',
  'layer-embedded-mask',
  'unknown-style-attribute',
  'removed-style-new16',
  'late-layer',
  'unknown-late-duplicate',
  'comments-uri',
]

export async function checkRootMarginCascade(api, kind, readNative, record) {
  const unsupported = kind.startsWith('unknown-')
  const scene = document.createElement('div')
  scene.style.cssText =
    'position:fixed;left:32px;top:32px;width:300px;height:240px;display:flow-root;background:white;z-index:2147483647'
  const root = document.createElement(kind === 'named-form' ? 'form' : 'div')
  root.id = 'root-cascade-' + ++sequence
  root.className = 'a b'
  root.style.cssText =
    'position:relative;display:flex;width:160px;height:80px;margin:0;padding:0;border:0;background:red'
  root.innerHTML =
    '<div style="flex:none;width:80px;height:80px;background:red"></div><div style="flex:none;width:80px;height:80px;background:blue"></div>'
  if (kind === 'child-shorthand') {
    root.style.display = 'block'
    root.innerHTML =
      '<div style="width:160px;height:40px;background:blue"></div><div style="width:160px;height:40px;background:lime"></div>'
  }
  if (kind === 'initially-unmatched') root.className = 'old'
  const externalLayerOrder =
    kind === 'layer-document-order'
      ? document.createElement('style')
      : undefined
  if (externalLayerOrder) {
    externalLayerOrder.textContent = '@layer late,early;'
    document.head.append(externalLayerOrder)
  }
  const sourceStyle = document.createElement('style')
  const a = `#${root.id}.a`,
    b = `#${root.id}.b`
  const maskWidth = 112
  const maskURL =
    kind === 'layer-embedded-mask'
      ? URL.createObjectURL(
          new Blob(
            [
              `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="80"><rect width="${maskWidth}" height="80"/></svg>`,
            ],
            { type: 'image/svg+xml' },
          ),
        )
      : undefined
  let css = `${b}{margin:24px!important}#${root.id}.red{color:red}`
  if (maskURL)
    css = `@layer source{${b}{margin:24px!important;mask:url("${maskURL}") no-repeat left top / 160px 80px}#${root.id}.red{color:red}}`
  if (kind === 'comments-uri')
    css = `${b}{margin:24px!important;${marginUnrelated}}#${root.id}.red{color:red}`
  if (kind === 'loser-winner')
    css = `${a}{margin:16px!important}${b}{margin:24px!important}`
  if (kind === 'equal-loser-winner')
    css = `${a}{margin:16px!important}${b}{margin:16px!important}`
  if (kind === 'mixed-normal-important' || kind === 'normal-loser-winner')
    css = `${a}{margin:16px}${b}{margin:24px!important}`
  if (kind === 'non-target-insert') {
    css = `#${root.id},[data-cascade-other]{margin:24px!important}`
    const other = document.createElement('aside')
    other.setAttribute('data-cascade-other', 'old')
    other.style.cssText =
      'position:absolute;left:100px;top:45px;width:8px;height:8px;background:lime'
    root.append(other)
  }
  if (kind === 'layer' || kind === 'layer-new-rule16')
    css = `@layer source{${b}{margin:24px!important}}`
  if (
    kind === 'layer-order-important' ||
    kind === 'layer-unwrap' ||
    kind === 'layer-document-order'
  )
    css = `@layer early,late;@layer early{${a}{margin:24px!important}}@layer late{${b}{margin:16px!important}}`
  if (kind === 'layer-order-normal') {
    // Keep the established important-margin plan gate; the source winner is normal.
    root.style.removeProperty('margin')
    css = `@layer early,late;@layer early{${a}{margin:16px}}@layer late{${b}{margin:24px}}#${root.id}.inactive{margin:8px!important}`
  }
  if (kind === 'layer-unlayered-important')
    css = `@layer first{${a}{margin:16px!important}}${b}{margin:24px!important}`
  if (kind === 'layer-anonymous-important')
    css = `@layer{${a}{margin:16px!important}}@layer later{${b}{margin:24px!important}}`
  if (kind === 'layer-nested-important')
    css = `@layer parent{@layer early,late;@layer early{${a}{margin:24px!important}}@layer late{${b}{margin:16px!important}}}`
  if (kind === 'unknown-style-attribute')
    css = `${b}{margin:24px!important}#${root.id}[style*="var("]>div{background:lime!important}`
  if (kind === 'initially-unmatched')
    css = `#${root.id}.new{margin:16px!important}`
  if (kind === 'child-shorthand')
    css = `#${root.id}>div:first-of-type{margin:24px!important}`
  sourceStyle.textContent = css
  root.prepend(sourceStyle)
  if (kind === 'named-form') {
    ;[
      'parentElement',
      'assignedSlot',
      'getRootNode',
      'namespaceURI',
      'localName',
    ].forEach((name) => {
      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = name
      // Native Playwright caret hiding must restore an existing style attr.
      input.style.display = 'none'
      root.append(input)
    })
  }
  scene.append(root)
  document.body.append(scene)
  const before = root.outerHTML
  let margin = 0
  if (
    [
      'loser-winner',
      'equal-loser-winner',
      'new-rule16',
      'inline16',
      'style-text16',
      'normal-loser-winner',
      'selected-margin',
      'selected-no-margin',
      'initially-unmatched',
      'removed-style-new16',
      'layer-order-important',
      'layer-order-normal',
      'layer-nested-important',
      'layer-new-rule16',
      'layer-unwrap',
    ].includes(kind)
  )
    margin = 16
  if (
    [
      'inline24',
      'layer-unlayered-important',
      'layer-anonymous-important',
      'layer-document-order',
    ].includes(kind)
  )
    margin = 24
  const createOracle = (name, expectedMargin) => {
    const shell = document.createElement('div')
    shell.id = root.id + name
    shell.style.cssText =
      'position:absolute;left:0;top:0;display:flow-root;width:160px;height:80px;overflow:hidden;background:white'
    const expected = root.cloneNode(true)
    expected.id = root.id + name + '-expected'
    expected.className = ''
    expected.querySelectorAll('style,input').forEach((node) => node.remove())
    expected.style.margin = expectedMargin + 'px'
    if (maskURL) expected.style.clipPath = `inset(0 ${160 - maskWidth}px 0 0)`
    if (kind === 'child-shorthand')
      expected.querySelector('div').style.margin = '0px 24px 24px'
    if (kind === 'non-target-insert') {
      const other = expected.querySelector('aside')
      other.style.margin = '24px'
      const added = other.cloneNode(true)
      added.setAttribute('data-cascade-other', 'new')
      expected.append(added)
    }
    shell.append(expected)
    scene.append(shell)
    return shell
  }
  const oracle = createOracle('-oracle', margin)
  const priorOracle = unsupported ? createOracle('-prior', 24) : undefined
  if (priorOracle) priorOracle.style.left = '170px'
  let baselineMargin, rawStyleAtHook, authorStyleText
  const options = { pixelRatio: 1, skipFonts: true }
  if (kind === 'selected-margin') options.includeStyleProperties = ['margin']
  if (kind === 'selected-no-margin') options.includeStyleProperties = []
  options.onClone = ({ root: copy }) => {
    if (kind === 'initially-unmatched') copy.className = 'new'
    baselineMargin = copy.style.margin
    rawStyleAtHook = copy.querySelector('style').textContent === css
    if (kind === 'color-only' || kind === 'mixed-normal-important' || maskURL)
      copy.className += ' red'
    if (
      kind === 'loser-winner' ||
      kind === 'equal-loser-winner' ||
      kind === 'normal-loser-winner'
    )
      copy.className = 'a'
    if (kind.startsWith('inline'))
      copy.style.margin = kind.slice('inline'.length) + 'px'
    if (kind === 'selected-margin' || kind === 'selected-no-margin')
      copy.style.margin = '16px'
    if (kind === 'style-text16')
      copy.querySelector('style').textContent = copy
        .querySelector('style')
        .textContent.replace('24px', '16px')
    if (kind === 'removed-style-new16') {
      copy.querySelector('style').remove()
      const style = copy.ownerDocument.createElement('style')
      authorStyleText = `#${copy.id}{margin:16px!important}`
      style.textContent = authorStyleText
      copy.append(style)
    }
    if (kind === 'late-layer' || kind === 'unknown-late-duplicate') {
      authorStyleText =
        kind === 'late-layer' ? `@layer late{${css}}` : css + css
      copy.querySelector('style').textContent = authorStyleText
    }
    if (
      [
        'layer-order-important',
        'layer-unlayered-important',
        'layer-anonymous-important',
        'layer-nested-important',
      ].includes(kind)
    )
      copy.className = 'b'
    if (kind === 'layer-order-normal') copy.className = 'a'
    if (kind === 'layer-document-order') copy.className = 'a'
    if (kind === 'layer-unwrap')
      copy.querySelector('style').textContent =
        `${a}{margin:24px!important}${b}{margin:16px!important}`
    if (kind === 'layer-new-rule16') {
      const style = copy.ownerDocument.createElement('style')
      style.textContent = `@layer authored{#${copy.id}{margin:16px!important}}`
      copy.append(style)
    }
    if (kind === 'new-rule16') {
      const style = copy.ownerDocument.createElement('style')
      style.textContent = `#${copy.id}{margin:16px!important}`
      copy.append(style)
    }
    if (kind === 'non-target-insert') {
      const added = copy.ownerDocument.createElement('aside')
      added.setAttribute('data-cascade-other', 'new')
      added.style.cssText =
        'position:absolute;left:100px;top:45px;width:8px;height:8px;background:lime'
      copy.append(added)
    }
  }
  const renderer = api.createRenderer()
  let capture
  try {
    const beforeNativeHTML = root.outerHTML
    const native = await readNative(oracle.id)
    const prior = priorOracle ? await readNative(priorOracle.id) : undefined
    const afterNativeHTML = root.outerHTML
    oracle.remove()
    priorOracle?.remove()
    const beforeCaptureHTML = root.outerHTML
    capture = await renderer.capture(root, options)
    const svg = await capture.toSvg()
    const actual = await capture.toImageData()
    const canvas = document.createElement('canvas')
    canvas.width = actual.width
    canvas.height = actual.height
    const context = canvas.getContext('2d')
    context.putImageData(actual, 0, 0)
    context.globalCompositeOperation = 'destination-over'
    context.fillStyle = 'white'
    context.fillRect(0, 0, actual.width, actual.height)
    const opaque = context.getImageData(0, 0, actual.width, actual.height)
    const differentChannels = differences(native, opaque)
    const alpha = (expectedMargin) => {
      let count = 0
      for (let y = 0; y < actual.height; y += 1) {
        for (let x = 0; x < actual.width; x += 1) {
          if (
            actual.data[4 * (y * actual.width + x) + 3] !==
            (x < expectedMargin ||
            y < expectedMargin ||
            (maskURL && x >= expectedMargin + maskWidth)
              ? 0
              : 255)
          )
            count += 1
        }
      }
      return count
    }
    const result = {
      kind,
      unsupported,
      differentChannels,
      alphaDifferentPixels: alpha(margin),
      priorDifferentChannels: prior ? differences(prior, opaque) : undefined,
      priorAlphaDifferentPixels: unsupported ? alpha(24) : undefined,
      sourceUnchanged: root.outerHTML === before,
      sourcePhases:
        kind === 'named-form'
          ? {
              beforeNativeHTML,
              afterNativeHTML,
              beforeCaptureHTML,
              afterCaptureHTML: root.outerHTML,
            }
          : undefined,
      rawStyleAtHook,
      baselineMargin,
      embeddedMask: maskURL
        ? !decodeURIComponent(svg.slice(svg.indexOf(',') + 1)).includes(maskURL)
        : undefined,
      hasPrivateMath: decodeURIComponent(
        svg.slice(svg.indexOf(',') + 1),
      ).includes('--hti-'),
      authorStylePreserved:
        authorStyleText == null ||
        new DOMParser()
          .parseFromString(
            decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
            'image/svg+xml',
          )
          .querySelector('style')?.textContent === authorStyleText,
      unrelatedBytesPreserved:
        kind !== 'comments-uri' ||
        Array.from(
          new DOMParser()
            .parseFromString(
              decodeURIComponent(svg.slice(svg.indexOf(',') + 1)),
              'image/svg+xml',
            )
            .querySelectorAll('style'),
        ).some((node) => node.textContent.includes(marginUnrelated)),
      userAgent: navigator.userAgent,
    }
    if (record) {
      const png = (image) => {
        const buffer = document.createElement('canvas')
        buffer.width = image.width
        buffer.height = image.height
        buffer.getContext('2d').putImageData(image, 0, 0)
        return buffer.toDataURL('image/png').split(',')[1]
      }
      await record({
        ...result,
        engine: 'root-cascade',
        kind: kind + '-' + crypto.randomUUID(),
        native: png(native),
        capture: png(actual),
        frozenSVG: svg,
        sourceHTML: before,
      })
    }
    return result
  } finally {
    capture?.dispose()
    renderer.dispose()
    if (maskURL) URL.revokeObjectURL(maskURL)
    externalLayerOrder?.remove()
    scene.remove()
  }
}

// Independent before control: the end is authored inline; selecting no
// computed properties must not make that unrelated end block top normalization.
export async function checkAmbiguousMarginEnd(
  api,
  readNative,
  record,
  mode = 'baseline',
) {
  const makeScene = () => {
    const scene = createScene([
      'ambiguous-selected-end',
      'display:block',
      '',
      true,
    ])
    const item = scene.root.firstElementChild
    item.style.setProperty(
      'margin-bottom',
      '12px',
      mode === 'logical-clear' ? '' : 'important',
    )
    item.style.setProperty(
      'margin-block-end',
      '24px',
      mode === 'logical-clear' ? 'important' : '',
    )
    if (mode !== 'baseline')
      scene.root.lastElementChild.style.background = 'lime'
    return scene
  }
  const { stage, root } = makeScene()
  const child = root.firstElementChild
  const callbackProperty =
    mode === 'logical-clear' ? 'margin-block-end' : 'margin-bottom'
  const authorChange = (node) => {
    if (mode !== 'baseline') node.style.setProperty(callbackProperty, '16px')
  }
  const before = stage.outerHTML
  const sourceComputedEnd = getComputedStyle(child).marginBottom
  let cloneEnd, cloneEndPriority, cloneTop, callbackValue, callbackPriority
  const renderer = api.createRenderer({
    pixelRatio: 1,
    skipFonts: true,
    includeStyleProperties: [],
    onCloneNode(source, copy) {
      if (source !== child) return
      authorChange(copy)
      cloneTop = copy.style.marginTop
      cloneEnd = copy.style.marginBottom
      cloneEndPriority = copy.style.getPropertyPriority('margin-bottom')
      callbackValue = copy.style.getPropertyValue(callbackProperty)
      callbackPriority = copy.style.getPropertyPriority(callbackProperty)
    },
  })
  let capture, expected
  try {
    let native = await readNative(root.id)
    capture = await renderer.capture(root)
    const actual = await capture.toImageData()
    const frozenSVG = await capture.toSvg()
    let nativeComputedEnd = sourceComputedEnd
    if (mode !== 'baseline') {
      // Apply the author's setter to independent real DOM; native CSS decides
      // the remaining alias order after the original priority is cleared.
      expected = makeScene()
      const expectedChild = expected.root.firstElementChild
      authorChange(expectedChild)
      native = await readNative(expected.root.id)
      nativeComputedEnd = getComputedStyle(expectedChild).marginBottom
    }
    const result = {
      mode,
      sourceComputedEnd,
      nativeComputedEnd,
      cloneTop,
      cloneEnd,
      cloneEndPriority,
      callbackProperty,
      callbackValue,
      callbackPriority,
      sourceUnchanged: stage.outerHTML === before,
      nativeDifferentChannels: differences(native, actual),
    }
    const png = (image) => {
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      canvas.getContext('2d').putImageData(image, 0, 0)
      return canvas.toDataURL().split(',')[1]
    }
    await record({
      ...result,
      engine: 'root-ambiguous-end',
      kind: crypto.randomUUID(),
      userAgent: navigator.userAgent,
      sourceHTML: before,
      frozenSVG,
      native: png(native),
      capture: png(actual),
    })
    return result
  } finally {
    capture?.dispose()
    renderer.dispose()
    expected?.stage.remove()
    stage.remove()
  }
}
