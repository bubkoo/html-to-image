const report = document.getElementById('report')
const generate = document.getElementById('generate')
const style = document.getElementById('style')
const preview = document.getElementById('preview')
const placeholder = document.getElementById('placeholder')
const download = document.getElementById('download')
const status = document.getElementById('status')
const resourceWarnings = document.getElementById('resource-warnings')
const warningList = document.getElementById('warning-list')
const formatButtons = [...document.querySelectorAll('[data-format]')]

const renderer = window.htmlToImage.createRenderer({
  exclude: ['[data-export-exclude]'],
  pixelRatio: 2,
})
const formats = {
  png: { label: 'PNG', extension: 'png' },
  jpeg: { label: 'JPEG', extension: 'jpg' },
  svg: { label: 'SVG', extension: 'svg' },
}

let exportsByFormat = {}
let activeFormat = 'png'

function applyArchiveStyle({ root }) {
  root.style.backgroundColor = '#f0f2fb'
  root.querySelectorAll('[data-export-accent]').forEach((bar) => {
    bar.style.backgroundColor = '#4957ad'
  })
  root.querySelector('[data-export-caption]').textContent =
    '归档副本 · 示例数据'
}

function releaseUrls(files) {
  Object.values(files).forEach(({ url }) => URL.revokeObjectURL(url))
}

function showPreview(format) {
  activeFormat = format
  const { url, bytes, width, height } = exportsByFormat[format]
  const { label, extension } = formats[format]

  preview.src = url
  preview.alt = label + ' 格式的经营月报'
  preview.hidden = false
  placeholder.hidden = true

  download.href = url
  download.download = 'report-2026-11.' + extension
  download.textContent = '下载 ' + label
  download.hidden = false

  formatButtons.forEach((button) => {
    button.disabled = false
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.format === format),
    )
  })
  const unit = format === 'svg' ? 'CSS px' : '位图 px'
  status.textContent =
    label +
    ' · ' +
    width +
    ' × ' +
    height +
    ' ' +
    unit +
    ' · ' +
    (bytes / 1024).toFixed(1) +
    ' KB'
}

function showResourceWarnings(warnings) {
  warningList.replaceChildren(
    ...warnings.map(({ resource, reason, status, fallback }) => {
      const item = document.createElement('li')
      const reasonLabel = status ? reason + ' ' + status : reason
      item.textContent = resource + ' · ' + reasonLabel + ' → ' + fallback
      return item
    }),
  )
  resourceWarnings.hidden = warnings.length === 0
}

async function createFiles(onEvent) {
  const capture = await renderer.capture(report, {
    onClone: style.value === 'archive' ? applyArchiveStyle : undefined,
    onEvent,
  })
  try {
    // Each output uses this capture. Both raster encoders share its bitmap.
    const [png, jpeg, svgUrl] = await Promise.all([
      capture.toBlob({ type: 'image/png' }),
      capture.toBlob({ type: 'image/jpeg', quality: 0.92 }),
      capture.toSvg(),
    ])
    if (png?.type !== 'image/png' || jpeg?.type !== 'image/jpeg') {
      throw new Error('浏览器未能生成所选位图格式。')
    }
    const svg = new Blob(
      [decodeURIComponent(svgUrl.slice(svgUrl.indexOf(',') + 1))],
      {
        type: 'image/svg+xml;charset=utf-8',
      },
    )
    return { png, jpeg, svg }
  } finally {
    capture.dispose()
  }
}

async function generatePreview() {
  generate.disabled = true
  download.hidden = true
  formatButtons.forEach((button) => {
    button.disabled = true
  })
  status.removeAttribute('data-error')
  status.textContent = '正在生成预览…'
  resourceWarnings.hidden = true
  const outputs = {}
  const warnings = []
  try {
    const files = await createFiles((event) => {
      if (event.type === 'output') outputs[event.output.kind] = event.output
      if (
        event.type === 'warning' &&
        event.diagnostic.code === 'resource-error'
      ) {
        warnings.push(event.diagnostic)
      }
    })
    const previous = exportsByFormat
    exportsByFormat = Object.fromEntries(
      Object.entries(files).map(([format, file]) => [
        format,
        {
          ...outputs[format === 'svg' ? 'svg' : 'raster'],
          url: URL.createObjectURL(file),
          bytes: file.size,
        },
      ]),
    )
    showPreview(activeFormat)
    releaseUrls(previous)
  } catch (error) {
    if (exportsByFormat[activeFormat]) showPreview(activeFormat)
    status.dataset.error = ''
    status.textContent = '生成预览失败。' + error.message
  } finally {
    showResourceWarnings(warnings)
    generate.disabled = false
  }
}

generate.addEventListener('click', generatePreview)
formatButtons.forEach((button) => {
  button.addEventListener('click', () => {
    showPreview(button.dataset.format)
    status.removeAttribute('data-error')
  })
})
window.addEventListener('pagehide', (event) => {
  if (event.persisted) return
  renderer.dispose()
  releaseUrls(exportsByFormat)
})
