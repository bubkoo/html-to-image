// Render a trusted, read-only report in its own CSS viewport.
async function untilAbort(operation, signal) {
  if (signal.aborted) throw signal.reason
  let abort
  const cancelled = new Promise((_resolve, reject) => {
    abort = () => reject(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
  })
  try {
    // Normalize synchronous readiness errors too, so an abort and a throw
    // in the same callback cannot leave the cancellation promise unobserved.
    return await Promise.race([(async () => operation())(), cancelled])
  } finally {
    signal.removeEventListener('abort', abort)
  }
}

export async function exportReportAtViewport(
  toPng,
  { url, width, height, ready, signal, timeout = 30000 },
) {
  if (
    ![width, height].every((size) => Number.isSafeInteger(size) && size > 0)
  ) {
    throw new RangeError('Viewport dimensions must be positive integers')
  }
  if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 2147483647) {
    throw new RangeError('The export route requires a bounded timeout')
  }
  const route = new URL(url, document.baseURI)
  if (
    !['http:', 'https:'].includes(route.protocol) ||
    route.origin !== location.origin
  ) {
    throw new Error('The export route must be same-origin HTTP(S)')
  }
  if (signal?.aborted) throw signal.reason

  const controller = new AbortController()
  const cancel = () => controller.abort(signal.reason)
  signal?.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(
    () =>
      controller.abort(new DOMException('Export timed out', 'TimeoutError')),
    timeout,
  )
  const frame = document.createElement('iframe')
  frame.title = 'Report export'
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.setAttribute('inert', '')
  frame.style.cssText =
    'position:fixed;top:0;pointer-events:none;border:0;display:block;'
  frame.style.left = `-${width}px`
  frame.style.width = `${width}px`
  frame.style.height = `${height}px`
  frame.src = route.href

  try {
    await untilAbort(
      () =>
        new Promise((resolve) => {
          frame.addEventListener('load', resolve, { once: true })
          document.body.append(frame)
        }),
      controller.signal,
    )
    const doc = frame.contentDocument
    if (
      !doc ||
      doc.URL === 'about:blank' ||
      new URL(doc.URL).origin !== location.origin
    ) {
      throw new Error('Could not access the same-origin export document')
    }
    if (
      frame.contentWindow.innerWidth !== width ||
      frame.contentWindow.innerHeight !== height
    ) {
      throw new Error(
        'The export iframe did not receive the requested CSS viewport',
      )
    }

    // The application decides when data, templates, and layout-affecting
    // images are ready. The load event alone doesn't mean a SPA has mounted.
    const report = await untilAbort(
      () => ready(doc, controller.signal),
      controller.signal,
    )
    if (
      frame.contentDocument !== doc ||
      report?.ownerDocument !== doc ||
      !report.isConnected
    ) {
      throw new Error('The report must belong to the active export document')
    }
    // A caller can set the report's own CSS size in its route. This option set
    // deliberately leaves width/height out to avoid overriding computed layout.
    return await toPng(report, {
      pixelRatio: 1,
      waitForFonts: true,
      signal: controller.signal,
      timeout: 0, // the outer deadline covers navigation, readiness and capture
    })
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
    frame.remove()
  }
}
