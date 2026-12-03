import type { Page } from 'playwright'
import type { CSSAnimationGCWitnessRequest } from '../browser-unit/css-animation-gc-witness.js'

export function recordFirefoxGCWitness(
  page: Page,
  request: CSSAnimationGCWitnessRequest,
): Promise<void>
