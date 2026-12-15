import { expect, test } from 'vitest'
import * as api from '../../src'

test('direct external SVG pattern copies only with the qualified native paint rules', async () => {
  const url = '/test/browser/fixtures/svg-direct-pattern-paint.mjs'
  const fixture = await import(/* @vite-ignore */ url)
  const rows = await fixture.runDirectPatternPaintCases(api)
  rows.forEach((result: { option?: string; rejection?: boolean }) => {
    const label = JSON.stringify(result)
    expect(result, label).toMatchObject({
      sourceUnchanged: true,
      measurementReleased: true,
      usedRequestedAssetOnce: true,
      measured: !result.option,
    })
    if (result.option === 'reject') expect(result.rejection, label).toBe(true)
    else
      expect(result, label).toMatchObject({
        dimensions: [60, 20],
        differentChannels: 0,
      })
  })
})
