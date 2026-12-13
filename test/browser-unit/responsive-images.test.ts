import { expect, test } from 'vitest'
import * as api from '../../src'

const fixtureURL = '/test/browser/fixtures/responsive-images.mjs'

test.each([
  'density',
  'srcset-only',
  'sizes',
  'sizes-auto',
  'sizes-auto-contain',
  'sizes-auto-cover',
  'picture',
  'picture-image-root',
  'picture-fallback',
  'onCloneNode',
  'onClone',
  'picture-filtered',
  'picture-source-change',
  'selected-resource',
  'selected-error',
  'cors',
  'cors-denied',
  'density-none',
  'density-scale-down',
  'clone-fit-none',
  'clone-rule-fit-none',
  'clone-error-fit-none',
])('exports the selected responsive image: %s', async (mode) => {
  const { checkResponsiveImage } = await import(/* @vite-ignore */ fixtureURL)
  expect(await checkResponsiveImage(api, mode)).toBe(true)
})
