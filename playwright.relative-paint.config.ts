import { defineConfig } from '@playwright/test'
import packageConfig from './playwright.config'

// Explicit diagnostic entry; ordinary package CI selects package.test.ts only.
export default defineConfig(packageConfig, {
  testMatch: 'relative-paint.diagnostic.spec.ts',
})
