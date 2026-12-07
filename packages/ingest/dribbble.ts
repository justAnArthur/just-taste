// Dribbble shots: the og:image at full size, and the designer from the title ("Shot by Name on Dribbble").
import type { Resolver } from '@just-taste/core'
import { pageImage } from './generic.ts'

const byline = (title = '') => title.match(/^(.*?) by (.+?)(?: for .+?)? on Dribbble$/)

export const dribbble: Resolver = {
  name: 'dribbble',
  matches: url => /(^|\.)dribbble\.com$/.test(url.hostname) && url.pathname.startsWith('/shots/'),
  resolve: url =>
    pageImage(url, {
      platform: 'dribbble',
      author: meta => byline(meta['og:title'] ?? meta.title)?.[2] ?? null,
      title: meta => byline(meta['og:title'] ?? meta.title)?.[1] ?? meta['og:title'],
      // The og:image is a resized rendition; without `resize` the CDN serves the original.
      full: src => {
        const full = new URL(src)
        full.search = ''
        return full.href
      },
    }),
}
