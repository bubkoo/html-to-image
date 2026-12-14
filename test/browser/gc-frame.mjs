/**
 * Select the runner's actual iframe without the provider's unfiltered fallback.
 * @param {import('playwright').Page} page
 * @returns {Promise<import('playwright').Frame>}
 */
export async function getGCRunnerFrame(page) {
  // Browser commands already run from the attached Vitest iframe.
  const frames = page
    .mainFrame()
    .childFrames()
    .filter((frame) => frame.name() === 'vitest-iframe')
  const [frame] = frames
  if (frames.length !== 1 || frame.isDetached())
    throw new Error('Expected exactly one attached Vitest runner iframe')
  const element = await frame.frameElement()
  try {
    if ((await element.getAttribute('data-vitest')) !== 'true')
      throw new Error('Vitest runner iframe does not have the expected marker')
    return frame
  } finally {
    await element.dispose()
  }
}
