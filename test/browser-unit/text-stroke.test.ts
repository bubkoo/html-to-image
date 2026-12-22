import { expect, test } from 'vitest'
import { server } from 'vitest/browser'
import { toImageData } from '../../src'

test('HTML text retains its WebKit stroke and explicit transparent overrides', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'width:260px;height:90px;background:white;color:white'
  const label = document.createElement('span')
  label.style.cssText =
    'font:700 52px/85px Arial,sans-serif;-webkit-text-stroke:4px red'
  label.textContent = 'Canvas'
  root.append(label)
  document.body.append(root)

  const redPixels = async () => {
    const { data } = await toImageData(root, { pixelRatio: 1, skipFonts: true })
    let count = 0
    for (let index = 0; index < data.length; index += 4) {
      if (data[index] > 180 && data[index + 1] < 80 && data[index + 2] < 80)
        count += 1
    }
    return count
  }

  const sheet = document.createElement('style')
  try {
    expect(await redPixels()).toBeGreaterThan(300)
    if (
      server.browser === 'webkit' &&
      CSS.supports('stroke-color', 'transparent')
    ) {
      root.style.setProperty('stroke-color', 'transparent')
      expect(await redPixels()).toBe(0)
      root.style.removeProperty('stroke-color')

      label.className = 'explicit-transparent-stroke'
      sheet.textContent =
        '.explicit-transparent-stroke { stroke-color: transparent }'
      document.head.append(sheet)
      expect(await redPixels()).toBe(0)
    }
  } finally {
    sheet.remove()
    root.remove()
  }
})

test.runIf(
  server.browser === 'webkit' && CSS.supports('stroke-color', 'transparent'),
)(
  'text background uses the default stroke when the page has no override',
  async () => {
    const label = document.createElement('div')
    label.style.cssText =
      'width:480px;height:80px;font:700 80px/80px Arial,sans-serif;' +
      'background-image:linear-gradient(45deg,#54c8fa,#be1cfa,#54c8fa);' +
      'background-clip:text;-webkit-text-fill-color:transparent'
    label.textContent = 'Gradient text'
    document.body.append(label)
    const options = { pixelRatio: 1, skipFonts: true, backgroundColor: 'white' }
    try {
      const exported = await toImageData(label, options)
      const initial = await toImageData(label, {
        ...options,
        onClone({ root }) {
          root.style.setProperty('stroke-color', 'initial')
        },
      })
      const differences = exported.data.reduce(
        (count, value, i) => count + Number(value !== initial.data[i]),
        0,
      )
      expect(differences).toBe(0)

      label.style.setProperty('stroke-color', 'transparent')
      await toImageData(label, {
        ...options,
        onClone({ root }) {
          expect(root.style.getPropertyValue('stroke-color')).toMatch(
            /^(?:transparent|rgba\(0, 0, 0, 0\))$/,
          )
        },
      })
    } finally {
      label.remove()
    }
  },
)
