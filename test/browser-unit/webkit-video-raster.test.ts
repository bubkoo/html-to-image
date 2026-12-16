import { expect, test, vi } from 'vitest'
import { server } from 'vitest/browser'
import { cloneNode } from '../../src/clone-node'
import { prepareRasterSnapshot } from '../../src/opaque-snapshot'
import {
  matchVideoRaster,
  selectVideoRaster,
  takeVideoRaster,
  type VideoRaster,
} from '../../src/webkit-video-raster'

test.each([
  { name: 'matching clip and frame', reframe: true },
  { name: 'moved image', left: '10.5px' },
  { name: 'transparent root', background: 'transparent' },
  { name: 'constrained root', rootStyles: 'max-width:300px' },
  {
    name: 'visible root text',
    rootStyles: 'font:16px/20px monospace;white-space:pre',
    text: 'Title',
  },
])(
  'prepares the private video viewport with $name',
  ({
    left = '10.375px',
    background = 'rgb(252, 2, 170)',
    rootStyles = '',
    text = '',
    reframe = false,
  }) => {
    const video: VideoRaster = {
      source: 'data:image/png;base64,AAAA',
      bitmap: 'data:image/png;base64,BBBB',
      geometry: [
        '197.5px',
        '131.5px',
        '10.375px',
        '9.125px',
        'contain',
        '50% 50%',
      ],
      intrinsicReadback: true,
      upsampledContain: {
        clip: [31.125, 27.375, 623.625, 421.875],
        frame: [31, 39, 625, 408],
      },
    }
    const source =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="180" viewBox="0 0 260 180">' +
          '<foreignObject width="100%" height="100%" x="0" y="0">' +
          `<div xmlns="http://www.w3.org/1999/xhtml" style="display:block;position:absolute;left:0px;top:0px;width:260px;height:180px;overflow:hidden;background-color:${background};${rootStyles}">${text}` +
          `<img src="${video.source}" style="display:block;position:absolute;left:${left};top:9.125px;width:197.5px;height:131.5px;object-fit:contain;object-position:50% 50%;background-color:rgb(25, 246, 106)"/>` +
          '</div></foreignObject></svg>',
      )
    const prepared = prepareRasterSnapshot(
      source,
      260,
      180,
      3,
      260,
      180,
      3,
      false,
      undefined,
      video,
    )
    if (!reframe) {
      expect(prepared.source).toBe(source)
      expect(prepared.readFrequently).toBeUndefined()
      return
    }

    expect(prepared.readFrequently).toBe(true)
    const svg = new DOMParser().parseFromString(
      decodeURIComponent(
        prepared.source.slice(prepared.source.indexOf(',') + 1),
      ),
      'image/svg+xml',
    )
    expect(svg.documentElement.getAttribute('viewBox')).toBe('0 0 780 540')
    const frame = svg.querySelector('img')!
    const { style } = frame.parentElement!
    expect([style.left, style.top, style.width, style.height]).toEqual([
      '31px',
      '27px',
      '593px',
      '395px',
    ])
    expect([
      frame.style.left,
      frame.style.top,
      frame.style.width,
      frame.style.height,
    ]).toEqual(['0px', '12px', '594px', '369px'])
    expect(frame.style.clipPath).toBe(
      'inset(-11.625px 1.375px -13.875px 0.125px)',
    )
    expect(frame.getAttribute('src')).toBe(
      'data:image/png;hti-device-grid=1;base64,BBBB',
    )
  },
)

async function pngSamples(source: string) {
  const image = new Image()
  image.src = source
  await image.decode()
  const canvas = document.createElement('canvas')
  const width = (canvas.width = image.naturalWidth)
  const height = (canvas.height = image.naturalHeight)
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  const samples = [0.25, 0.75].map((x) =>
    Array.from(
      context.getImageData(Math.floor(x * width), Math.floor(height / 2), 1, 1)
        .data,
    ),
  )
  return { size: [width, height], samples }
}

async function withLiveVideo(
  fit: string,
  position: string,
  [width, height]: readonly number[],
  check: (root: HTMLDivElement, video: HTMLVideoElement) => Promise<void>,
) {
  const root = document.createElement('div')
  root.style.cssText =
    'position:absolute;left:20px;top:20px;width:80px;height:64px'
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.style.cssText =
    'position:absolute;display:block;left:8px;top:6px;' +
    `width:${width}px;height:${height}px;object-fit:${fit};object-position:${position}`
  root.append(video)
  const generator = document.createElement('canvas')
  generator.width = 40
  generator.height = 24
  generator.style.cssText = 'position:absolute;left:160px;top:0'
  const context = generator.getContext('2d')!
  const stream = generator.captureStream(24)
  const [track] = stream.getVideoTracks() as CanvasCaptureMediaStreamTrack[]
  const paint = () => {
    track.requestFrame()
    context.fillStyle = 'lime'
    context.fillRect(0, 0, 20, 24)
    context.fillStyle = 'cyan'
    context.fillRect(20, 0, 20, 24)
  }
  document.body.append(root, generator)
  const timer = window.setInterval(paint, 32)
  try {
    video.srcObject = stream
    paint()
    await video.play()
    expect(stream.active).toBe(true)
    expect(video.readyState).toBeGreaterThanOrEqual(video.HAVE_CURRENT_DATA)
    expect([video.videoWidth, video.videoHeight]).toEqual([40, 24])
    const source = video.outerHTML
    await check(root, video)
    expect(video.outerHTML).toBe(source)
    expect(video.srcObject).toBe(stream)
    expect(video.paused).toBe(false)
  } finally {
    clearInterval(timer)
    video.pause()
    video.srcObject = null
    track.stop()
    root.remove()
    generator.remove()
  }
}

// Exercise the gated implementation with Chromium's real MediaStream,
// VideoFrame, and canvas codecs. The platform gate alone is substituted here.
test.runIf(server.browser === 'chromium').each([
  { name: 'a fill' },
  {
    name: 'intrinsic sizing with outside alignment',
    fit: 'none',
    position: '-22% 124%',
    destination: [-2, 9, 40, 24],
  },
  {
    name: 'scale-down with space for the intrinsic frame',
    fit: 'scale-down',
    destination: [4, 4, 40, 24],
  },
  {
    name: 'scale-down into a smaller box',
    fit: 'scale-down',
    size: [33.5, 17.5],
    destination: [2, 0, 29, 18],
  },
  { name: 'an encoding error', encodingError: true },
])(
  'uses a single live video frame and releases it after $name',
  async ({
    fit = 'fill',
    position = '50% 50%',
    size = [47.5, 31.5],
    destination = [0, 0, 48, 32],
    encodingError = false,
  }) => {
    await withLiveVideo(fit, position, size, async (root, video) => {
      const options = { pixelRatio: 2, skipFonts: true }
      const NativeFrame = VideoFrame
      const frames: VideoFrame[] = []
      const close = vi.fn()
      class ObservedFrame extends NativeFrame {
        constructor(source: CanvasImageSource, init?: VideoFrameInit) {
          super(source, init)
          frames.push(this)
        }

        override close() {
          super.close()
          close(this)
        }
      }

      vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
      vi.spyOn(navigator, 'vendor', 'get').mockReturnValue(
        'Apple Computer, Inc.',
      )
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
        'Mozilla/5.0 AppleWebKit/605.1.15 Version/27.2 Safari/605.1.15',
      )
      vi.stubGlobal('VideoFrame', ObservedFrame)
      const draw = vi.spyOn(CanvasRenderingContext2D.prototype, 'drawImage')
      try {
        if (encodingError) {
          const encode = HTMLCanvasElement.prototype.toDataURL
          vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL')
            .mockImplementationOnce(encode)
            .mockImplementationOnce(() => {
              throw new DOMException('Frame encoding refused', 'SecurityError')
            })
        }
        selectVideoRaster(root, options, 80, 64, 2, 2)
        const copy = await cloneNode(root, options, true)
        const image = copy!.querySelector('img')!
        const raster = takeVideoRaster(options)
        expect(frames).toHaveLength(1)
        const [frame] = frames
        expect(draw).toHaveBeenCalledTimes(encodingError ? 3 : 2)
        expect(draw.mock.calls[0][0]).toBe(frame)
        expect(draw.mock.calls[0].slice(1)).toEqual(destination)
        expect(draw.mock.calls[1][0]).toBe(frame)
        if (encodingError) expect(draw.mock.calls[2][0]).toBe(video)
        expect(close).toHaveBeenCalledExactlyOnceWith(frame)
        expect(() => frame.clone()).toThrow()
        const published = await pngSamples(image.src)
        expect(published.size).toEqual([40, 24])
        const [left, right] = published.samples
        // Keep the color markers meaningful across MediaStream RGB conversions.
        expect([left[3], right[3]]).toEqual([255, 255])
        expect(left[1]).toBeGreaterThan(left[0])
        expect(right[1]).toBeGreaterThan(right[0])
        expect(left[1]).toBeGreaterThan(left[2])
        expect(right[2]).toBeGreaterThan(right[0])
        expect(right[2]).toBeGreaterThan(left[2])
        if (!encodingError) {
          expect(raster!.source).toBe(image.src)
          expect(matchVideoRaster(copy!, raster!)).toBe(image)
          expect(await pngSamples(raster!.bitmap)).toEqual({
            size: size.map((axis) => axis * 2),
            samples: published.samples,
          })
        } else {
          expect(raster).toBeUndefined()
        }
      } finally {
        takeVideoRaster(options)
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
      }
    })
  },
)

test.runIf(server.browser === 'chromium')(
  'a live stream does not qualify for a private integer video crop',
  async () => {
    await withLiveVideo('none', '50% 50%', [32, 20], async (root, video) => {
      vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
      vi.spyOn(navigator, 'vendor', 'get').mockReturnValue(
        'Apple Computer, Inc.',
      )
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
        'Mozilla/5.0 AppleWebKit/605.1.15 Version/27.2 Safari/605.1.15',
      )
      const draw = vi.spyOn(CanvasRenderingContext2D.prototype, 'drawImage')
      const options = { pixelRatio: 1, skipFonts: true }
      try {
        selectVideoRaster(root, options, 80, 64, 1, 1)
        const copy = await cloneNode(root, options, true)
        expect(takeVideoRaster(options)).toBeUndefined()
        expect(draw.mock.calls).toEqual([[video, 0, 0, 40, 24]])
        const published = await pngSamples(copy!.querySelector('img')!.src)
        expect(published.size).toEqual([40, 24])
      } finally {
        takeVideoRaster(options)
        vi.restoreAllMocks()
      }
    })
  },
)
