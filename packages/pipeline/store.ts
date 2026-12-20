// Writing a capture as items: the media to the store, then the item and its sections in one transaction.
import {
  type Captured,
  type Item,
  keepsVideo,
  LIBRARY_CACHE_SECONDS,
  type MediaStore,
  type Origin,
  type Section,
  type Status,
  type Tags,
  tidyTags,
  type Visibility,
} from '@just-taste/core'
import { type Db, itemColumns, schema, toItem } from '@just-taste/db'
import { readFile } from 'node:fs/promises'
import { crop, dhash, rejectSection } from '@just-taste/ingest'
import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import { embedLook, embedText, lookInWords } from './ai.ts'
import { localMediaRoot, mediaPath } from './media.ts'

export interface Tagged {
  title: string
  description: string
  tags: Tags
}

export interface Placement {
  origin: Origin
  ownerId: string | null
  visibility: Visibility
  status: Status
  score?: number | null
  judgeReasons?: string | null
  note?: string | null
}

/** The embedding steps, swappable in tests. */
export interface Embedding {
  look(image: Captured['image'], words: string): Promise<number[]>
  text(text: string): Promise<number[]>
}
export const modelEmbedding: Embedding = { look: embedLook, text: embedText }

const extension = (contentType: string) => contentType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'bin'

/** A capture's media into the store under `prefix`, and the vectors of it and its sections. */
async function storeCapture(media: MediaStore, captured: Captured, tagged: Tagged, prefix: string, access: 'public' | 'private', embedding: Embedding) {
  const words = lookInWords(tagged)

  const imageUrl = await media.put(`${prefix}/image.${extension(captured.image.contentType)}`, captured.image.bytes, captured.image.contentType, access)
  const mobileImageUrl = captured.mobile
    ? await media.put(`${prefix}/mobile.${extension(captured.mobile.contentType)}`, captured.mobile.bytes, captured.mobile.contentType, access)
    : null
  const videoUrl = captured.video ? await media.put(`${prefix}/scroll.webm`, captured.video.bytes, captured.video.contentType, access) : null
  const [embeddingImage, embeddingText] = await Promise.all([embedding.look(captured.image, words), embedding.text(words)])

  const sections: { id: string; section: Section; title: string; tags: Tags; image: Captured['image']; imageUrl: string; embeddingImage: number[] }[] = []
  for (const [i, section] of (captured.sections ?? []).entries()) {
    const sectionTags: Tags = { ...tagged.tags, section: section.section }
    const sectionWords = `${words}\nSection: ${section.section}, ${section.title}`
    sections.push({
      id: crypto.randomUUID(),
      section: section.section,
      title: `${tagged.title} — ${section.title}`,
      tags: sectionTags,
      image: section.image,
      imageUrl: await media.put(
        `${prefix}/${i}-${section.section}.${extension(section.image.contentType)}`,
        section.image.bytes,
        section.image.contentType,
        access,
      ),
      embeddingImage: await embedding.look(section.image, sectionWords),
    })
  }
  return { imageUrl, mobileImageUrl, videoUrl, embeddingImage, embeddingText, sections }
}

/** Stores a tagged capture: the main item (a site, or an image) and one item per section, each with media and vectors. */
export async function persist(db: Db, media: MediaStore, captured: Captured, tagged: Tagged, placement: Placement, embedding = modelEmbedding): Promise<Item> {
  const id = crypto.randomUUID()
  const access = placement.visibility === 'public' ? 'public' : 'private'
  const prefix = placement.ownerId ? `saves/${placement.ownerId}/${id}` : `library/${id}`
  // A scroll video is stored only where motion is the point (keepsVideo); a still page needs none.
  const kept = keepsVideo({ status: placement.status, tags: tagged.tags }) ? captured : { ...captured, video: undefined }
  const { imageUrl, mobileImageUrl, videoUrl, embeddingImage, embeddingText, sections } = await storeCapture(media, kept, tagged, prefix, access, embedding)

  const kind = captured.platform === 'web' ? 'site' : 'image'
  const publishedAt = placement.status === 'published' ? new Date() : null
  const common = {
    origin: placement.origin,
    ownerId: placement.ownerId,
    visibility: placement.visibility,
    status: placement.status,
    sourceUrl: captured.sourceUrl,
    platform: captured.platform,
    authorHandle: captured.authorHandle,
    score: placement.score ?? null,
    judgeReasons: placement.judgeReasons ?? null,
    publishedAt,
  }
  const row = await db.transaction(async tx => {
    const [site] = await tx
      .insert(schema.item)
      .values({
        ...common,
        id,
        kind,
        title: tagged.title,
        description: tagged.description,
        note: placement.note ?? null,
        tags: tagged.tags,
        phash: captured.phash,
        imageUrl,
        mobileImageUrl,
        videoUrl,
        width: captured.image.width,
        height: captured.image.height,
        embeddingImage,
        embeddingText,
      })
      .returning(itemColumns)
    if (sections.length)
      await tx.insert(schema.item).values(
        sections.map(section => ({
          ...common,
          id: section.id,
          kind: 'section' as const,
          parentId: id,
          title: section.title,
          description: null,
          tags: section.tags,
          imageUrl: section.imageUrl,
          width: section.image.width,
          height: section.image.height,
          embeddingImage: section.embeddingImage,
          embeddingText,
        })),
      )
    return site!
  })
  return toItem(row)
}

/** A rejected capture is remembered (so it isn't captured again) but keeps no media and no vectors. */
export async function persistRejected(db: Db, captured: Captured, placement: Placement): Promise<Item> {
  const [row] = await db
    .insert(schema.item)
    .values({
      kind: captured.platform === 'web' ? 'site' : 'image',
      origin: placement.origin,
      ownerId: placement.ownerId,
      visibility: placement.visibility,
      status: 'rejected',
      sourceUrl: captured.sourceUrl,
      platform: captured.platform,
      authorHandle: captured.authorHandle,
      title: captured.title,
      score: placement.score ?? null,
      judgeReasons: placement.judgeReasons ?? null,
      phash: captured.phash,
      width: captured.image.width,
      height: captured.image.height,
    })
    .returning(itemColumns)
  return toItem(row!)
}

/** The curator's sites (published or waiting for review), oldest first, to capture again under the current rules. */
export async function sitesToRecapture(db: Db, { withoutVideo = false } = {}): Promise<{ id: string; url: string; video: boolean }[]> {
  const { item } = schema
  const rows = await db
    .select({ id: item.id, url: item.sourceUrl, status: item.status, tags: item.tags })
    .from(item)
    .where(
      and(eq(item.kind, 'site'), eq(item.origin, 'agent'), inArray(item.status, ['published', 'review']), withoutVideo ? isNull(item.videoUrl) : undefined),
    )
    .orderBy(asc(item.createdAt))
  // `withoutVideo`: the sites that should have a scroll video (keepsVideo) and have none, such as ones approved later.
  return rows.filter(row => !withoutVideo || keepsVideo(row)).flatMap(row => (row.url ? [{ id: row.id, url: row.url, video: keepsVideo(row) }] : []))
}

/**
 * Puts a new capture in place of a site's pictures and sections. The site keeps its id, status, score, words and tags,
 * and so its likes and collections; a section kind it had before keeps its id, and with it its own. Returns the old
 * media's URLs, which cached library pages still show for a while: delete them with `retireMedia`, not at once.
 */
export async function recaptureSite(db: Db, media: MediaStore, siteId: string, captured: Captured, embedding = modelEmbedding): Promise<string[]> {
  const { item } = schema
  const [site] = await db
    .select({ ...itemColumns, judgeReasons: item.judgeReasons, publishedAt: item.publishedAt })
    .from(item)
    .where(eq(item.id, siteId))
  if (!site) throw new Error(`no site ${siteId}`)
  // A site that should keep a scroll video and didn't get one (recording failed) keeps its old capture whole.
  const wantVideo = keepsVideo(site)
  if (wantVideo && !captured.video) throw new Error(`${site.sourceUrl}: the new capture has no scroll video; kept the old capture`)
  const old = await db
    .select({ id: item.id, tags: item.tags, imageUrl: item.imageUrl })
    .from(item)
    .where(eq(item.parentId, siteId))
    .orderBy(asc(item.createdAt))

  const hints = captured.hints ?? {}
  const tags = tidyTags({
    ...site.tags,
    palette: hints.palette?.length ? hints.palette : site.tags.palette,
    fonts: hints.fonts?.length ? hints.fonts : site.tags.fonts,
    framework: hints.framework ?? site.tags.framework,
  })
  // A fresh prefix: the old files stay served until the rows point at the new ones.
  const prefix = `library/${siteId}/${Date.now().toString(36)}`
  const access = site.visibility === 'public' ? 'public' : 'private'
  const stored = await storeCapture(
    media,
    wantVideo ? captured : { ...captured, video: undefined },
    { title: site.title, description: site.description ?? '', tags },
    prefix,
    access,
    embedding,
  )

  // A new section takes the id of an old one of the same kind, once.
  const unmatched = [...old]
  const sections = stored.sections.map(section => {
    const match = unmatched.findIndex(previous => previous.tags.section === section.section)
    return match < 0 ? section : { ...section, id: unmatched.splice(match, 1)[0]!.id }
  })

  const common = {
    origin: site.origin,
    ownerId: site.ownerId,
    visibility: site.visibility,
    status: site.status,
    sourceUrl: site.sourceUrl,
    platform: site.platform,
    authorHandle: site.authorHandle,
    score: site.score,
    judgeReasons: site.judgeReasons,
    publishedAt: site.publishedAt,
  }
  await db.transaction(async tx => {
    await tx
      .update(item)
      .set({
        tags,
        phash: captured.phash,
        imageUrl: stored.imageUrl,
        mobileImageUrl: stored.mobileImageUrl,
        videoUrl: stored.videoUrl,
        width: captured.image.width,
        height: captured.image.height,
        embeddingImage: stored.embeddingImage,
        embeddingText: stored.embeddingText,
      })
      .where(eq(item.id, siteId))
    if (unmatched.length)
      await tx.delete(item).where(
        inArray(
          item.id,
          unmatched.map(section => section.id),
        ),
      )
    for (const section of sections) {
      const values = {
        title: section.title,
        tags: section.tags,
        imageUrl: section.imageUrl,
        width: section.image.width,
        height: section.image.height,
        embeddingImage: section.embeddingImage,
        embeddingText: stored.embeddingText,
      }
      await tx
        .insert(item)
        .values({ ...common, ...values, id: section.id, kind: 'section', parentId: siteId, description: null })
        .onConflictDoUpdate({ target: item.id, set: values })
    }
  })
  return [site.imageUrl, site.mobileImageUrl, site.videoUrl, ...old.map(section => section.imageUrl)].filter((url): url is string => !!url)
}

/**
 * Deletes media no row uses any more once cached library pages can no longer show it (the web app's cache window and a
 * minute). `drain` waits for the rest and deletes it, so a run ends with nothing left over.
 */
export function retireMedia(media: MediaStore, afterMs = (LIBRARY_CACHE_SECONDS + 60) * 1000) {
  const waiting: { urls: string[]; at: number }[] = []
  const sweep = async (now = Date.now()) => {
    while (waiting.length && now - waiting[0]!.at >= afterMs) await media.remove(waiting.shift()!.urls)
  }
  return {
    async retire(urls: string[]) {
      if (urls.length) waiting.push({ urls, at: Date.now() })
      await sweep()
    },
    async drain() {
      const last = waiting.at(-1)
      if (last) await new Promise(resolve => setTimeout(resolve, Math.max(0, last.at + afterMs - Date.now())))
      await sweep(Infinity)
    },
  }
}

/** Reads stored media back: a local `/media/<key>` file, or any https URL (Blob). */
export async function readMedia(url: string, root = localMediaRoot()): Promise<Uint8Array> {
  if (url.startsWith('/media/')) {
    const path = mediaPath(root, url.slice('/media/'.length))
    if (!path) throw new Error(`bad media path: ${url}`)
    return new Uint8Array(await readFile(path))
  }
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

/**
 * Removes stored sections that new captures would no longer keep (thin strips, blanks, near copies of their site's first
 * screen or of an earlier section), so the library catches up with the capture rules.
 */
export async function pruneSections(db: Db, read: (url: string) => Promise<Uint8Array> = readMedia) {
  const removed: { id: string; title: string; reason: string }[] = []
  const sites = await db.select(itemColumns).from(schema.item).where(eq(schema.item.kind, 'site'))
  for (const site of sites) {
    const sections = await db
      .select(itemColumns)
      .from(schema.item)
      .where(eq(schema.item.parentId, site.id))
      .orderBy(asc(schema.item.createdAt), asc(schema.item.title))
    if (!sections.length || !site.imageUrl) continue
    const width = site.width ?? 1440
    // Older captures are 1440 px wide, newer ones 2880 (2x): the first screen is 900 CSS pixels tall either way.
    const firstScreen = await crop(await read(site.imageUrl), { x: 0, y: 0, width, height: (900 * width) / 1440 })
    const seen = [await dhash(firstScreen.bytes)]
    for (const section of sections) {
      if (!section.imageUrl || !section.width || !section.height) continue
      const bytes = await read(section.imageUrl)
      const verdict = await rejectSection({ bytes, width: section.width, height: section.height, contentType: 'image/webp' }, seen)
      if ('hash' in verdict) {
        seen.push(verdict.hash)
        continue
      }
      await db.delete(schema.item).where(eq(schema.item.id, section.id))
      removed.push({ id: section.id, title: `${site.title} · ${section.title}`, reason: verdict.reason })
    }
  }
  return removed
}
