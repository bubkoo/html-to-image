import { expect, test } from 'vitest'
import * as api from '../../src'

test('embeds a registered heading alongside a stylesheet font', async () => {
  const fixture = '/test/browser/fixtures/registered-heading.mjs'
  const { checkRegisteredHeading } = await import(/* @vite-ignore */ fixture)
  expect(await checkRegisteredHeading(api)).toBe(true)
})
