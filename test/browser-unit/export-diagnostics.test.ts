import { expect, test, vi } from 'vitest'
import * as api from '../../src'

test('reports resource recovery and the dimensions of each completed output', async () => {
  const fixtureURL = '/test/browser/fixtures/export-diagnostics.mjs'
  const { checkExportDiagnostics, verifyExportDiagnostics } = await import(
    /* @vite-ignore */ fixtureURL
  )
  verifyExportDiagnostics(await checkExportDiagnostics(api))
})

test.each([
  { name: 'frozen error', reason: Object.freeze(new Error('frozen')) },
  { name: 'non-error', reason: 'failed' },
])('preserves a poster rejection with a $name', async ({ reason }) => {
  const video = document.createElement('video')
  video.width = 16
  video.height = 16
  video.poster = 'data:image/png;base64,YnJva2Vu'
  document.body.appendChild(video)
  const warnings: api.CaptureDiagnostic[] = []
  try {
    vi.stubGlobal(
      'Image',
      class {
        constructor() {
          throw reason
        }
      },
    )
    await expect(
      api.toPng(video, {
        skipFonts: true,
        onEvent(event) {
          if (event.type === 'warning') warnings.push(event.diagnostic)
        },
      }),
    ).rejects.toBe(reason)
    expect(warnings).toEqual([
      expect.objectContaining({ kind: 'image', reason: 'decode', fallback: 'reject' }),
    ])
  } finally {
    vi.unstubAllGlobals()
    video.remove()
  }
})

test('an empty reader result is not reported as a poster decode failure', async () => {
  const video = document.createElement('video')
  video.width = 16
  video.height = 16
  video.poster = 'data:image/png;base64,YnJva2Vu'
  document.body.appendChild(video)
  const warnings: api.CaptureDiagnostic[] = []
  const read = vi.spyOn(FileReader.prototype, 'result', 'get').mockReturnValue('')
  try {
    await expect(
      api.toPng(video, {
        skipFonts: true,
        onEvent(event) {
          if (event.type === 'warning') warnings.push(event.diagnostic)
        },
      }),
    ).rejects.toThrow('Image could not be loaded')
    expect(read).toHaveBeenCalledTimes(1)
    expect(warnings).toEqual([])
  } finally {
    read.mockRestore()
    video.remove()
  }
})
