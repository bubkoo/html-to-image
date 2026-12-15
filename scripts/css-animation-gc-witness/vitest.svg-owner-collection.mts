import { playwright } from '@vitest/browser-playwright'
import { randomUUID } from 'node:crypto'
import { defineConfig, mergeConfig } from 'vitest/config'
import { getGCRunnerFrame } from '../../test/browser/gc-frame.mjs'
import base from '../../vitest.browser.config.mts'

const executablePath = process.env.SVG_OWNER_FIREFOX_EXECUTABLE
if (!executablePath)
  throw new Error('Use an isolated instrumented Firefox copy')

const original = base.test!.browser!
const config = mergeConfig(
  base,
  defineConfig({
    test: {
      browser: {
        commands: {
          async collectGarbage(context) {
            const { page, testPath } = context
            if (
              page.context().browser()?.browserType().name() !== 'firefox' ||
              !testPath?.endsWith('/svg-style-source-lifetime.test.ts')
            )
              return original.commands!.collectGarbage(context)

            const target = await getGCRunnerFrame(page)
            const request = randomUUID()
            const key = '__htiSvgOwnerCollection'
            await target.evaluate(
              ({ key, request }) => {
                Object.defineProperty(window, key, {
                  configurable: true,
                  value: request,
                })
              },
              { key, request },
            )
            const sentAt = Date.now()
            await page.requestGC()
            const fence = await target.evaluate((key) => {
              const frameRequest = Object.getOwnPropertyDescriptor(
                window,
                key,
              )?.value
              Reflect.deleteProperty(window, key)
              return {
                at: Date.now(),
                runner: location.pathname + location.search,
                frameRequest,
              }
            }, key)
            process.stdout.write(
              'SVG_OWNER_COLLECTION ' +
                JSON.stringify({
                  phase: 'original-barrier',
                  request,
                  sentAt,
                  ...fence,
                }) +
                '\n',
            )
          },
        },
      },
    },
  }),
)
config.test!.browser!.instances = original.instances!.map((instance) =>
  instance.browser === 'firefox'
    ? {
        ...instance,
        provider: playwright({
          launchOptions: {
            executablePath,
            firefoxUserPrefs: {
              'javascript.options.mem.notify': true,
              'browser.dom.window.dump.enabled': true,
            },
          },
        }),
      }
    : instance,
)

export default config
