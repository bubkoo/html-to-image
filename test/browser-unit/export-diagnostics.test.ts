import { test } from 'vitest'
import * as api from '../../src'

test('reports resource recovery and the dimensions of each completed output', async () => {
  const fixtureURL = '/test/browser/fixtures/export-diagnostics.mjs'
  const { checkExportDiagnostics, verifyExportDiagnostics } = await import(
    /* @vite-ignore */ fixtureURL
  )
  verifyExportDiagnostics(await checkExportDiagnostics(api))
})
