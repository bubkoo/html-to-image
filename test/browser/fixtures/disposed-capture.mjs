// Keep the public handle and a destructured method. The caller releases its
// callback state and the source signal when this function returns.
export async function holdDisposedCapture({ createRenderer }) {
  const renderer = createRenderer({ pixelRatio: 1, skipFonts: true })
  const source = document.createElement('div')
  source.style.cssText = 'width:12px;height:8px;background:lime'
  document.body.append(source)
  try {
    const controller = new AbortController()
    const stats = { calls: 0 }
    const reason = { cancelled: true }
    const capture = await renderer.capture(source, {
      signal: controller.signal,
      onClone() {
        stats.calls += 1
      },
    })
    const { toImageData, dispose } = capture
    const image = await toImageData()
    if (
      stats.calls !== 1 ||
      image.width !== 12 ||
      image.height !== 8 ||
      image.data.slice(0, 4).join() !== '0,255,0,255'
    )
      throw new Error('Unexpected live capture')
    dispose()
    // Abort after disposal. The signal is no longer part of any pending work.
    controller.abort(reason)
    return {
      capture,
      toImageData,
      stats: new WeakRef(stats),
      reason: new WeakRef(reason),
    }
  } finally {
    source.remove()
    renderer.dispose()
  }
}
