import { expect, test, vi } from 'vitest'
import { ResourceLoader } from '../../src/resource-loader'

test.each(['', '&%5FhtmlToImage=a%20b&_htmlToImage=two'])(
  'cache busting preserves unrelated query fields across redirects with caller fields %s',
  async (caller) => {
    const query = 'q=a%20b~&flag&v=x&v=y&empty=&path=%2f'
    const suffix = caller ? '&tail=~' : ''
    const url = 'https://example.test/a?' + query + caller + suffix + '#icon'
    const loader = new ResourceLoader(
      { cacheBust: true },
      { signal: new AbortController().signal },
    )
    const fetch = vi
      .spyOn(window, 'fetch')
      .mockImplementation(async (input) => {
        const response = new Response('image')
        return Object.defineProperty(response, 'url', {
          value: String(input).replace('/a?', '/b?more=~&'),
        })
      })
    await loader.load(url, 'image')
    const request = String(fetch.mock.calls[0][0])
    expect(request.split('&_htmlToImage=')[0]).toBe(
      'https://example.test/a?' + query,
    )
    expect(request.replace(/&_htmlToImage=\d+/, '')).toBe(
      'https://example.test/a?' + query + suffix,
    )
    expect(request).toMatch(/&_htmlToImage=\d+/)
    expect(loader.responseURL(url, 'image')).toBe(
      'https://example.test/b?more=~&' + query + caller + suffix,
    )
  },
)
