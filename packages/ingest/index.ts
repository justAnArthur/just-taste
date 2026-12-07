// Ingest: a URL (first matching resolver wins) or an upload → a capture.
import type { Ingest, Resolver } from '@just-taste/core'
import { behance } from './behance.ts'
import { dribbble } from './dribbble.ts'
import { generic } from './generic.ts'
import { isPublicUrl } from './http.ts'
import { imageCapture } from './image.ts'
import { pinterest } from './pinterest.ts'
import { x } from './x.ts'

export { assemble, captureWeb, capturer, type Capturer, RobotsDisallowed, type WebCapture, web } from './web.ts'
export { isAllowed, rulesFor, runnerScript } from './capture/index.ts'
export { mayCapture } from './capture/robots.ts'
export { dhash, forModel, hamming, type Image, imageCapture, normalise, palette } from './image.ts'
export { decodeEntities, followRedirects, getText, isPublicUrl, readMeta, USER_AGENT } from './http.ts'

/** Most specific first: the generic resolver takes anything. */
export const resolvers: Resolver[] = [x, pinterest, dribbble, behance, generic]

export const resolverFor = (url: URL): Resolver | undefined => resolvers.find(resolver => resolver.matches(url))

export const ingest: Ingest = {
  async fromUrl(input) {
    const url = new URL(input.trim())
    if (!isPublicUrl(url)) throw new Error(`can't ingest ${url.protocol}//${url.hostname}`)
    const resolver = resolverFor(url)
    if (!resolver) throw new Error(`no resolver for ${url.href}`)
    return resolver.resolve(url)
  },
  fromUpload: (bytes, filename) => fromUpload(bytes, filename),
}

export function fromUpload(bytes: Uint8Array, filename: string) {
  const title =
    filename
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim() || 'Upload'
  return imageCapture(bytes, { sourceUrl: null, platform: 'upload', authorHandle: null, title })
}
