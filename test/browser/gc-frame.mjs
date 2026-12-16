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

/**
 * Run Chromium GC from the same-origin orchestrator. Keep the selected runner
 * Document across collection so a detached or reloaded tester still fails.
 * @param {import('playwright').Page} page
 * @param {string} sessionId
 */
export async function collectChromiumRunnerGarbage(page, sessionId) {
  const runner = await page.mainFrame().evaluateHandle((sessionId) => {
    const frames = document.querySelectorAll('iframe[name="vitest-iframe"]')
    const [frame] = frames
    const owner = frame?.contentDocument
    if (
      frames.length !== 1 ||
      !owner ||
      frame.getAttribute('data-vitest') !== 'true' ||
      new URL(owner.URL).searchParams.get('sessionId') !== sessionId
    )
      throw new Error('Expected one live Vitest runner for this session')
    return owner
  }, sessionId)
  try {
    await page.requestGC()
    await runner.evaluate((owner) => {
      const frame = owner.defaultView?.frameElement
      if (!frame?.isConnected || frame.contentDocument !== owner)
        throw new Error('Vitest runner changed during Chromium collection')
    })
  } finally {
    await runner.dispose()
  }
}
