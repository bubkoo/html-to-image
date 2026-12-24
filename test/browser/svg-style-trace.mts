import type { Page, Request, Response } from 'playwright'

// Keep the 500 ms quiet period and 5 s deadline, but scope both to this
// fixture. Other Vitest frames can have unrelated media requests in flight.
export function traceSVGStyleResources(
  page: Page,
  marker: string,
  blobURLs: string[],
) {
  const entries: string[] = []
  const pending = new Set<Request>()
  let update: () => void = () => undefined
  const start = (request: Request) => {
    if (request.url().includes(marker) || blobURLs.includes(request.url())) {
      pending.add(request)
      update()
    }
  }
  const finish = (request: Request) => {
    if (pending.delete(request)) update()
  }
  const response = (item: Response) => {
    if (blobURLs.includes(item.url())) {
      entries.push('blob-response:' + item.url())
      update()
    }
  }
  page.on('request', start)
  page.on('requestfinished', finish)
  page.on('requestfailed', finish)
  page.on('response', response)
  return {
    receive(path: string) {
      if (path.includes(marker)) {
        entries.push(path)
        update()
      }
    },
    async end(discard: boolean) {
      let quiet: ReturnType<typeof setTimeout> | undefined
      let deadline: ReturnType<typeof setTimeout> | undefined
      try {
        if (!discard) {
          await new Promise<void>((resolve, reject) => {
            deadline = setTimeout(
              () => reject(new Error('SVG style resources did not settle')),
              5000,
            )
            update = () => {
              clearTimeout(quiet)
              if (!pending.size) quiet = setTimeout(resolve, 500)
            }
            update()
          })
        }
        return entries
      } finally {
        clearTimeout(quiet)
        clearTimeout(deadline)
        page.off('request', start)
        page.off('requestfinished', finish)
        page.off('requestfailed', finish)
        page.off('response', response)
      }
    },
  }
}
