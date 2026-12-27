import { expect, test } from 'vitest'
import * as api from '../../src'

test.each([false, true])(
  'freezes a single object URL added by onClone (handler=%s)',
  async (handler) => {
    const path = '/test/browser/fixtures/added-images.mjs'
    const { checkAddedImage } = await import(/* @vite-ignore */ path)
    expect(await checkAddedImage(api, handler)).toBe(true)
  },
)

function setup() {
  const node = document.createElement('div')
  node.style.cssText = 'width:16px;height:16px'
  document.body.append(node)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 16
  const png = canvas.toDataURL()
  const blob = new Blob(
    [Uint8Array.from(atob(png.split(',')[1]), (c) => c.charCodeAt(0))],
    { type: 'image/png' },
  )
  const url = URL.createObjectURL(blob)
  function add(root: Element) {
    const image = root.ownerDocument.createElement('img')
    image.style.cssText = 'width:16px;height:16px'
    image.srcset = url + ' 1.0x'
    root.append(image)
    return image
  }
  return {
    node,
    png,
    blob,
    url,
    add,
    dispose() {
      node.remove()
      URL.revokeObjectURL(url)
    },
  }
}

test('only selects unambiguous added images and leaves existing source edits alone', async () => {
  const { node, url, add, dispose } = setup()
  const original = node.appendChild(document.createElement('img'))
  original.style.cssText = 'width:16px;height:16px'
  const requested: string[] = []
  try {
    const svg = await api.toSvg(node, {
      skipFonts: true,
      onClone({ root }) {
        root.querySelector('img')!.srcset = url
        const rejected = [
          url + ' 2x',
          url + ' 16w',
          url + ' 1x, ' + url + ' 2x',
          url + ',' + url,
          url + '#view',
          url + '?cache',
          'https://example.invalid/a.png',
          'data:,',
        ]
        rejected.forEach((value) => {
          add(root).srcset = value
        })
        add(root).setAttribute('src', '')
        add(root).style.width = 'auto'
        const picture = root.appendChild(
          root.ownerDocument.createElement('picture'),
        )
        add(picture)
      },
      resources: {
        resolve({ url: address }) {
          requested.push(address)
          return undefined
        },
      },
    })
    expect(requested).toEqual([])
    expect(decodeURIComponent(svg)).toContain(url)
    expect(original.hasAttribute('srcset')).toBe(false)
  } finally {
    dispose()
  }
})

test('a plugin can add an image, or override a previous choice before discovery', async () => {
  const { node, png, url, add, dispose, blob } = setup()
  const requested: string[] = []
  try {
    const svg = await api.toSvg(node, {
      skipFonts: true,
      onClone({ root }) {
        add(root)
      },
      plugins: [
        {
          name: 'assets',
          transformClone({ root }) {
            root.querySelector('img')!.srcset = png
            add(root)
          },
          resolveResource({ url: address }) {
            requested.push(address)
            return blob
          },
        },
      ],
    })
    expect(requested).toEqual([url])
    expect(decodeURIComponent(svg)).not.toContain(url)
  } finally {
    dispose()
  }
})

test('an added object URL uses the image error policy and awaits recovery', async () => {
  const { node, url, add, png, dispose } = setup()
  URL.revokeObjectURL(url)
  let image: HTMLImageElement
  const options: api.Options = {
    skipFonts: true,
    onClone({ root }) {
      image = add(root)
    },
  }
  try {
    await expect(api.toSvg(node, options)).rejects.toMatchObject({
      diagnostic: { resource: url, kind: 'image', fallback: 'reject' },
    })
    const placeholder = await api.toSvg(node, {
      ...options,
      imagePlaceholder: png,
      onImageErrorHandler() {
        throw new Error('unexpected error')
      },
    })
    expect(decodeURIComponent(placeholder)).toContain(png)
    const calls: string[] = []
    const recovered = await api.toSvg(node, {
      ...options,
      async onImageErrorHandler(event) {
        expect(this).toBe(image)
        expect(image.srcset).toBe('')
        await Promise.resolve()
        image.src = png
        calls.push((event as Event).type)
      },
    })
    expect(calls).toEqual(['error'])
    expect(decodeURIComponent(recovered)).toContain(png)
    const failure = new Error('resolver failure')
    await expect(
      api.toSvg(node, {
        ...options,
        imagePlaceholder: png,
        onImageErrorHandler() {
          throw new Error('unexpected error')
        },
        resources: {
          resolve() {
            throw failure
          },
        },
      }),
    ).rejects.toMatchObject({ cause: failure })
  } finally {
    dispose()
  }
})

test('an asynchronous sibling handler can replace an added candidate', async () => {
  const { node, url, png, add, dispose } = setup()
  const requests: string[] = []
  let image: HTMLImageElement
  try {
    const svg = await api.toSvg(node, {
      skipFonts: true,
      onClone({ root }) {
        image = add(root)
        const broken = root.ownerDocument.createElement('img')
        broken.src = 'data:image/png;base64,broken'
        root.append(broken)
      },
      resources: {
        resolve({ url: address }) {
          requests.push(address)
          return undefined
        },
      },
      async onImageErrorHandler() {
        await Promise.resolve()
        image.style.objectFit = 'none'
        image.srcset = png + ' 2x'
      },
    })
    const raw = decodeURIComponent(svg)
    expect(requests).toEqual([])
    expect(raw).not.toContain(url)
    expect(raw).toContain(png + ' 2x')
    expect(raw).toContain('object-fit: none')
  } finally {
    dispose()
  }
})

test('cancels an added image without invoking its error handler', async () => {
  const { node, add, dispose } = setup()
  const control = new AbortController()
  const reason = new Error('aborted during image resolution')
  let errors = 0
  try {
    await expect(
      api.toSvg(node, {
        skipFonts: true,
        signal: control.signal,
        onClone({ root }) {
          add(root)
        },
        resources: {
          resolve() {
            control.abort(reason)
            return undefined
          },
        },
        onImageErrorHandler() {
          errors += 1
        },
      }),
    ).rejects.toBe(reason)
    expect(errors).toBe(0)
  } finally {
    dispose()
  }
})

test('does not infer a selection in a live document or for an existing copy without a frozen fit', async () => {
  const { node, url, add, dispose } = setup()
  const requested: string[] = []
  const options: api.Options = {
    skipFonts: true,
    resources: {
      resolve({ url: address }) {
        requested.push(address)
        return undefined
      },
    },
  }
  try {
    const active = await api.toSvg(node, {
      ...options,
      onClone({ root }) {
        document.adoptNode(root)
        add(root)
      },
    })
    expect(decodeURIComponent(active)).toContain(url)
    const source = add(node)
    await source.decode()
    const copied = await api.toSvg(node, {
      ...options,
      onClone({ root }) {
        root.querySelector('img')!.style.removeProperty('object-fit')
      },
    })
    expect(decodeURIComponent(copied)).toContain(url)
    expect(requested).toEqual([])
  } finally {
    dispose()
  }
})
