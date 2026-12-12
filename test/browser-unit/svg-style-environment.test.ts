import { expect, test } from 'vitest'
import { createSVGStyleEnvironment } from '../../src/svg-style-scope'

const reasons: Array<{ name: string; create: () => unknown }> = [
  { name: 'null', create: () => null },
  { name: 'false', create: () => false },
  { name: 'zero', create: () => 0 },
  { name: 'empty string', create: () => '' },
  { name: 'object', create: () => Object.freeze({ reason: 'cancelled' }) },
  {
    name: 'non-stringifiable object',
    create: () => ({
      toString() {
        throw new Error('Cancellation must not stringify its reason')
      },
    }),
  },
  { name: 'Error', create: () => new Error('Original cancellation reason') },
]

function observe<T>(promise: Promise<T>) {
  return promise.then(
    (value) => ({ status: 'fulfilled' as const, value }),
    (reason: unknown) => ({ status: 'rejected' as const, reason }),
  )
}

function frameCount() {
  return document.querySelectorAll('iframe[aria-hidden="true"]').length
}

test('measurement preserves a different source base without changing its DOM or permitting active content', async () => {
  const source = document.implementation.createHTMLDocument('source')
  const sourceBase = source.createElement('base')
  sourceBase.href =
    location.origin +
    '/test/browser/fixtures/svg-relative-paint/page.html?x="&y=<source>'
  source.head.append(sourceBase)
  const before = source.documentElement.outerHTML
  const frames = frameCount()
  const environment = createSVGStyleEnvironment(source)
  try {
    const measured = await environment.getDocument()
    expect(measured.baseURI).toBe(source.baseURI)
    expect(new URL('assets/sprite.svg', measured.baseURI).href).toBe(
      new URL('assets/sprite.svg', source.baseURI).href,
    )
    expect(measured.defaultView!.frameElement!.ownerDocument).toBe(document)
    expect(measured.querySelectorAll('base')).toHaveLength(1)
    expect(measured.querySelector('source')).toBeNull()
    expect(measured.defaultView!.frameElement!.getAttribute('sandbox')).toBe(
      'allow-same-origin',
    )
    const untrustedBase = measured.createElement('base')
    untrustedBase.href = location.origin + '/forbidden-base/'
    measured.body.append(untrustedBase)
    expect(measured.baseURI).toBe(source.baseURI)
    const script = measured.createElement('script')
    script.textContent = 'window.__svgStyleScriptExecuted = true'
    measured.body.append(script)
    expect(Reflect.get(measured.defaultView!, '__svgStyleScriptExecuted')).toBe(
      undefined,
    )
    const image = measured.createElement('img')
    image.src =
      'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
    measured.body.append(image)
    expect(
      await image.decode().then(
        () => true,
        () => false,
      ),
    ).toBe(false)
    // Mutating the trusted base is denied too; native CSP may fall back to the
    // embedding document instead of retaining the base's former URL.
    measured.querySelector('base')!.href = untrustedBase.href
    expect(measured.baseURI).not.toBe(untrustedBase.href)
    expect(source.documentElement.outerHTML).toBe(before)
  } finally {
    environment.dispose()
    expect(frameCount()).toBe(frames)
  }
})

test('an inherited base restriction rejects an incorrect measurement base and removes the frame', async () => {
  const library = document.createElement('iframe')
  const loaded = new Promise<void>((resolve) => {
    library.onload = () => resolve()
  })
  library.srcdoc =
    '<!doctype html><meta http-equiv="Content-Security-Policy" content="base-uri \'none\'">'
  document.body.append(library)
  try {
    await loaded
    library.onload = null
    const view = library.contentWindow as Window & typeof globalThis
    const module = (await view.Function(
      'return import("/src/svg-style-scope.ts")',
    )()) as typeof import('../../src/svg-style-scope')
    const source = document.implementation.createHTMLDocument('source')
    const base = source.createElement('base')
    base.href = location.origin + '/different-source/page.html'
    source.head.append(base)
    const before = source.documentElement.outerHTML
    const environment = module.createSVGStyleEnvironment(source)
    try {
      const outcome = await observe(environment.getDocument())
      expect(outcome.status).toBe('rejected')
      if (outcome.status === 'rejected')
        expect((outcome.reason as Error).message).toBe(
          'SVG style environment could not preserve the source base URI',
        )
      expect(view.document.querySelector('iframe')).toBeNull()
      expect(source.documentElement.outerHTML).toBe(before)
    } finally {
      environment.dispose()
    }
  } finally {
    library.onload = null
    library.remove()
  }
})

const phases = [
  'before starting',
  'while loading',
  'before locking resources',
  'after loading',
]

phases.forEach((phase) => {
  reasons.forEach((item) => {
    test(`SVG style environment preserves ${item.name} cancellation ${phase}`, async () => {
      const frames = frameCount()
      const controller = new AbortController()
      const reason = item.create()
      if (phase === 'before starting') controller.abort(reason)
      const environment = createSVGStyleEnvironment(document, controller.signal)
      try {
        const abortOnReady =
          phase === 'before locking resources'
            ? environment.getDocument(true).then(() => controller.abort(reason))
            : undefined
        if (phase === 'after loading') {
          const ownedDocument = await environment.getDocument()
          expect(
            ownedDocument.querySelector('meta[data-svg-style-policy]'),
          ).not.toBeNull()
          controller.abort(reason)
        }
        const result = observe(environment.getDocument())
        if (phase === 'while loading') {
          // The real frame has been appended, but its asynchronous srcdoc load
          // has not been allowed to run before this native abort.
          expect(frameCount()).toBe(frames + 1)
          controller.abort(reason)
        }
        await abortOnReady
        const outcome = await result
        expect(outcome.status).toBe('rejected')
        if (outcome.status === 'rejected') expect(outcome.reason).toBe(reason)
        expect(frameCount()).toBe(frames)
      } finally {
        environment.dispose()
        environment.dispose()
        expect(frameCount()).toBe(frames)
      }
    })
  })
})

test('disposing a pending SVG style environment rejects and removes its real frame', async () => {
  const frames = frameCount()
  const environment = createSVGStyleEnvironment(document)
  const result = observe(environment.getDocument())
  expect(frameCount()).toBe(frames + 1)
  environment.dispose()
  environment.dispose()
  const outcome = await result
  expect(outcome.status).toBe('rejected')
  if (outcome.status === 'rejected')
    expect((outcome.reason as DOMException).name).toBe('AbortError')
  expect(frameCount()).toBe(frames)
  const subsequent = await observe(environment.getDocument())
  expect(subsequent.status).toBe('rejected')
  if (subsequent.status === 'rejected')
    expect((subsequent.reason as Error).message).toContain('disposed')
})

test('disposing after frame load cannot deliver the document to a pending untrusted consumer', async () => {
  const frames = frameCount()
  const environment = createSVGStyleEnvironment(document)
  try {
    const disposal = environment
      .getDocument(true)
      .then(() => environment.dispose())
    const result = observe(environment.getDocument())
    await disposal
    const outcome = await result
    expect(outcome.status).toBe('rejected')
    if (outcome.status === 'rejected')
      expect((outcome.reason as Error).message).toContain('disposed')
    expect(frameCount()).toBe(frames)
  } finally {
    environment.dispose()
  }
})

test('a removed SVG style frame rejects at the original readiness deadline and is cleaned up', async () => {
  const existingFrames = Array.from(
    document.querySelectorAll('iframe[aria-hidden="true"]'),
  )
  const environment = createSVGStyleEnvironment(document)
  const result = observe(environment.getDocument())
  const frame = Array.from(
    document.querySelectorAll('iframe[aria-hidden="true"]'),
  ).find((candidate) => !existingFrames.includes(candidate))
  expect(frame).toBeDefined()
  frame!.remove()
  try {
    const outcome = await result
    expect(outcome.status).toBe('rejected')
    if (outcome.status === 'rejected')
      expect((outcome.reason as Error).message).toBe(
        'SVG style environment did not become ready',
      )
    frame!.dispatchEvent(new Event('load'))
    expect(frameCount()).toBe(existingFrames.length)
  } finally {
    environment.dispose()
    expect(frameCount()).toBe(existingFrames.length)
  }
})

test.each(['InvalidModificationError', 'NotSupportedError'])(
  'transferring a loaded source font handles %s without leaking its measurement frame',
  async (name) => {
    type MutableFontSet = FontFaceSet & {
      add(font: FontFace): FontFaceSet
      delete(font: FontFace): boolean
    }
    const face = await new FontFace(
      'SVGTransfer-' + crypto.randomUUID(),
      'url(/test/browser/fixtures/font-metrics.ttf)',
    ).load()
    const sourceFonts = document.fonts as MutableFontSet
    sourceFonts.add(face)
    const frames = frameCount()
    const reason = new DOMException('source face cannot be transferred', name)
    let transfers = 0
    const interruptTransfer = (event: Event) => {
      const frame = event.target
      if (
        !(frame instanceof HTMLIFrameElement) ||
        !frame.contentDocument?.querySelector('meta[data-svg-style-policy]')
      )
        return
      const fonts = frame.contentDocument.fonts as MutableFontSet
      const add = fonts.add
      Object.defineProperty(fonts, 'add', {
        configurable: true,
        value(font: FontFace) {
          if (font === face) {
            transfers += 1
            throw reason
          }
          return Reflect.apply(add, fonts, [font])
        },
      })
    }
    document.addEventListener('load', interruptTransfer, true)
    const environment = createSVGStyleEnvironment(document)
    try {
      const outcome = await observe(environment.getDocument())
      expect(transfers).toBe(1)
      if (name === 'InvalidModificationError') {
        // A CSS-connected face rejected by another native FontFaceSet is an
        // optional transfer; existing resource embedding remains available.
        expect(outcome.status).toBe('fulfilled')
      } else {
        expect(outcome.status).toBe('rejected')
        if (outcome.status === 'rejected') expect(outcome.reason).toBe(reason)
        expect(frameCount()).toBe(frames)
      }
    } finally {
      environment.dispose()
      document.removeEventListener('load', interruptTransfer, true)
      sourceFonts.delete(face)
      expect(frameCount()).toBe(frames)
    }
  },
)
