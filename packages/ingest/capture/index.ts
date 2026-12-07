// A web capture: robots.txt first, then a browser (local Chrome, or a Vercel Sandbox on Vercel), then the images.
import { type Captured, env, SECTIONS, type Section } from '@just-taste/core'
import { isPublicUrl, USER_AGENT } from '../http.ts'
import { crop, dhash, distinctColours, type Image, normalise, palette } from '../image.ts'
import { localCapturer } from './local.ts'
import type { PageOptions, RawCapture } from './page.ts'
import { mayCapture } from './robots.ts'
import { sandboxCapturer } from './sandbox.ts'

export { isAllowed, mayCapture, rulesFor } from './robots.ts'
export { runnerScript } from './sandbox.ts'
export type { RawCapture, SectionRect } from './page.ts'

export interface Capturer {
  capture(url: string, options: PageOptions): Promise<RawCapture>
}

/** A page capture also keeps the mobile screenshot (Captured has no slot for it yet). */
export interface WebCapture extends Captured {
  mobile?: Image
}

export const MAX_PAGE_HEIGHT = 8_000

// A browser user agent that still names us, so pages render as for people while site owners can see who came.
const BROWSER_AGENT = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 ${USER_AGENT}`

export function capturer(): Capturer {
  const e = env()
  return (e.CAPTURER ?? (e.VERCEL_ENV ? 'sandbox' : 'local')) === 'sandbox' ? sandboxCapturer : localCapturer
}

export class RobotsDisallowed extends Error {}

export async function captureWeb(url: string, { video = true, using = capturer() }: { video?: boolean; using?: Capturer } = {}): Promise<WebCapture> {
  const target = new URL(url)
  if (!isPublicUrl(target)) throw new Error(`refusing to capture ${target.origin}`)
  if (!(await mayCapture(target))) throw new RobotsDisallowed(`robots.txt disallows ${url}`)
  const raw = await using.capture(target.href, { userAgent: BROWSER_AGENT, maxHeight: MAX_PAGE_HEIGHT, video })
  return assemble(url, raw)
}

const isSection = (value: string): value is Section => (SECTIONS as readonly string[]).includes(value)

/** Turns what the browser saw into a capture: normalised images, section cuts, hints. */
export async function assemble(sourceUrl: string, raw: RawCapture): Promise<WebCapture> {
  const desktop = new Uint8Array(Buffer.from(raw.desktop, 'base64'))
  const [image, phash, pixels, mobile] = await Promise.all([normalise(desktop), dhash(desktop), palette(desktop), normalise(Buffer.from(raw.mobile, 'base64'))])
  const sections: NonNullable<Captured['sections']> = []
  for (const rect of raw.sections) {
    if (!isSection(rect.section) || rect.y >= image.height - 40) continue
    try {
      sections.push({ section: rect.section, title: rect.title, image: await crop(desktop, rect) })
    } catch (error) {
      console.warn(`skipped the ${rect.section} of ${sourceUrl}: ${(error as Error).message}`)
    }
  }
  const colours = distinctColours([...raw.colors.slice(0, 4), ...pixels]).slice(0, 8)
  return {
    sourceUrl,
    platform: 'web',
    authorHandle: null,
    title: raw.title.trim() || new URL(raw.url || sourceUrl).hostname,
    image,
    mobile,
    video: raw.video ? { bytes: new Uint8Array(Buffer.from(raw.video, 'base64')), contentType: 'video/webm' } : undefined,
    sections,
    hints: { fonts: raw.fonts.slice(0, 6), palette: colours, framework: raw.framework },
    phash,
  }
}
