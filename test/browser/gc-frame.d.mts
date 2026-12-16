import type { Frame, Page } from 'playwright'

export function getGCRunnerFrame(page: Page): Promise<Frame>

export function collectChromiumRunnerGarbage(
  page: Page,
  sessionId: string,
): Promise<void>
