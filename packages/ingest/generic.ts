// Any other URL: an image served directly is that image; anything else is a page, captured in a browser.
import type { Captured, Platform, Resolver } from '@just-taste/core'
import { captureWeb } from './capture/index.ts'
import { finalUrl, get, getBytes, getText, ogImage, readMeta } from './http.ts'
import { imageCapture } from './image.ts'

const isHttp = (url: URL) => url.protocol === 'http:' || url.protocol === 'https:'

export const generic: Resolver = {
  name: 'generic',
  matches: isHttp,
  async resolve(url) {
    const response = await get(url)
    const type = response.headers.get('content-type') ?? ''
    if (type.startsWith('image/')) {
      const bytes = new Uint8Array(await response.arrayBuffer())
      const name = decodeURIComponent(new URL(finalUrl(response)).pathname.split('/').pop() ?? '') || url.hostname
      return imageCapture(bytes, { sourceUrl: url.href, platform: 'other', authorHandle: null, title: name })
    }
    await response.body?.cancel()
    return captureWeb(url.href)
  },
}

interface PageImageOptions {
  platform: Platform
  author: (meta: Record<string, string>, html: string) => string | null
  title: (meta: Record<string, string>) => string | undefined
  /** Turns the og:image into its largest rendition. */
  full?: (src: string) => string
}

/** A post on a platform: its og:image and author; when the page won't say (or answers bots with a wall), a capture of it. */
export async function pageImage(url: URL, options: PageImageOptions): Promise<Captured> {
  let author: string | null = null
  try {
    const { text, url: landed } = await getText(url)
    const meta = readMeta(text)
    author = options.author(meta, text)
    const src = ogImage(meta, landed)
    if (src) {
      const { bytes } = await getBytes(options.full ? options.full(src) : src)
      return imageCapture(bytes, { sourceUrl: url.href, platform: options.platform, authorHandle: author, title: options.title(meta) ?? url.hostname })
    }
  } catch (error) {
    console.warn(`no og:image for ${url.href} (${(error as Error).message}); capturing the page`)
  }
  return { ...(await captureWeb(url.href)), platform: options.platform, authorHandle: author }
}
