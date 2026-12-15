/**
 * Select the runner's actual iframe without the provider's unfiltered fallback.
 * @param {import('playwright').Page} page
 * @param {boolean} [readMarkerInFrame]
 * @returns {Promise<import('playwright').Frame>}
 */
export async function getGCRunnerFrame(page, readMarkerInFrame = false) {
  // Browser commands already run from the attached Vitest iframe.
  const frames = page
    .mainFrame()
    .childFrames()
    .filter((frame) => frame.name() === 'vitest-iframe')
  const [frame] = frames
  if (frames.length !== 1 || frame.isDetached())
    throw new Error('Expected exactly one attached Vitest runner iframe')
  if (readMarkerInFrame) {
    // A same-origin tester can verify its owner without a CDP frame-owner lookup.
    const marker = await frame.evaluate(() =>
      window.frameElement?.getAttribute('data-vitest'),
    )
    if (marker !== 'true')
      throw new Error('Vitest runner iframe does not have the expected marker')
    return frame
  }
  const element = await frame.frameElement()
  try {
    if ((await element.getAttribute('data-vitest')) !== 'true')
      throw new Error('Vitest runner iframe does not have the expected marker')
    return frame
  } finally {
    await element.dispose()
  }
}
