// X (Twitter) posts: the public syndication endpoint (the one embeds use) for media, text and author; then og:image; then a capture.
import type { Captured, Resolver } from '@just-taste/core'
import { pageImage } from './generic.ts'
import { getBytes, getJson } from './http.ts'
import { imageCapture, normalise } from './image.ts'

const STATUS = /^\/([^/]+)\/status(?:es)?\/(\d+)/

interface Syndicated {
  __typename?: string
  text?: string
  user?: { screen_name?: string }
  photos?: { url: string }[]
  mediaDetails?: { media_url_https?: string }[]
}

/** The token the syndication endpoint expects, derived from the id the way its embed script does. */
export const syndicationToken = (id: string) => ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '')

/** pbs.twimg.com serves its largest rendition with `name=large`. */
const large = (src: string) => {
  const url = new URL(src)
  if (url.hostname === 'pbs.twimg.com' && !url.search) url.searchParams.set('name', 'large')
  return url.href
}

const titleOf = (text: string | undefined, handle: string) =>
  text
    ?.replace(/https:\/\/t\.co\/\w+/g, '')
    .split('\n')
    .map(line => line.trim())
    .find(Boolean)
    ?.slice(0, 120) ?? `Post by @${handle}`

export const x: Resolver = {
  name: 'x',
  matches: url => /^(www\.|mobile\.)?(x|twitter)\.com$/.test(url.hostname) && STATUS.test(url.pathname),
  async resolve(url) {
    const [, pathHandle, id] = url.pathname.match(STATUS) as RegExpMatchArray as [string, string, string]
    let handle = pathHandle
    try {
      const post = await getJson<Syndicated>(`https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${syndicationToken(id)}`)
      if (post.__typename === 'Tweet') {
        handle = post.user?.screen_name ?? handle
        const media = [...new Set([...(post.photos ?? []).map(photo => photo.url), ...(post.mediaDetails ?? []).flatMap(m => m.media_url_https ?? [])])]
        if (media.length) {
          const source = { sourceUrl: url.href, platform: 'x' as const, authorHandle: handle, title: titleOf(post.text, handle) }
          const [first, ...rest] = await Promise.all(media.slice(0, 4).map(src => getBytes(large(src))))
          const captured: Captured = await imageCapture(first!.bytes, source)
          // A post with several images: the rest ride along as gallery sections of the first.
          captured.sections = await Promise.all(
            rest.map(async ({ bytes }, i) => ({ section: 'gallery' as const, title: `Image ${i + 2}`, image: await normalise(bytes) })),
          )
          return captured
        }
      }
    } catch (error) {
      console.warn(`syndication failed for ${url.href}: ${(error as Error).message}`)
    }
    return pageImage(url, { platform: 'x', author: () => handle, title: meta => meta['og:title'] ?? `Post by @${handle}` })
  },
}
