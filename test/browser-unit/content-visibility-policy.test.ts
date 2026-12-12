import { expect, test } from 'vitest'
import { commands, server } from 'vitest/browser'

test('optional visibility parsing respects the caller Trusted Types policy', async () => {
  const frame = document.createElement('iframe')
  const nonce = crypto.randomUUID()
  const apiURL = new URL('/src/index.ts', location.href).href
  let receive: (event: MessageEvent) => void
  let timer: ReturnType<typeof setTimeout>
  const result = new Promise<{
    error?: string
    trustedTypesSupported: boolean
    parserBlocked: boolean
    active: boolean
    sourceUnchanged: boolean
    svg: boolean
  }>((resolve, reject) => {
    receive = (event) => {
      if (event.source === frame.contentWindow && event.data?.nonce === nonce)
        resolve(event.data)
    }
    window.addEventListener('message', receive)
    timer = setTimeout(
      () => reject(new Error('Policy fixture did not return')),
      15000,
    )
  })
  frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'"><script type="module">
    const report = { nonce: ${JSON.stringify(nonce)}, trustedTypesSupported: 'trustedTypes' in window };
    try {
      try { new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg"/>', 'image/svg+xml'); report.parserBlocked = false; }
      catch (error) { report.parserBlocked = error instanceof TypeError; }
      const api = await import(${JSON.stringify(apiURL)});
      const root = document.createElement('div');
      root.style.cssText = 'width:160px;height:80px;background:red;content-visibility:auto';
      const box = document.createElement('div');
      box.style.cssText = 'width:160px;height:40px;margin-top:24px;background:blue';
      const style = document.createElement('style');
      style.textContent = 'div{color:green}';
      root.append(style, box);
      document.body.append(root);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      report.active = box.checkVisibility({ contentVisibilityAuto: true });
      const before = root.outerHTML;
      const renderer = api.createRenderer({ pixelRatio: 1, skipFonts: true });
      try {
        const capture = await renderer.capture(root);
        report.svg = (await capture.toSvg()).startsWith('data:image/svg+xml');
        report.sourceUnchanged = root.outerHTML === before;
      } finally { renderer.dispose(); }
    } catch (error) { report.error = String(error); }
    parent.postMessage(report, '*');
  </script>`
  try {
    document.body.append(frame)
    const report = await result
    await commands.recordScrollbarBoxEvidence(
      JSON.stringify({
        engine: server.browser,
        kind: 'content-visibility-policy',
        ...report,
      }),
    )
    expect(report.error).toBeUndefined()
    expect(report.active).toBe(true)
    expect(report.parserBlocked).toBe(report.trustedTypesSupported)
    expect(report.svg).toBe(true)
    expect(report.sourceUnchanged).toBe(true)
  } finally {
    clearTimeout(timer!)
    window.removeEventListener('message', receive!)
    frame.remove()
  }
})
