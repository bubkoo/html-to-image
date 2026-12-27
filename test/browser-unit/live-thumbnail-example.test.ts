import { expect, test } from 'vitest'
import { toJpeg } from '../../src'
import { createThumbnailUpdater } from '../../examples/live-thumbnail/thumbnail'

function barrier() {
  let release!: () => void
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })
  return { promise, release }
}

const dimensions = { canvasWidth: 32, canvasHeight: 16 }
const imageURL = '/test/resources/images/image.png'

async function fixture() {
  const slide = document.createElement('div')
  slide.style.cssText =
    'position:relative;width:64px;height:32px;background:rgb(220,25,30)'
  const img = new Image()
  img.src = imageURL
  img.style.cssText = 'position:absolute;right:0;bottom:0;width:8px;height:8px'
  slide.append(img)
  document.body.append(slide)
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2
  const context = canvas.getContext('2d')!
  context.fillStyle = 'white'
  context.fillRect(0, 0, 2, 2)
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((result) =>
      result ? resolve(result) : reject(new Error('Could not encode fixture')),
    ),
  )
  return { slide, blob }
}

async function inspectJpeg(dataUrl: string) {
  const image = new Image()
  image.src = dataUrl
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  const [red, , blue, alpha] = context.getImageData(4, 4, 1, 1).data
  return {
    width: canvas.width,
    height: canvas.height,
    revision: blue > red ? 'B' : 'A',
    alpha,
  }
}

test('latest thumbnail cancels an older capture while it is resolving a real image', async () => {
  const { slide, blob } = await fixture()
  const entered = barrier()
  const release = barrier()
  const exited = barrier()
  const stages: Array<[number, string]> = []
  let calls = 0
  let requests = 0
  const publications: string[] = []
  const updater = createThumbnailUpdater((node, options) => {
    const revision = ++calls
    return toJpeg(node, {
      ...options,
      skipFonts: true,
      resources: {
        async resolve({ kind }) {
          if (kind !== 'image') return undefined
          requests++
          if (revision === 1) {
            entered.release()
            try {
              await release.promise
            } finally {
              exited.release()
            }
          }
          return blob
        },
      },
      onEvent(event) {
        if (event.type === 'stage') stages.push([revision, event.stage])
      },
    })
  })
  const publish = (url: string) => publications.push(url)
  const first = updater.update('slide', slide, dimensions, publish)
  try {
    await Promise.race([
      entered.promise,
      first.then(() => {
        throw new Error('Expected image resolution before publication')
      }),
    ])
    slide.style.backgroundColor = 'rgb(25,45,220)'
    const second = updater.update('slide', slide, dimensions, publish)
    // The old resolver is still blocked. The new thumbnail must finish and
    // the superseded capture must settle without waiting for that resolver.
    await expect(first).resolves.toBe('superseded')
    await expect(second).resolves.toBe('published')
    expect(publications).toHaveLength(1)
    expect(await inspectJpeg(publications[0])).toEqual({
      width: 32,
      height: 16,
      revision: 'B',
      alpha: 255,
    })
    expect(requests).toBe(2)
    expect(stages.filter(([, stage]) => stage === 'clone')).toHaveLength(2)
    expect(
      stages.filter(
        ([revision, stage]) => revision === 1 && stage === 'render',
      ),
    ).toEqual([])
  } finally {
    updater.dispose()
    release.release()
    slide.remove()
    if (requests) await exited.promise
    await first
  }
  expect(publications).toHaveLength(1)
})

test('three explicit draws of one static capture retain the same JPEG and resolve the image once', async () => {
  const { slide, blob } = await fixture()
  let requests = 0
  const options = {
    ...dimensions,
    pixelRatio: 1,
    quality: 0.75,
    skipFonts: true,
    resources: {
      resolve() {
        requests++
        return blob
      },
    },
  }
  try {
    const first = await toJpeg(slide, options)
    const second = await toJpeg(slide, options)
    const third = await toJpeg(slide, options)
    expect([first, second]).toEqual([third, third])
    expect(requests).toBe(3)
    requests = 0
    expect(await toJpeg(slide, { ...options, stabilizationAttempts: 3 })).toBe(
      third,
    )
    expect(requests).toBe(1)
    expect(await inspectJpeg(third)).toEqual({
      width: 32,
      height: 16,
      revision: 'A',
      alpha: 255,
    })
  } finally {
    slide.remove()
  }
})

test('an old completion that ignores cancellation cannot publish, and page IDs are independent', async () => {
  const node = document.createElement('div')
  const jobs: Array<{
    signal: AbortSignal
    resolve: (url: string) => void
  }> = []
  // Simulate an encoder (or application wrapper) that completes anyway after
  // abort. The latest-job identity check is independent of cancellation.
  const updater = createThumbnailUpdater(
    (_, options) =>
      new Promise<string>((resolve) =>
        jobs.push({ signal: options.signal, resolve }),
      ),
  )
  const publications: string[] = []
  const publish = (url: string) => publications.push(url)
  const first = updater.update('a', node, dimensions, publish)
  const unrelated = updater.update('b', node, dimensions, publish)
  updater.cancel('a')
  const latest = updater.update('a', node, dimensions, publish)
  expect(jobs.map(({ signal }) => signal.aborted)).toEqual([true, false, false])
  const jpeg = (tag: string) => 'data:image/jpeg;base64,' + tag
  jobs[2].resolve(jpeg('latest'))
  jobs[0].resolve(jpeg('old'))
  jobs[1].resolve(jpeg('unrelated'))
  expect(await latest).toBe('published')
  expect(await first).toBe('superseded')
  expect(await unrelated).toBe('published')
  expect(publications).toEqual([jpeg('latest'), jpeg('unrelated')])

  const pending = updater.update('a', node, dimensions, publish)
  updater.dispose()
  expect(jobs[3].signal.aborted).toBe(true)
  jobs[3].resolve(jpeg('disposed'))
  expect(await pending).toBe('superseded')
  expect(publications).toHaveLength(2)
})

test('latest thumbnail propagates a real capture timeout instead of treating it as superseded', async () => {
  const { slide, blob } = await fixture()
  const release = barrier()
  let published = false
  const updater = createThumbnailUpdater((node, options) =>
    toJpeg(node, {
      ...options,
      skipFonts: true,
      resources: {
        async resolve() {
          await release.promise
          return blob
        },
      },
    }),
  )
  try {
    await expect(
      updater.update('slide', slide, { ...dimensions, timeout: 100 }, () => {
        published = true
      }),
    ).rejects.toMatchObject({ name: 'TimeoutError' })
    expect(published).toBe(false)
  } finally {
    updater.dispose()
    release.release()
    slide.remove()
  }
})

test('latest thumbnail rejects an empty encoding instead of replacing the previous image', async () => {
  const updater = createThumbnailUpdater(async () => 'data:,')
  try {
    await expect(
      updater.update('slide', document.createElement('div'), dimensions, () => {
        throw new Error('Must not publish an empty thumbnail')
      }),
    ).rejects.toThrow('The browser could not encode the JPEG thumbnail')
  } finally {
    updater.dispose()
  }
})

test('an edit invalidates both a late success and a late failure before the next debounce fires', async () => {
  const node = document.createElement('div')
  const release = barrier()
  const publish = () => {
    throw new Error('Must not publish during debounce')
  }
  const failure = new Error('Failed to encode')
  const updater = createThumbnailUpdater(async (_, options) => {
    await release.promise
    if (options.quality === 0) throw failure
    return 'data:image/jpeg;base64,old'
  })
  const a = updater.update('a', node, dimensions, publish)
  const b = updater.update('b', node, { ...dimensions, quality: 0 }, publish)
  updater.cancel('a')
  updater.cancel('b')
  release.release()
  await expect(Promise.all([a, b])).resolves.toEqual([
    'superseded',
    'superseded',
  ])
  await expect(
    updater.update('b', node, { ...dimensions, quality: 0 }, publish),
  ).rejects.toBe(failure)
})

test('a newer edit from an abort listener wins before encoding starts', async () => {
  const node = document.createElement('div')
  const release = barrier()
  const published: string[] = []
  const publish = (jpeg: string) => published.push(jpeg)
  let latest: Promise<string> | undefined
  let calls = 0
  const updater = createThumbnailUpdater(async (_, { signal }) => {
    const revision = ++calls
    if (revision === 1) {
      signal.addEventListener('abort', () => {
        latest = updater.update('a', node, dimensions, publish)
      })
    }
    await release.promise
    return 'data:image/jpeg;base64,' + revision
  })
  const first = updater.update('a', node, dimensions, publish)
  const second = updater.update('a', node, dimensions, publish)
  release.release()
  expect(await Promise.all([first, second, latest])).toEqual([
    'superseded',
    'superseded',
    'published',
  ])
  expect(calls).toBe(2)
  expect(published).toEqual(['data:image/jpeg;base64,2'])
})
