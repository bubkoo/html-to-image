// Keep Playwright's screenshot feature when supplying a Chromium feature list.
const screenshotFeature = process.env.PLAYWRIGHT_LEGACY_SCREENSHOT
  ? ''
  : 'CDPScreenshotNewSurface,'

export const chromiumLaunchOptions = {
  ignoreDefaultArgs: ['--hide-scrollbars'],
  // Use the same non-overlay theme as Blink's scrollbar geometry tests.
  args: [`--enable-features=${screenshotFeature}OverlayScrollbar:mode/classic`],
}
