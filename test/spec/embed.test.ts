import * as embeding from '../../src/embed-resources'

describe('embeding', () => {
  describe('parseURLs', () => {
    it('should parse urls', () => {
      expect(embeding.parseURLs('url("http://acme.com/file")')).toEqual([
        'http://acme.com/file',
      ])

      expect(embeding.parseURLs("url(foo.com), url('bar.org')")).toEqual([
        'foo.com',
        'bar.org',
      ])
    })

    it('should ignore data urls', () => {
      expect(
        embeding.parseURLs('url(foo.com), url(data:AAA), url("")'),
      ).toEqual(['foo.com'])
    })
  })

  describe('embed', () => {
    it('replaces only the outer CSS URL token when data contains the same URL', async () => {
      const inline = 'url("data:image/svg+xml,fill=\'url(image.png)\'")'
      const css = inline + ', url(image.png)'

      expect(embeding.parseURLs(css)).toEqual(['image.png'])
      const replaced = await embeding.embed(css, 'image.png', null, {}, () =>
        Promise.resolve('AAA'),
      )
      expect(replaced).toBe(inline + ', url(data:image/png;base64,AAA)')
    })

    it('should embed url', async () => {
      await embeding
        .embed(
          'url(http://acme.com/image.png), url(foo.com)',
          'http://acme.com/image.png',
          null,
          {},
          () => Promise.resolve('AAA'),
        )
        .then((result) => {
          expect(result).toEqual('url(data:image/png;base64,AAA), url(foo.com)')
        })
    })

    it('should resolve urls if base url given', async () => {
      await embeding
        .embed(
          'url(images/image.png)',
          'images/image.png',
          'http://acme.com/',
          {},
          (url) =>
            Promise.resolve(
              (
                {
                  'http://acme.com/images/image.png': 'AAA',
                } as any
              )[url],
            ),
        )
        .then((result) => {
          expect(result).toEqual('url(data:image/png;base64,AAA)')
        })
    })
  })
})
