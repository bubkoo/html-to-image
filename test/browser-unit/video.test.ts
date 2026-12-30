import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'
import { createRenderer, toImageData } from '../../src'

test('preserves the fractional border box of a decoded video capture root', async () => {
  const url = '/test/browser/fixtures/video-root-size.mjs'
  const { checkVideoRootSize } = await import(/* @vite-ignore */ url)
  await checkVideoRootSize(
    { createRenderer },
    '/base/test/resources/video/flower',
  )
})

test.each(['video', 'logical'])(
  'preserves rounded media corners through SVG serialization (%s)',
  async (mode) => {
    const url = '/test/browser/fixtures/corner-style.mjs'
    const { checkCornerStyle } = await import(/* @vite-ignore */ url)
    const result = await checkCornerStyle(
      { createRenderer },
      mode,
      '/base/test/resources/video/flower',
      (id: string) => commands.screenshotScrollSource('#' + id),
    )
    const dimensions = mode === 'video' ? [198, 132] : [48, 48]
    expect(result).toEqual({
      sourceUnchanged: true,
      dimensions,
      nativeDimensions: dimensions,
      nativeCenterCovered: true,
      nativeCornerClipped: true,
      centerBandMasked: mode === 'logical',
      differentSamples: 0,
      priority: mode === 'video' ? '' : 'important',
    })
  },
)

test.each(['empty', 'selected', 'play-pause', 'audio-only'])(
  'a video without a frame or poster preserves its visible background: %s',
  async (mode) => {
    const url = '/test/browser/fixtures/empty-video.mjs'
    const { createEmptyVideoFixture } = await import(/* @vite-ignore */ url)
    const fixture = await createEmptyVideoFixture(mode)
    try {
      const result = await fixture.run(
        toImageData,
        mode === 'audio-only'
          ? (id: string) => commands.screenshotScrollSource('#' + id)
          : undefined,
      )
      expect([result.width, result.height]).toEqual([64, 44])
      expect(result.sourceUnchanged).toBe(true)
      if (mode === 'audio-only')
        expect(result.readyState).toBeGreaterThanOrEqual(2)
      else expect(result.readyState).toBe(0)
      expect(result.selectedSource).toBe(mode !== 'empty')
    } finally {
      fixture.dispose()
    }
  },
)

test('renders a Firefox video destination without waiting for a pixel-grid observation', async () => {
  const url = '/test/browser/fixtures/firefox-video-raster.mjs'
  const { checkFirefoxVideoRaster, checkFirefoxVideoRasterRows } = await import(
    /* @vite-ignore */ url
  )
  const rows = await checkFirefoxVideoRaster(
    { createRenderer },
    '/base/test/resources/video/flower',
    (id: string) => commands.screenshotScrollSource('#' + id),
  )
  checkFirefoxVideoRasterRows(
    rows,
    server.browser === 'firefox' && navigator.platform.startsWith('Mac'),
  )
})

test('a video frame keeps its intrinsic aspect ratio inside object-fit: contain', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'width:240px;height:160px'
  const video = document.createElement('video')
  video.style.cssText =
    'display:block;width:240px;height:160px;object-fit:contain;background:rgb(255,0,255)'
  video.preload = 'auto'
  video.muted = true
  video.innerHTML =
    '<source src="/base/test/resources/video/flower.webm" type="video/webm">' +
    '<source src="/base/test/resources/video/flower.mp4" type="video/mp4">'
  root.append(video)
  document.body.append(root)

  try {
    const loaded = new Promise<void>((resolve, reject) => {
      video.addEventListener('loadeddata', () => resolve(), { once: true })
      video.addEventListener(
        'error',
        () => reject(new Error('Video fixture failed to load')),
        { once: true },
      )
    })
    video.load()
    await loaded
    expect([video.videoWidth, video.videoHeight]).toEqual([960, 540])

    const image = await toImageData(root, { pixelRatio: 1, skipFonts: true })
    const top = Array.from(
      image.data.slice(
        (2 * image.width + 120) * 4,
        (2 * image.width + 121) * 4,
      ),
    )
    const center = Array.from(
      image.data.slice(
        (80 * image.width + 120) * 4,
        (80 * image.width + 121) * 4,
      ),
    )
    expect(top).toEqual([255, 0, 255, 255])
    expect(center).not.toEqual(top)
  } finally {
    video.pause()
    root.remove()
  }
})

;(['playback', 'preroll'] as const).forEach((group) => {
  test(`captures the visible image from a video with srcObject (${group})`, async (context) => {
    const url = '/test/browser/fixtures/live-video.mjs'
    const fixture = await import(/* @vite-ignore */ url)
    const result = await fixture.checkLiveVideo(
      toImageData,
      group,
      (id: string) => commands.screenshotScrollSource('#' + id),
    )
    if (result.nativeUnavailable) {
      if (server.browser === 'webkit') context.skip(result.nativeUnavailable)
      throw Error(result.nativeUnavailable)
    }
    expect(result.frames.map(({ mode }: { mode: string }) => mode)).toEqual(
      group === 'preroll'
        ? ['paused-before-play']
        : ['active', 'active-poster', 'paused-after-play'],
    )
    result.frames.forEach(
      (frame: { decoded: boolean; differentChannels: number }) => {
        expect(frame).toMatchObject({
          nativeSize: [124, 104],
          exportSize: [124, 104],
          sourceUnchanged: true,
          differentChannelsOutsideInterpolation: 0,
        })
        if (group === 'playback') expect(frame.decoded).toBe(true)
        if (server.browser !== 'webkit' || group === 'preroll')
          expect(frame.differentChannels).toBe(0)
      },
    )
  })
})

test.each(['empty', 'selected', 'audio-only'])(
  'an empty poster attribute leaves the styled video box visible: %s',
  async (mode) => {
    const url = '/test/browser/fixtures/empty-video.mjs'
    const { checkEmptyPoster } = await import(/* @vite-ignore */ url)
    expect(await checkEmptyPoster({ toImageData }, mode)).toEqual({
      requests: [],
      selected: mode !== 'empty',
    })
  },
)

test('poster metadata cannot hide the HTML video poster', async () => {
  const video = document.createElement('video')
  video.style.cssText = 'display:block;width:16px;height:16px;background:blue'
  const poster = document.createElement('canvas')
  poster.width = poster.height = 16
  const ctx = poster.getContext('2d')!
  ctx.fillStyle = 'red'
  ctx.fillRect(0, 0, 16, 16)
  video.setAttributeNS('urn:metadata', 'poster', '')
  video.setAttributeNS(null, 'poster', poster.toDataURL())
  document.body.append(video)
  try {
    const image = await toImageData(video, { pixelRatio: 1, skipFonts: true })
    expect(Array.from(image.data.slice(0, 4))).toEqual([255, 0, 0, 255])
  } finally {
    video.remove()
  }
})
