import { expect, test } from 'vitest'
import * as api from '../../src'

test('recovers an SVG image after a CORS failure', async () => {
  const fixture = '/test/browser/fixtures/svg-image-recovery.mjs'
  const { checkSVGImageRecovery } = await import(/* @vite-ignore */ fixture)
  expect(await checkSVGImageRecovery(api)).toBe(true)
})
