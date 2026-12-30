import { expect, test, vi } from 'vitest'
import { server } from 'vitest/browser'
import * as api from '../../src'

// Source workers use DPR 1. Model only the capture-time decision here.
// The package test exercises the real native ratio in a DPR 2 context.
vi.mock(import('../../src/webkit-fractional-grid.js'), async (original) => ({
  ...(await original()),
  supportsBodyPlate: () => true,
}))

test.runIf(server.browser === 'webkit')(
  'uses the private body plate only for a pixel-aligned centered crop',
  async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15',
    )
    const path = '/test/browser/fixtures/body-plate.mjs'
    const { bodyPlateCase, policyCases } = await import(/* @vite-ignore */ path)
    for (let i = 0; i < policyCases.length; i++) {
      const mode = policyCases[i]
      // The fixture temporarily observes the source setter for each export.
      // eslint-disable-next-line no-await-in-loop
      expect(await bodyPlateCase(api, mode)).toBe(mode)
    }
  },
)
