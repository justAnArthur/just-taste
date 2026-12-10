// The domain types every package shares, as zod schemas: the tagger's output is parsed with them.
import { z } from 'zod'
import { KINDS, type Motion, MOTIONS, ORIGINS, PLATFORMS, SECTIONS, type Status, STATUSES, STYLES, VISIBILITIES } from './taxonomy.ts'

export const Tags = z.object({
  styles: z.array(z.enum(STYLES)).max(5).default([]),
  section: z.enum(SECTIONS).optional(),
  motion: z.array(z.enum(MOTIONS)).default([]),
  /** Dominant colours as #rrggbb, most used first. */
  palette: z
    .array(z.string().regex(/^#[0-9a-f]{6}$/i))
    .max(8)
    .default([]),
  fonts: z.array(z.string()).max(6).default([]),
  /** Framer, Webflow, Next.js… when the capture could tell. */
  framework: z.string().optional(),
  /** Free words the tagger adds for search: "bento", "serif headline", "noise texture". */
  keywords: z.array(z.string()).max(20).default([]),
})
export type Tags = z.infer<typeof Tags>

/** A webfont's build hash is not part of its name: "Waldenburg-75357948a2b6a39b", "__Inter_d65c78" and "__Inter_Fallback_d65c78" are Inter and Waldenburg. */
export const fontName = (font: string) =>
  font
    .replace(/^__/, '')
    .replace(/[-_][0-9a-f]{6,}$/i, '')
    .replace(/_Fallback$/i, '')
    .replace(/_/g, ' ')
    .trim()

const unique = <T>(values: T[]) => [...new Set(values)]

const squash = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/**
 * A site's name, not its page title: of "Home \\ Anthropic", "Homepage - Monument" or "Descript: AI Video & Audio
 * Editor", the part that names the site's domain. A title with no such part is kept as it is.
 */
export function brandName(title: string, url: string | null | undefined): string {
  if (!url) return title.trim()
  let host: string
  try {
    host = new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return title.trim()
  }
  // The domain without its ending, whole and label by label: "wood-base.nl" is woodbase, "baton.kurnaz.dev" baton.
  const labels = host.split('.').slice(0, -1)
  const names = [labels.join(''), ...labels].map(squash).filter(Boolean)
  const label = names[0] ?? squash(host)
  const parts = title
    .split(/\s+[|\\·–—-]\s+|:\s+/)
    .map(part => part.trim())
    .filter(Boolean)
  if (parts.length < 2) return title.trim()
  const named = parts.find(part => names.includes(squash(part))) ?? parts.find(part => label.length >= 3 && squash(part).includes(label))
  return named ?? title.trim()
}

/** Tags without repeats (models sometimes list a style three times) and fonts by their real names. */
export const tidyTags = (tags: Tags): Tags => ({
  ...tags,
  styles: unique(tags.styles ?? []),
  motion: unique(tags.motion ?? []),
  palette: unique(tags.palette ?? []),
  fonts: unique((tags.fonts ?? []).map(fontName).filter(Boolean)),
  keywords: unique(tags.keywords ?? []),
})

/** An item: one reference in the library, or in someone's saves. */
export const Item = z.object({
  id: z.string(),
  kind: z.enum(KINDS),
  origin: z.enum(ORIGINS),
  /** Null for the public library; the saver's user id for a private save. */
  ownerId: z.string().nullable(),
  visibility: z.enum(VISIBILITIES),
  status: z.enum(STATUSES),
  sourceUrl: z.string().nullable(),
  platform: z.enum(PLATFORMS),
  authorHandle: z.string().nullable(),
  title: z.string(),
  description: z.string().nullable(),
  tags: Tags,
  /** A section's or an interaction's site. */
  parentId: z.string().nullable(),
  score: z.number().nullable(),
  imageUrl: z.string().nullable(),
  /** The phone layout of a site (390px wide), when the capture took one. */
  mobileImageUrl: z.string().nullable(),
  videoUrl: z.string().nullable(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  createdAt: z.date(),
})
export type Item = z.infer<typeof Item>

/** What a capture or a resolver hands on: the media and what it learned about the source. */
export interface Captured {
  sourceUrl: string | null
  platform: (typeof PLATFORMS)[number]
  authorHandle: string | null
  title: string
  /** The main image (a full-page screenshot, a post's media, the upload), already normalised to WebP. */
  image: { bytes: Uint8Array; width: number; height: number; contentType: string }
  /** A page capture's phone layout, normalised like `image`. */
  mobile?: Captured['image']
  video?: { bytes: Uint8Array; contentType: string }
  /** Sections cut from a page capture, each with its own image. */
  sections?: { section: (typeof SECTIONS)[number]; title: string; image: Captured['image'] }[]
  /** What the DOM said: fonts, colours, framework. */
  hints?: Partial<Pick<Tags, 'fonts' | 'palette' | 'framework'>>
  phash: string
}

/** The judge's verdict on one capture. */
export const Verdict = z.object({
  score: z.number().min(0).max(10),
  reasons: z.string(),
})
export type Verdict = z.infer<typeof Verdict>

/** A search: words, a look (an item to find more like), filters. */
export const SearchQuery = z.object({
  text: z.string().optional(),
  likeItemId: z.string().optional(),
  kind: z.enum(KINDS).optional(),
  /** Several kinds at once, e.g. the library's default view: sites and images, without the sections cut from them. */
  kinds: z.array(z.enum(KINDS)).optional(),
  styles: z.array(z.enum(STYLES)).optional(),
  section: z.enum(SECTIONS).optional(),
  platform: z.enum(PLATFORMS).optional(),
  /** `library` (public, published), `mine` (the viewer's saves), or both. */
  scope: z.enum(['library', 'mine', 'all']).default('library'),
  limit: z.number().int().min(1).max(60).default(24),
  cursor: z.string().optional(),
})
export type SearchQuery = z.input<typeof SearchQuery>

/**
 * How long the web app may serve a cached library page. Media an item stops using must outlive it, or cached pages
 * point at deleted files.
 */
export const LIBRARY_CACHE_SECONDS = 600

/** Motion a still picture can't show, so a scroll video is worth its storage. Not "scroll" or "hover": nearly every site has them. */
export const MOVING_MOTIONS: readonly Motion[] = ['parallax', 'canvas', 'marquee', 'cursor', 'video']

/** Only a published item whose motion is the point keeps a scroll video. */
export const keepsVideo = (item: { status: Status; tags: Pick<Tags, 'motion'> }) =>
  item.status === 'published' && (item.tags.motion ?? []).some(motion => MOVING_MOTIONS.includes(motion))
