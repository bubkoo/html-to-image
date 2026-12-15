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

test('hosted static absolute patterns use the qualified native paint fallback', async () => {
  const url = '/test/browser/fixtures/svg-direct-pattern-paint.mjs'
  const fixture = await import(/* @vite-ignore */ url)
  const rows = await fixture.runHostedPatternPaintCases(api)
  expect(rows).toHaveLength(6)
  rows.forEach((result: object) => {
    expect(result, JSON.stringify(result)).toMatchObject({
      dimensions: [60, 20],
      differentChannels: 0,
      measuredAsExpected: true,
      sourceUnchanged: true,
      measurementReleased: true,
      usedRequestedAssetsOnce: true,
    })
  })
})
