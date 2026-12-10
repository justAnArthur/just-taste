// Websites: a full browser capture (desktop, mobile, sections, scroll video, hints). The fallback for every other resolver.
import type { Resolver } from '@just-taste/core'
import { captureWeb } from './capture/index.ts'

export { assemble, CaptureBlocked, captureWeb, capturer, type Capturer, isBotCheck, isSignInWall, NotAPage, RobotsDisallowed } from './capture/index.ts'

export const web: Resolver = {
  name: 'web',
  matches: url => url.protocol === 'http:' || url.protocol === 'https:',
  resolve: url => captureWeb(url.href),
}
