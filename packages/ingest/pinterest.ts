// Pinterest pins (and pin.it short links): oEmbed for the author and the image, upgraded to the original; og:image as fallback.
import type { Resolver } from '@just-taste/core'
import { pageImage } from './generic.ts'
import { followRedirects, getBytes, getJson } from './http.ts'
import { imageCapture } from './image.ts'

interface OEmbed {
  title?: string
  author_name?: string
  author_url?: string
  thumbnail_url?: string
}

const isPinterest = (host: string) => /(^|\.)pinterest\.(com|[a-z]{2,3}(\.[a-z]{2})?)$/.test(host)
const PIN = /^\/pin\/([\w-]+)/

/** Larger renditions of a pinimg thumbnail, best first. */
export const renditions = (thumbnail: string) => ['originals', '736x'].map(size => thumbnail.replace(/\/\d+x(\d+)?\//, `/${size}/`))

export const pinterest: Resolver = {
  name: 'pinterest',
  matches: url => url.hostname === 'pin.it' || (isPinterest(url.hostname) && PIN.test(url.pathname)),
  async resolve(url) {
    let pin = url
    if (url.hostname === 'pin.it') {
      pin = await followRedirects(url, hop => isPinterest(hop.hostname) && PIN.test(hop.pathname))
      if (!PIN.test(pin.pathname)) throw new Error(`${url.href} does not lead to a pin`)
    }
    const id = pin.pathname.match(PIN)?.[1]
    const canonical = `https://www.pinterest.com/pin/${id}/`
    const embed = await getJson<OEmbed>(`https://www.pinterest.com/oembed.json?url=${encodeURIComponent(canonical)}`).catch((error: Error) => {
      console.warn(`no oEmbed for ${canonical}: ${error.message}`)
      return null
    })
    const author = embed?.author_url ? (new URL(embed.author_url).pathname.split('/').filter(Boolean)[0] ?? null) : null
    if (embed?.thumbnail_url) {
      for (const src of renditions(embed.thumbnail_url)) {
        const found = await getBytes(src).catch(() => null)
        if (found) return imageCapture(found.bytes, { sourceUrl: url.href, platform: 'pinterest', authorHandle: author, title: embed.title || `Pin ${id}` })
      }
    }
    return pageImage(new URL(canonical), { platform: 'pinterest', author: () => author, title: meta => meta['og:title'] }).then(captured => ({
      ...captured,
      sourceUrl: url.href,
    }))
  },
}
