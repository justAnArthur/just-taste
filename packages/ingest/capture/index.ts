// A web capture: robots.txt first, then a browser (local Chrome, or a Vercel Sandbox on Vercel), then the images.
import { type Captured, env, fontName, SECTIONS, type Section } from '@just-taste/core'
import { assertPublicHost, USER_AGENT } from '../http.ts'
import { crop, dhash, distinctColours, hamming, isBlank, normalise, palette, widthOf } from '../image.ts'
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

export const MAX_PAGE_HEIGHT = 8_000

// A browser user agent that still names us, so pages render as for people while site owners can see who came.
const BROWSER_AGENT = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 ${USER_AGENT}`

export function capturer(): Capturer {
  const e = env()
  return (e.CAPTURER ?? (e.VERCEL_ENV ? 'sandbox' : 'local')) === 'sandbox' ? sandboxCapturer : localCapturer
}

export class RobotsDisallowed extends Error {}
/** The site showed a bot check or block page instead of itself: a failed capture worth retrying, not a verdict on its design. */
export class CaptureBlocked extends Error {}

const BOT_CHECK = /^(just a moment|attention required|access denied|checking your browser|verifying you are human|security check|ddos-guard)\b/i
export const isBotCheck = (title: string) => BOT_CHECK.test(title.trim())

/** The site is not a page to judge: it sends visitors to a sign-in page. Not retried, unlike a bot check. */
export class NotAPage extends Error {}

const SIGN_IN_PATH = /\/(log-?in|sign-?in|sign-?up|auth|sso)(\/|$)/i
const SIGN_IN_TITLE = /^(log ?in|sign ?in|sign ?up|create an account)\b/i
/** A homepage that redirected to, or is, a sign-in page ("Sign in or create an account | Claude.ai"). */
export const isSignInWall = (requested: string, landed: string, title: string) =>
  SIGN_IN_TITLE.test(title.trim()) || (SIGN_IN_PATH.test(new URL(landed || requested).pathname) && !SIGN_IN_PATH.test(new URL(requested).pathname))

export async function captureWeb(url: string, { video = true, using = capturer() }: { video?: boolean; using?: Capturer } = {}): Promise<Captured> {
  const target = new URL(url)
  await assertPublicHost(target)
  if (!(await mayCapture(target))) throw new RobotsDisallowed(`robots.txt disallows ${url}`)
  const raw = await using.capture(target.href, { userAgent: BROWSER_AGENT, maxHeight: MAX_PAGE_HEIGHT, video })
  if (isBotCheck(raw.title)) throw new CaptureBlocked(`${url} showed a bot check ("${raw.title}")`)
  if (isSignInWall(target.href, raw.url, raw.title)) throw new NotAPage(`${url} is a sign-in page ("${raw.title}")`)
  return assemble(url, raw)
}

const isSection = (value: string): value is Section => (SECTIONS as readonly string[]).includes(value)

/** A section must read as a card on its own: no thinner than 4:1 (a nav bar is a strip that tiles zoom into a blur). */
export const MIN_SECTION_RATIO = 0.25
/** Sections within this many dHash bits of the page's first screen, or of a kept section, show nothing new. */
export const DUPLICATE_BITS = 10

/** Why a cut section isn't worth keeping, or null to keep it. */
export async function rejectSection(cut: Captured['image'], seen: string[]): Promise<{ reason: string } | { hash: string }> {
  if (cut.height / cut.width < MIN_SECTION_RATIO) return { reason: 'a thin strip' }
  if (await isBlank(cut.bytes)) return { reason: 'blank' }
  const hash = await dhash(cut.bytes)
  if (seen.some(other => hamming(hash, other) <= DUPLICATE_BITS)) return { reason: 'a duplicate of the page or another section' }
  return { hash }
}

/** Turns what the browser saw into a capture: normalised images, section cuts, hints. */
export async function assemble(sourceUrl: string, raw: RawCapture): Promise<Captured> {
  const desktop = new Uint8Array(Buffer.from(raw.desktop, 'base64'))
  const [image, phash, pixels, mobile] = await Promise.all([normalise(desktop), dhash(desktop), palette(desktop), normalise(Buffer.from(raw.mobile, 'base64'))])
  // Section rects are in CSS pixels; the screenshot has `scale` image pixels to each (2 on a 2x capture).
  const scale = (await widthOf(desktop)) / 1440
  const scaled = (rect: { x: number; y: number; width: number; height: number }) => ({
    x: rect.x * scale,
    y: rect.y * scale,
    width: rect.width * scale,
    height: rect.height * scale,
  })
  // The site's own card shows its first screen, so a hero that looks the same adds nothing.
  const firstScreen = await crop(desktop, scaled({ x: 0, y: 0, width: 1440, height: 900 }))
  const seen = [await dhash(firstScreen.bytes)]
  const sections: NonNullable<Captured['sections']> = []
  for (const rect of raw.sections) {
    if (!isSection(rect.section) || rect.y * scale >= image.height - 40) continue
    try {
      const cut = await crop(desktop, scaled(rect))
      const verdict = await rejectSection(cut, seen)
      if ('reason' in verdict) continue
      seen.push(verdict.hash)
      sections.push({ section: rect.section, title: rect.title, image: cut })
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
    hints: { fonts: [...new Set(raw.fonts.map(fontName).filter(Boolean))].slice(0, 6), palette: colours, framework: raw.framework },
    phash,
  }
}
