import { resolve } from 'node:path'
import { chromium, firefox, webkit } from 'playwright'

const bundle = resolve(process.argv[2] || 'dist/html-to-image.js')
const engines = { chromium, firefox, webkit }
const selectedEngine = process.env.TEST_BROWSER
if (selectedEngine && !(selectedEngine in engines)) {
  throw new Error(`Unsupported TEST_BROWSER: ${selectedEngine}`)
}

async function measure(engine) {
  const browser = await engine.launch()
  try {
    const page = await browser.newPage()
    await page.goto('about:blank')
    await page.addScriptTag({ path: bundle })
    return await page.evaluate(async () => {
      const root = document.createElement('div')
      root.style.cssText = 'width:400px;height:340px;background:white'
      root.innerHTML = `<svg data-chart width="400" height="340" style="display:block"
        xmlns="http://www.w3.org/2000/svg">
        <defs>${Array.from(
          { length: 262 },
          (_, i) =>
            `<linearGradient id="bench-gradient-${i}"><stop offset="0" stop-color="hsl(${i},80%,45%)"/><stop offset="1" stop-color="white"/></linearGradient>`,
        ).join('')}</defs>
        <style>.bench-path {fill-rule:evenodd;stroke:green;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}</style>
        ${Array.from({ length: 334 }, (_, i) => {
          const x = (i % 20) * 20 + 2
          const y = Math.floor(i / 20) * 20 + 2
          const fill = i < 262 ? `url(#bench-gradient-${i})` : 'orange'
          return `<path class="bench-path" fill="${fill}" d="M${x} ${y}h16v16h-16Z m4 4h8v8h-8Z"/>`
        }).join('')}
      </svg>`
      document.body.append(root)
      const before = root.innerHTML
      const pathStyles = [
        'fill',
        'fill-rule',
        'stroke',
        'stroke-width',
        'stroke-linecap',
        'stroke-linejoin',
      ]
      const samples = { default: [], selected: [] }
      const median = (values) => {
        const sorted = [...values].sort((a, b) => a - b)
        return Math.round(
          (sorted[Math.floor((sorted.length - 1) / 2)] +
            sorted[Math.floor(sorted.length / 2)]) /
            2,
        )
      }
      let reference
      try {
        // One unmeasured warmup per mode, then ten interleaved runs.
        for (let i = -1; i < 10; i += 1) {
          const modes =
            i % 2 === 0 ? ['default', 'selected'] : ['selected', 'default']
          for (const mode of modes) {
            const marks = []
            const begin = performance.now()
            // eslint-disable-next-line no-await-in-loop
            const canvas = await window.htmlToImage.toCanvas(root, {
              pixelRatio: 4,
              skipFonts: true,
              filter: (node) => node.localName !== 'style',
              ...(mode === 'selected'
                ? {
                    stylePropertiesForNode: (node) =>
                      node.namespaceURI === 'http://www.w3.org/2000/svg' &&
                      node.localName === 'path' &&
                      node.closest('svg[data-chart]')
                        ? pathStyles
                        : undefined,
                  }
                : {}),
              onEvent: (event) => {
                if (event.type === 'stage')
                  marks.push([event.stage, performance.now()])
              },
            })
            const end = performance.now()
            if (canvas.width !== 1600 || canvas.height !== 1360) {
              throw new Error(
                `Unexpected canvas size: ${canvas.width}×${canvas.height}`,
              )
            }
            const data = canvas
              .getContext('2d')
              .getImageData(0, 0, canvas.width, canvas.height).data
            if (!reference) reference = data
            else if (
              !data.every((value, index) => value === reference[index])
            ) {
              throw new Error(`Pixel difference in ${mode} capture ${i}`)
            }
            if (root.innerHTML !== before) throw new Error('Source changed')
            if (i >= 0) {
              samples[mode].push({
                total: end - begin,
                ...Object.fromEntries(
                  marks.map(([stage, time], index) => [
                    stage,
                    (marks[index + 1]?.[1] ?? end) - time,
                  ]),
                ),
              })
            }
          }
        }
        return {
          paths: 334,
          gradientReferences: 262,
          pixelRatio: 4,
          matchedCaptures: 22,
          modes: Object.fromEntries(
            Object.entries(samples).map(([mode, runs]) => [
              mode,
              {
                runs,
                medianMs: Object.fromEntries(
                  Object.keys(runs[0]).map((key) => [
                    key,
                    median(runs.map((run) => run[key])),
                  ]),
                ),
              },
            ]),
          ),
        }
      } finally {
        root.remove()
      }
    })
  } finally {
    await browser.close()
  }
}

for (const [name, engine] of Object.entries(engines)) {
  if (selectedEngine && name !== selectedEngine) continue
  // eslint-disable-next-line no-await-in-loop
  const result = await measure(engine)
  console.log(JSON.stringify({ engine: name, ...result }))
}
