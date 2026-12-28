import { expect, test } from 'vitest'
import * as api from '../../src'

test('selects a font when a URL contains closing parentheses', async () => {
  const fixture = '/test/browser/fixtures/font-source-list.mjs'
  const { checkFontSourceList } = await import(/* @vite-ignore */ fixture)
  expect(await checkFontSourceList(api)).toBe(true)
})
