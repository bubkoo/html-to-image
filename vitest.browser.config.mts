import { svgPaintURLTokenServer } from './test/browser/fixtures/svg-paint-url-tokens-server.mjs'
import { svgResponseURLServer } from './test/browser/fixtures/svg-response-url-server.mjs'
import { videoReadinessServer } from './test/browser/fixtures/video-readiness-server.mjs'
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { cpus, freemem, totalmem } from 'node:os'
import { defineConfig } from 'vitest/config'
import { playwright } from '@vitest/browser-playwright'
import { resourcePolicyServer } from './test/browser/fixtures/resource-policy-server.mjs'
import { scrollbarStyleResourcesServer } from './test/browser/fixtures/scrollbar-style-resources-server.mjs'
import { captureGCFailureHeap } from './test/browser/gc-failure.mjs'
import {
  collectChromiumRunnerGarbage,
  getGCRunnerFrame,
} from './test/browser/gc-frame.mjs'
import { recordFirefoxGCWitness } from './test/browser/firefox-gc-witness.mjs'
import { chromiumLaunchOptions } from './test/browser/chromium-launch-options.mjs'

const names = ['chromium', 'firefox', 'webkit'] as const
const selected = process.env.TEST_BROWSER
if (selected && !names.includes(selected as (typeof names)[number])) {
  throw new Error(`Unsupported TEST_BROWSER: ${selected}`)
}
const suite = process.env.TEST_SUITE || 'browser'
if (!['browser', 'regression', 'coverage'].includes(suite)) {
  throw new Error(`Unsupported TEST_SUITE: ${suite}`)
}

const fixtureTypes: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}
const root = process.cwd()
const resourcePolicy = resourcePolicyServer(root)
const scrollbarStyleResources = scrollbarStyleResourcesServer()
const svgStyleTraces = new Map<string, string[]>()
const svgStyleBlobStops = new Map<string, () => void>()

export default defineConfig({
  define: {
    __CSS_ANIMATION_GC_WITNESS__: JSON.stringify(
      process.platform === 'linux' &&
        process.env.CSS_ANIMATION_GC_WITNESS === '1',
    ),
    __SVG_OWNER_GC_WITNESS_ONLY__: JSON.stringify(
      process.env.SVG_OWNER_GC_WITNESS_ONLY === '1',
    ),
    __GC_OBSERVER_DIAGNOSTICS__: JSON.stringify(
      process.env.GC_OBSERVER_DIAGNOSTICS === '1',
    ),
  },
  optimizeDeps: { include: ['pixelmatch'] },
  plugins: [
    {
      name: 'serve-legacy-fixtures',
      configureServer(server) {
        scrollbarStyleResources.attach(server)
        // A real second origin avoids relying on localhost/127 dual-stack aliases.
        const cssOrigin = createServer(async (request, response) => {
          if (await resourcePolicy(request, response)) return
          const pathname = new URL(request.url || '/', 'http://localhost')
            .pathname
          if (pathname !== '/test/browser/fixtures/svg-styles/unrelated.css') {
            response.writeHead(404).end()
            return
          }
          const css = await readFile(resolve(root, pathname.slice(1)))
          response
            .writeHead(200, {
              'Content-Type': 'text/css',
              'Cache-Control': 'no-store',
            })
            .end(css)
        })
        server.httpServer?.once('listening', () => {
          const address = server.httpServer!.address()
          if (address && typeof address !== 'string')
            cssOrigin.listen(address.port + 1)
        })
        server.httpServer?.once('close', () => cssOrigin.close())
        server.middlewares.use(async (request, response, next) => {
          const path = request.url || ''
          svgStyleTraces.forEach((urls, marker) => {
            if (path.includes(marker)) urls.push(path)
          })
          if (svgPaintURLTokenServer(request, response)) return
          if (svgResponseURLServer(request, response)) return
          if (videoReadinessServer(request, response)) return
          if (await resourcePolicy(request, response)) return
          if (await scrollbarStyleResources.handle(request, response)) return
          const pathname = new URL(request.url || '/', 'http://localhost')
            .pathname
          if (
            !pathname.startsWith('/base/test/resources/') &&
            !pathname.startsWith(
              '/base/node_modules/@fortawesome/fontawesome-free/',
            )
          ) {
            return next()
          }
          const fileName = resolve(root, pathname.slice('/base/'.length))
          if (!fileName.startsWith(root + sep)) return next()
          try {
            const body = await readFile(fileName)
            response.writeHead(200, {
              'Content-Type': fixtureTypes[extname(fileName)] || 'text/plain',
            })
            response.end(body)
          } catch {
            response.writeHead(404).end()
          }
        })
      },
    },
  ],
  test: {
    globals: true,
    restoreMocks: true,
    include:
      suite === 'browser'
        ? ['test/browser-unit/**/*.test.ts']
        : suite === 'regression'
          ? ['test/spec/**/*.test.ts']
          : ['test/browser-unit/**/*.test.ts', 'test/spec/**/*.test.ts'],
    testTimeout: 30000,
    coverage: {
      provider: 'istanbul',
      reporter: ['text-summary', 'lcov'],
      reportsDirectory: 'test/coverage',
      include: ['src/**/*.ts'],
    },
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      commands: {
        async recordCSSAnimationGCWitness({ page }, request) {
          await recordFirefoxGCWitness(page, request)
        },
        async recordReferenceOnlyLifetime({ page }, record: string) {
          if (process.env.GC_REFERENCE_PROBE !== '1') return
          const primary = JSON.parse(record)
          const phase = String(
            process.env.GC_OBSERVER_PHASE || 'primary',
          ).replace(/[^a-z0-9-]/gi, '_')
          const folder = resolve(
            '.vitest/attachments/gc-reference-probe',
            phase,
          )
          await mkdir(folder, { recursive: true })
          const engine = page.context().browser()!.browserType().name()
          const label = String(
            suite + '-' + engine + '-' + primary.kind,
          ).replace(/[^a-z0-9-]/gi, '_')
          const name = resolve(folder, label)
          // This receipt exists before any heap call, even if inspection fails.
          await writeFile(
            name + '.primary.json',
            JSON.stringify({ ...primary, phase: 'before-inspection' }, null, 2),
          )
          try {
            const target = await getGCRunnerFrame(page)
            const handle = await target.evaluateHandle(() =>
              Reflect.get(globalThis, '__codex_ref_probe'),
            )
            try {
              const properties = await handle.getProperties()
              const value = await properties
                .get('__codex_heap_paths')
                ?.jsonValue()
              if (typeof value !== 'string')
                throw new Error('Reference graph result missing')
              const graph = JSON.parse(value)
              await writeFile(
                name + '.json',
                JSON.stringify({ ...primary, graph }, null, 2),
              )
              if (graph.file) await copyFile(graph.file, name + '.fxsnapshot')
              if (graph.cc?.file)
                await copyFile(graph.cc.file, name + '.cc.log')
              if (graph.cc?.gcFile)
                await copyFile(graph.cc.gcFile, name + '.gc.log')
            } finally {
              await handle.dispose()
            }
          } catch (error) {
            await writeFile(
              name + '.inspection-error.json',
              JSON.stringify(
                { ...primary, inspectionError: String(error) },
                null,
                2,
              ),
            )
          }
        },
        async startSVGStyleResourceTrace(
          { page },
          marker: string,
          blobURLs: string[] = [],
        ) {
          const received: string[] = []
          svgStyleTraces.set(marker, received)
          const listener = (response: { url(): string }) => {
            if (blobURLs.includes(response.url()))
              received.push('blob-response:' + response.url())
          }
          page.on('response', listener)
          svgStyleBlobStops.set(marker, () => page.off('response', listener))
        },
        async endSVGStyleResourceTrace({ page }, marker: string) {
          await page.waitForLoadState('networkidle', { timeout: 5000 })
          const trace = svgStyleTraces.get(marker)
          if (!trace) throw new Error('SVG style trace is missing')
          svgStyleTraces.delete(marker)
          svgStyleBlobStops.get(marker)?.()
          svgStyleBlobStops.delete(marker)
          return trace
        },
        async captureGCFailureHeap({ page }, record) {
          return captureGCFailureHeap(page, record)
        },
        async collectGarbage({ page, sessionId }) {
          if (page.context().browser()?.browserType().name() === 'chromium')
            return collectChromiumRunnerGarbage(page, sessionId)
          const target = await getGCRunnerFrame(page)
          await page.requestGC()
          // Firefox's parent-process GC request can finish before child GC/CC.
          // Round-trip through the test frame before resuming its assertions.
          await target.evaluate(() => undefined)
        },
        async gcObserverDiagnosticsEnabled() {
          return process.env.GC_OBSERVER_DIAGNOSTICS === '1'
        },
        async recordGCObserverEvidence(_, record: string) {
          const data = JSON.parse(record)
          const execution = {
            event: process.env.GITHUB_EVENT_NAME,
            head: process.env.GITHUB_SHA,
            run: process.env.GITHUB_RUN_ID,
            image: process.env.ImageVersion,
            platform: process.platform,
            architecture: process.arch,
            node: process.version,
            cpu: cpus()[0]?.model,
            cpuCount: cpus().length,
            totalMemory: totalmem(),
            freeMemory: freemem(),
          }
          const phase = process.env.GC_OBSERVER_PHASE
          if (
            phase &&
            ![
              'same-configuration-control',
              'sandbox-control',
              'cc-only-trace',
            ].includes(phase)
          )
            throw new Error('Unsupported GC observer diagnostic phase')
          const folder = resolve(
            '.vitest/attachments/gc-observers',
            phase || '.',
          )
          const graphFiles =
            phase === 'cc-only-trace'
              ? (await readdir(process.env.MOZ_CC_LOG_DIRECTORY!)).sort()
              : undefined
          await mkdir(folder, { recursive: true })
          const name = String(
            suite + '-' + data.engine + '-' + data.kind,
          ).replace(/[^a-z0-9-]/gi, '_')
          await writeFile(
            resolve(folder, name + '.json'),
            JSON.stringify(
              { ...data, execution, phase, observedAt: Date.now(), graphFiles },
              null,
              2,
            ) + '\n',
          )
        },
        async topLevelViewport(
          { page },
          name: string,
          resize = false,
          shapeRatio?: 2 | 3,
        ) {
          const context = page.context()
          const matches = (candidate: typeof page) =>
            candidate
              .evaluate((expected) => window.name === expected, name)
              .catch(() => false)
          const find = async () => {
            const windows = context.pages()
            const found = await Promise.all(windows.map(matches))
            return windows[found.indexOf(true)]
          }
          const target =
            (await find()) ??
            (await context
              .waitForEvent('page', { predicate: matches, timeout: 1000 })
              .catch(find))
          if (!target || target === page)
            throw new Error('Top-level viewport fixture not found')
          if (shapeRatio !== undefined) {
            const session = await context.newCDPSession(target)
            try {
              await session.send('Emulation.setDeviceMetricsOverride', {
                width: 240,
                height: 120,
                deviceScaleFactor: shapeRatio,
                mobile: false,
              })
              await target.evaluate(async (ratio) => {
                const run = (
                  window as Window & {
                    runSVGShapeCapture?: (value: 2 | 3) => Promise<void>
                  }
                ).runSVGShapeCapture
                if (!run) throw new Error('SVG shape capture fixture not ready')
                await run(ratio)
              }, shapeRatio)
              return ''
            } finally {
              await session
                .send('Emulation.clearDeviceMetricsOverride')
                .finally(() => session.detach())
            }
          }
          if (resize) {
            await target.setViewportSize({ width: 240, height: 120 })
            return ''
          }
          if (context.browser()?.browserType().name() === 'webkit') {
            const png = await target.screenshot({
              scale: 'css',
              omitBackground: true,
            })
            return png.toString('base64')
          }
          // Capture the visual viewport, even when the RTL document's
          // scrollable extent extends behind its left edge.
          const session = await context.newCDPSession(target)
          try {
            const shot = await session.send('Page.captureScreenshot', {
              format: 'png',
              captureBeyondViewport: false,
            })
            return shot.data
          } finally {
            await session.detach()
          }
        },
        async screenshotScrollSource({ iframe }, selector: string) {
          const png = await iframe
            .locator(selector)
            .screenshot({ scale: 'css', timeout: 5000 })
          return png.toString('base64')
        },
        async recordScrollbarBoxEvidence(_, record: string) {
          const data = JSON.parse(record)
          if (
            !process.env.SCROLLBAR_BOX_EVIDENCE &&
            !data.nativeDifferentChannels
          )
            return
          const folder = resolve('.vitest/attachments/scrollbar-box')
          await mkdir(folder, { recursive: true })
          const name = String(data.engine + '-' + data.kind).replace(
            /[^a-z0-9-]/gi,
            '_',
          )
          await Promise.all(
            ['native', 'capture', 'authored', 'replay', 'html', 'inline'].map(
              async (key) => {
                if (data[key]) {
                  await writeFile(
                    resolve(folder, name + '-' + key + '.png'),
                    Buffer.from(data[key], 'base64'),
                  )
                  delete data[key]
                }
              },
            ),
          )
          await writeFile(
            resolve(folder, name + '.json'),
            JSON.stringify(data, null, 2) + '\n',
          )
        },
      },
      instances: (selected
        ? [selected]
        : suite === 'regression'
          ? ['chromium']
          : names
      ).map((browser) => ({
        browser: browser as (typeof names)[number],
        ...(suite === 'coverage' && browser !== 'chromium'
          ? { exclude: ['test/spec/**'] }
          : {}),
        provider: playwright({
          launchOptions:
            browser === 'chromium' ? chromiumLaunchOptions : undefined,
        }),
      })),
    },
  },
})
