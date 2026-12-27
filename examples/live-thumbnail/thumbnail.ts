// Application code for the live slide example.
interface ThumbnailOptions {
  // Match the slide's aspect ratio. These are output bitmap dimensions.
  canvasWidth: number
  canvasHeight: number
  quality?: number
  timeout?: number
  stabilizationAttempts?: number
}

type JPEGEncoder = (
  node: HTMLElement,
  options: ThumbnailOptions & { pixelRatio: number; signal: AbortSignal },
) => Promise<string>

export function createThumbnailUpdater(encode: JPEGEncoder) {
  const active = new Map<string, AbortController>()

  function cancel(pageId: string) {
    const previous = active.get(pageId)
    active.delete(pageId)
    previous?.abort()
  }

  function dispose() {
    const controllers = Array.from(active.values())
    active.clear()
    controllers.forEach((controller) => controller.abort())
  }

  async function update(
    pageId: string,
    node: HTMLElement,
    options: ThumbnailOptions,
    publish: (dataUrl: string) => void,
  ): Promise<'published' | 'superseded'> {
    const previous = active.get(pageId)
    const controller = new AbortController()
    active.set(pageId, controller)
    previous?.abort()

    try {
      // An abort listener can synchronously start a newer update.
      if (controller.signal.aborted) return 'superseded'
      let dataUrl: string
      try {
        dataUrl = await encode(node, {
          quality: 0.75,
          timeout: 5000,
          ...options,
          pixelRatio: 1,
          signal: controller.signal,
        })
      } catch (error) {
        if (active.get(pageId) !== controller || controller.signal.aborted) {
          return 'superseded'
        }
        // Timeout and resource/decode errors on the latest job remain failures.
        throw error
      }

      // Even if encoding completed before cancellation, a stale result must
      // not overwrite a more recent edit. Publication must be synchronous.
      if (active.get(pageId) !== controller || controller.signal.aborted) {
        return 'superseded'
      }
      if (!dataUrl.startsWith('data:image/jpeg;')) {
        throw new Error('The browser could not encode the JPEG thumbnail')
      }
      publish(dataUrl)
      return 'published'
    } finally {
      if (active.get(pageId) === controller) active.delete(pageId)
    }
  }

  return { update, cancel, dispose }
}
