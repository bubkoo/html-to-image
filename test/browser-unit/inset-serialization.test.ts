import { expect, test } from 'vitest'
import { server } from 'vitest/browser'
import * as api from '../../src'

test.each([
  'physical',
  'logical-then-physical',
  'with-reset',
  ...(server.browser === 'webkit' ? ['with-mask-border'] : []),
])('serializes the onClone inset declaration order: %s', async (mode) => {
  const url = '/test/browser/fixtures/inset-serialization.mjs'
  const { checkInsetSerialization } = await import(/* @vite-ignore */ url)
  expect(await checkInsetSerialization(api, mode)).toEqual({
    dimensions: [40, 40],
    differentChannels: 0,
    sourceUnchanged: true,
  })
})
