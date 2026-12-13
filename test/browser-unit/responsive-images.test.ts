import { expect, test } from 'vitest'
import * as api from '../../src'

const fixtureURL = '/test/browser/fixtures/responsive-images.mjs'
const artDirectionURL = '/test/browser/fixtures/art-directed-images.mjs'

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

test.each([
  'none',
  'scale-down',
  'image-root',
  'srcset-only',
  'lazy',
  'clone-source',
  'clone-node-source',
  'selected-resource',
  'selected-error',
  'image-error-hook',
  'non-unit-density',
  'width-none',
  'width-scale-down',
  'width-srcset-only',
  'width-clone-sizes',
  'width-clone-node-source',
  'width-selected-error',
  'width-image-error-hook',
  'width-non-unit-density',
  'width-ambiguous-url',
])('preserves intrinsic size and art direction: %s', async (mode) => {
  const { checkArtDirectedImage } = await import(
    /* @vite-ignore */ artDirectionURL
  )
  expect(await checkArtDirectedImage(api, mode)).toBe(true)
})
