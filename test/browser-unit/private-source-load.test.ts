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
