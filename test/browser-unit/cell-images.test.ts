import { expect, test } from 'vitest'
import * as api from '../../src'

test.each([
  'only',
  'fallback',
  'data',
  'width',
  'width-blob',
  'width-edited',
  'width-only',
  'width-higher',
  'width-mislabeled',
  'width-density',
  'width-list',
  'revoked',
  'revoked-handler',
  'broken',
  'handler',
  'moved',
  'moved-in',
  'sibling',
  'limited',
  'edited',
])(
  'uses the loaded local single 1x image directly inside a cell (%s)',
  async (mode) => {
    const path = '/test/browser/fixtures/cell-images.mjs'
    const { checkCellImage } = await import(/* @vite-ignore */ path)
    expect(await checkCellImage(api, mode)).toBe(true)
  },
)
