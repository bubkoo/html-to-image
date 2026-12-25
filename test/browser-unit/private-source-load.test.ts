import { expect, test, vi } from 'vitest'
import { createImage } from '../../src/util'

const bad = 'data:image/svg+xml;charset=utf-8,%3Csvg'
const good =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="3" height="2"/>',
  )

test('a failed private load can use the frozen SVG on the same image', async () => {
  const img = new Image()
  const loaded = await createImage(bad, {}, img, good)
  expect(loaded).toBe(img)
  expect(img.src).toBe(good)
  expect([img.naturalWidth, img.naturalHeight]).toEqual([3, 2])
  expect(img.onload).toBeNull()
  expect(img.onerror).toBeNull()
})

test('a failed original source still rejects without another load', async () => {
  const img = new Image()
  const source = vi.spyOn(img, 'src', 'set')
  try {
    await expect(createImage(bad, {}, img, bad + 'x')).rejects.toThrow(
      'Image could not be loaded',
    )
    expect(source.mock.calls.map(([value]) => value)).toEqual([
      bad,
      bad + 'x',
      '',
    ])
  } finally {
    source.mockRestore()
  }
})

test.each(['timeout', 'abort', 'abort after fallback'])(
  'private image fallback keeps the original %s',
  async (scenario) => {
    const img = new Image()
    const controller = new AbortController()
    const source = vi.spyOn(img, 'src', 'set').mockImplementation(() => {})
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const result = createImage(
        bad,
        { signal: controller.signal, timeout: 100 },
        img,
        good,
      ).catch((error: unknown) => error)
      vi.advanceTimersByTime(99)
      if (scenario !== 'abort') img.dispatchEvent(new Event('error'))
      const reason = Object.freeze({ cancelled: true })
      if (scenario === 'timeout') vi.advanceTimersByTime(1)
      else controller.abort(reason)
      expect(img.onload).toBeNull()
      expect(img.onerror).toBeNull()
      img.dispatchEvent(new Event('error'))
      const outcome = await result
      if (scenario === 'timeout')
        expect(outcome).toMatchObject({ name: 'TimeoutError' })
      else expect(outcome).toBe(reason)
      expect(source.mock.calls.map(([value]) => value)).toEqual(
        scenario === 'abort' ? [bad, ''] : [bad, good, ''],
      )
    } finally {
      vi.useRealTimers()
      source.mockRestore()
    }
  },
)

test('a throwing original URL setter rejects and releases both handlers', async () => {
  const img = new Image()
  const reason = new Error('Original URL assignment failed')
  const source = vi.spyOn(img, 'src', 'set').mockImplementation((url) => {
    if (url === good) throw reason
  })
  try {
    const result = createImage(bad, {}, img, good)
    const rejected = expect(result).rejects.toBe(reason)
    img.dispatchEvent(new Event('error'))
    await rejected
    expect(img.onload).toBeNull()
    expect(img.onerror).toBeNull()
    img.dispatchEvent(new Event('error'))
    expect(source.mock.calls.map(([url]) => url)).toEqual([bad, good, ''])
  } finally {
    source.mockRestore()
  }
})

test('a coincident private load error cannot start a fallback after abort', async () => {
  const img = new Image()
  const controller = new AbortController()
  const reason = Object.freeze({ cancelled: true })
  const source = vi.spyOn(img, 'src', 'set').mockImplementation(() => {})
  // Arrange an error while the signal is aborted, before the image listener runs.
  controller.signal.addEventListener(
    'abort',
    () => img.dispatchEvent(new Event('error')),
    { once: true },
  )
  try {
    const result = createImage(bad, { signal: controller.signal }, img, good)
    const rejected = expect(result).rejects.toBe(reason)
    controller.abort(reason)
    await rejected
    expect(img.onload).toBeNull()
    expect(img.onerror).toBeNull()
    expect(source.mock.calls.map(([url]) => url)).toEqual([bad, ''])
  } finally {
    source.mockRestore()
  }
})
