import { expect, test } from 'vitest'
import * as api from '../../src'

test('XML text and attributes with split surrogate pairs remain exportable', async () => {
  const fixture = '/test/browser/fixtures/xml-characters.mjs'
  const { checkXMLCharacters } = await import(/* @vite-ignore */ fixture)
  expect(await checkXMLCharacters(api)).toBe(true)
})
