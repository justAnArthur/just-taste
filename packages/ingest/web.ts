// Websites: a full browser capture (desktop, mobile, sections, scroll video, hints). The fallback for every other resolver.
import type { Resolver } from '@just-taste/core'
import { captureWeb } from './capture/index.ts'

export { assemble, captureWeb, capturer, type Capturer, RobotsDisallowed, type WebCapture } from './capture/index.ts'

export const web: Resolver = {
  name: 'web',
  matches: url => url.protocol === 'http:' || url.protocol === 'https:',
  resolve: url => captureWeb(url.href),
}
