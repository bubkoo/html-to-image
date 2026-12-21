import { expect, test } from 'vitest'
import { toSvg } from '../../src'
import { serializeStyle } from '../../src/style-serialization'

test('a copied style without a mask border keeps its native text', () => {
  const source = document.createElement('div')
  source.style.cssText = 'width:20px;height:10px;background:green'
  document.body.append(source)
  try {
    const computed = getComputedStyle(source)
    const copy = document.createElement('div').style
    for (let i = 0; i < computed.length; i += 1) {
      const name = computed.item(i)
      copy.setProperty(name, computed.getPropertyValue(name))
    }
    const native = copy.cssText
    expect(native).toContain('width: 20px')
    expect(serializeStyle(copy, native)).toBe(native)
  } finally {
    source.remove()
  }
})

test('copying an element does not resolve style accessors once per property', async () => {
  const source = document.createElement('div')
  source.dataset.copyCost = ''
  source.style.cssText = 'width:20px;height:10px;background:green'
  document.body.append(source)
  const propertyCount = getComputedStyle(source).length
  const prototype = CSSStyleDeclaration.prototype
  const accessors = ['getPropertyValue', 'setProperty'] as const
  const descriptors = accessors.map((name) =>
    Object.getOwnPropertyDescriptor(prototype, name)!,
  )
  const reads = { getPropertyValue: 0, setProperty: 0 }
  let url: string
  try {
    accessors.forEach((name, index) =>
      Object.defineProperty(prototype, name, {
        configurable: true,
        get() {
          reads[name] += 1
          return descriptors[index].value
        },
      }),
    )
    url = await toSvg(source, { skipFonts: true })
  } finally {
    accessors.forEach((name, index) =>
      Object.defineProperty(prototype, name, descriptors[index]),
    )
    source.remove()
  }
  const output = await fetch(url).then((response) => response.text())
  const copy = new DOMParser()
    .parseFromString(output, 'image/svg+xml')
    .querySelector('[data-copy-cost]')
  expect(copy?.getAttribute('style')).toContain('width: 20px')
  expect(reads.setProperty).toBeLessThan(propertyCount)
  expect(reads.getPropertyValue).toBeLessThan(propertyCount)
})
