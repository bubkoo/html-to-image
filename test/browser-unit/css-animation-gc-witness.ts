/// <reference lib="es2021.weakref" />

import { commands, server } from 'vitest/browser'
import { withinWitnessBudget } from '../browser/gc-witness-budget.mjs'

declare const __CSS_ANIMATION_GC_WITNESS__: boolean
declare const __SVG_OWNER_GC_WITNESS_ONLY__: boolean

export interface CSSAnimationGCPrimary {
  nativeCollected: boolean
  capturedCollected: boolean | null
}

export interface CSSAnimationGCWitnessRequest {
  label: string
  primary: CSSAnimationGCPrimary
  registryKey?: string
  deadline: number
}

declare module 'vitest/browser' {
  interface BrowserCommands {
    recordCSSAnimationGCWitness: (
      request: CSSAnimationGCWitnessRequest,
    ) => Promise<void>
  }
}

export const cssAnimationGCWitnessEnabled =
  __CSS_ANIMATION_GC_WITNESS__ && server.browser === 'firefox'
export const cssAnimationLifetimeWitnessEnabled =
  cssAnimationGCWitnessEnabled && !__SVG_OWNER_GC_WITNESS_ONLY__

let serial = 0

// Called only after the original three-GC verdict has been cached. The registry
// contains existing WeakRef wrappers, never their source targets. No new deref.
export async function recordCSSAnimationGCWitness(
  label: string,
  primary: CSSAnimationGCPrimary,
  references: {
    native: WeakRef<Document>
    captured?: WeakRef<Document>
  },
) {
  if (!cssAnimationGCWitnessEnabled) return
  const deadline = Date.now() + 2000
  const key = `__hti_css_animation_gc_witness_${Date.now()}_${serial++}`
  const globals = globalThis as unknown as Record<string, unknown>
  let registered = false
  try {
    if (
      primary.nativeCollected === false ||
      primary.capturedCollected === false
    ) {
      if (Object.prototype.hasOwnProperty.call(globals, key)) return
      Object.defineProperty(globals, key, {
        configurable: true,
        value: Object.freeze({
          native: references.native,
          ...(references.captured ? { captured: references.captured } : {}),
        }),
      })
      registered = true
    }
    await withinWitnessBudget(
      () =>
        commands.recordCSSAnimationGCWitness({
          label,
          primary,
          registryKey: registered ? key : undefined,
          deadline: deadline - 250,
        }),
      deadline,
    )
  } catch (error) {
    // The original expect below remains authoritative even if transport or
    // diagnostics fail. Do not ask GC or inspect the source document again.
    console.warn('CSS animation GC witness incomplete', String(error))
  } finally {
    const registryRemoved = registered ? delete globals[key] : true
    console.warn(
      'CSS animation GC witness registry cleanup',
      JSON.stringify({
        label,
        registered,
        registryRemoved,
        key,
        primary,
      }),
    )
  }
}
