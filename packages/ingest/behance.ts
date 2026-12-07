// Behance projects: the og:image, and the owner from the author meta or the owner link.
import type { Resolver } from '@just-taste/core'
import { pageImage } from './generic.ts'

export const behance: Resolver = {
  name: 'behance',
  matches: url => /(^|\.)behance\.net$/.test(url.hostname) && url.pathname.startsWith('/gallery/'),
  resolve: url =>
    pageImage(url, {
      platform: 'behance',
      author: (meta, html) => meta.author ?? html.match(/href="https:\/\/www\.behance\.net\/([\w.-]+)"/)?.[1] ?? null,
      title: meta => meta['og:title']?.replace(/\s*(::|on) Behance$/, ''),
    }),
}
