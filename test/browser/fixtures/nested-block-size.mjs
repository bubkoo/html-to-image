export const nestedBlockSizeModes = [
  'auto',
  'nested-auto',
  'closed-slot-fixed',
  'negative-end',
  'following-margin',
  'following-margin-negative-end',
  'following-margin-fixed',
  'following-margin-dominant-fixed',
  'wrapper-margin',
  'wrapper-margin-negative-end',
  'wrapper-margin-fixed',
  'wrapper-margin-dominant-fixed',
  'nested-opposing-margins',
  'nested-masked-fixed',
  'intervening-boxless',
  'inline-auto',
  'stylesheet-auto',
  'mixed-fixed-important',
  'fixed-inline',
  'fixed-logical',
  'fixed-stylesheet',
  'flow-root',
  'selected-height',
  'clone-height',
  'inline-following-auto',
  'inline-following-margin-node',
  'inline-following-margin-clone',
  'inline-following-fixed',
  'inline-following-clone-fixed',
]

export async function checkNestedBlockSize({ toCanvas }, mode) {
  const fixture = document.createElement('div')
  fixture.style.cssText = 'width:80px;height:150px;display:flow-root'
  const nested = [
    'nested-auto',
    'nested-opposing-margins',
    'nested-masked-fixed',
  ].includes(mode)
  fixture.innerHTML = `
      <div id="wrapper">
        ${nested ? '<div id="inner">' : ''}
        <p style="overflow:auto; width:65px;height:70px;margin:0 0 16px">
          <span style="display:block;height:160px"></span>
        </p>
        ${nested ? '</div>' : ''}
      </div>
      <div id="indicator" style="width:80px;height:12px;background:#f00000"></div>
    `
  if (mode === 'closed-slot-fixed') {
    fixture.attachShadow({ mode: 'closed' }).innerHTML =
      '<style>::slotted(#wrapper) { block-size:70px }</style><slot></slot>'
  }
  const wrapper = fixture.querySelector('#wrapper')
  const inner = fixture.querySelector('#inner')
  const indicator = fixture.querySelector('#indicator')
  if (mode.startsWith('inline-following-')) {
    indicator.style.display = 'inline-block'
    indicator.style.verticalAlign = 'top'
  }
  if (mode.startsWith('following-margin')) indicator.style.marginTop = '11px'
  if (mode === 'following-margin-fixed') wrapper.style.height = '70px'
  if (mode === 'following-margin-dominant-fixed') {
    wrapper.style.height = '70px'
    indicator.style.marginTop = '24px'
  }
  if (mode === 'wrapper-margin' || mode === 'wrapper-margin-fixed')
    wrapper.style.marginBottom = '6px'
  if (mode === 'wrapper-margin-fixed') wrapper.style.height = '70px'
  if (mode === 'wrapper-margin-negative-end') {
    wrapper.style.marginBottom = '11px'
    indicator.style.marginTop = '4px'
  }
  if (mode === 'wrapper-margin-dominant-fixed') {
    wrapper.style.height = '70px'
    wrapper.style.marginBottom = '24px'
  }
  if (mode === 'nested-opposing-margins') {
    wrapper.style.marginBottom = '3px'
    inner.style.marginBottom = '-16px'
    indicator.style.marginTop = '10px'
  }
  if (mode === 'nested-masked-fixed') {
    wrapper.style.height = '70px'
    wrapper.style.marginBottom = '8px'
    inner.style.height = '70px'
    inner.style.marginBottom = '-8px'
  }
  if (mode === 'intervening-boxless') {
    wrapper.insertAdjacentHTML(
      'beforeend',
      '<span style="position:absolute;visibility:hidden">out of flow</span><span style="display:none">hidden</span>',
    )
    wrapper.insertAdjacentHTML(
      'afterend',
      '<span style="position:fixed;visibility:hidden">out of flow</span><span style="display:none">hidden</span>',
    )
  }
  const styles = document.createElement('style')
  if (mode === 'inline-auto')
    wrapper.style.setProperty('height', 'auto', 'important')
  if (mode === 'stylesheet-auto')
    styles.textContent = '#wrapper { block-size: auto }'
  if (mode === 'mixed-fixed-important')
    styles.textContent =
      '#wrapper { height: auto } #wrapper { block-size: 70px !important }'
  if (mode === 'fixed-inline') wrapper.style.height = '70px'
  if (mode === 'inline-following-fixed') wrapper.style.blockSize = '70px'
  if (mode === 'fixed-logical') wrapper.style.blockSize = '70px'
  if (mode === 'fixed-stylesheet')
    styles.textContent = '#wrapper { block-size: 70px }'
  if (mode === 'flow-root') wrapper.style.display = 'flow-root'
  document.head.append(styles)
  document.body.append(fixture)
  try {
    const paragraph = wrapper.querySelector('p')
    if (mode.endsWith('negative-end')) paragraph.style.marginBottom = '-16px'
    paragraph.scrollTop = 35
    const markup = fixture.outerHTML
    const measure = (root) =>
      root.querySelector('#indicator').getBoundingClientRect().top -
      root.getBoundingClientRect().top
    const sourceTop = measure(fixture)
    const marginCallback = [
      'inline-following-margin-node',
      'inline-following-margin-clone',
    ].includes(mode)
    const fixCallback = mode === 'inline-following-clone-fixed'
    const applyInlineCallback = (root) => {
      if (marginCallback) root.querySelector('p').style.marginBottom = '4px'
      if (fixCallback) root.querySelector('#wrapper').style.blockSize = '70px'
    }
    let callbackTop
    if (marginCallback || fixCallback) {
      const reference = fixture.cloneNode(true)
      applyInlineCallback(reference)
      document.body.append(reference)
      callbackTop = measure(reference)
      reference.remove()
    }
    const canvas = await toCanvas(fixture, {
      pixelRatio: 1,
      backgroundColor: '#fff',
      ...(mode === 'selected-height'
        ? {
            stylePropertiesForNode: (element) =>
              element === wrapper ? ['height'] : undefined,
          }
        : {}),
      ...(mode === 'following-margin-dominant-fixed'
        ? {
            onClone: ({ root }) => {
              root.querySelector('#indicator').style.marginTop = '0'
            },
          }
        : {}),
      ...(mode === 'wrapper-margin-dominant-fixed'
        ? {
            onClone: ({ root }) => {
              root.querySelector('#wrapper').style.marginBottom = '0'
            },
          }
        : {}),
      ...(mode === 'nested-masked-fixed'
        ? {
            onClone: ({ root }) => {
              const style = root.querySelector('#wrapper').style
              style.height = 'auto'
              style.blockSize = 'auto'
            },
          }
        : {}),
      ...(mode === 'clone-height'
        ? {
            onClone: ({ root }) => {
              root.querySelector('#wrapper').style.height = '100px'
            },
          }
        : {}),
      ...(mode === 'inline-following-margin-node'
        ? {
            onCloneNode: (element, copy) => {
              if (element === paragraph) copy.style.marginBottom = '4px'
            },
          }
        : {}),
      ...(mode === 'inline-following-margin-clone' || fixCallback
        ? { onClone: ({ root }) => applyInlineCallback(root) }
        : {}),
    })
    // Sample inside the solid following block and exclude scrollbar and text paint.
    const samples = canvas
      .getContext('2d')
      .getImageData(40, 0, 1, canvas.height).data
    const redRows = Array.from({ length: canvas.height }, (_, y) => y).filter(
      (y) =>
        samples[4 * y] === 240 &&
        samples[4 * y + 1] === 0 &&
        samples[4 * y + 2] === 0 &&
        samples[4 * y + 3] === 255,
    )
    const wanted =
      mode === 'clone-height'
        ? 100
        : [
              'selected-height',
              'following-margin-dominant-fixed',
              'wrapper-margin-dominant-fixed',
              'nested-masked-fixed',
            ].includes(mode)
          ? 70
          : (callbackTop ?? sourceTop)
    return {
      redRows,
      expectedRows: Array.from({ length: 12 }, (_, y) => wanted + y),
      sourceUnchanged: fixture.outerHTML === markup,
      sourceOffset: paragraph.scrollTop,
    }
  } finally {
    fixture.remove()
    styles.remove()
  }
}
