// How items look to an agent: a compact line for lists, the full record for one, and the picture itself.
import type { Item } from '@just-taste/core'

/** Model APIs refuse bigger images; send the link instead. */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

/** Media paths like `/media/…` are served by this app; make them absolute. */
export const absolute = (url: string | null, origin: string): string | null => (url ? new URL(url, origin).toString() : null)

export function tagSummary(item: Item): string {
  const { styles, section, motion, keywords } = item.tags
  return [styles.join(', '), section, motion.filter(m => m !== 'none').join(', '), keywords.slice(0, 5).join(', ')].filter(Boolean).join(' · ')
}

export function compact(item: Item, origin: string) {
  return {
    id: item.id,
    title: item.title,
    kind: item.kind,
    tags: tagSummary(item),
    source: item.sourceUrl ?? item.platform,
    image: absolute(item.imageUrl, origin),
    mine: item.ownerId !== null,
  }
}

export function full(item: Item, sections: Item[], origin: string) {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    kind: item.kind,
    platform: item.platform,
    source: item.sourceUrl,
    author: item.authorHandle,
    mine: item.ownerId !== null,
    visibility: item.visibility,
    status: item.status,
    score: item.score,
    styles: item.tags.styles,
    section: item.tags.section ?? null,
    motion: item.tags.motion,
    palette: item.tags.palette,
    fonts: item.tags.fonts,
    framework: item.tags.framework ?? null,
    keywords: item.tags.keywords,
    parentId: item.parentId,
    image: absolute(item.imageUrl, origin),
    mobileImage: absolute(item.mobileImageUrl, origin),
    video: absolute(item.videoUrl, origin),
    size: item.width && item.height ? { width: item.width, height: item.height } : null,
    sections: sections.map(section => ({ id: section.id, title: section.title, section: section.tags.section ?? null })),
    createdAt: item.createdAt.toISOString(),
  }
}

export type ImageResult = { ok: true; data: string; mimeType: string } | { ok: false; reason: string }

/** Fetches an image for the model, as base64. */
export async function fetchImage(url: string, fetcher: typeof fetch = fetch): Promise<ImageResult> {
  const response = await fetcher(url)
  if (!response.ok) return { ok: false, reason: `the image answered ${response.status}` }
  const mimeType = response.headers.get('content-type')?.split(';')[0]?.trim() || 'image/png'
  if (!mimeType.startsWith('image/')) return { ok: false, reason: `the link served ${mimeType}, not an image` }
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.byteLength > MAX_IMAGE_BYTES)
    return { ok: false, reason: `the image is ${(bytes.byteLength / 1048576).toFixed(1)} MB, over the 5 MB a model accepts` }
  return { ok: true, data: Buffer.from(bytes).toString('base64'), mimeType }
}
