// Writing a capture as items: the media to the store, then the item and its sections in one transaction.
import type { Captured, Item, MediaStore, Origin, Status, Tags, Visibility } from '@just-taste/core'
import { type Db, itemColumns, schema, toItem } from '@just-taste/db'
import { readFile } from 'node:fs/promises'
import { crop, dhash, rejectSection } from '@just-taste/ingest'
import { and, asc, eq, inArray, or } from 'drizzle-orm'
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

/** Stores a tagged capture: the main item (a site, or an image) and one item per section, each with media and vectors. */
export async function persist(db: Db, media: MediaStore, captured: Captured, tagged: Tagged, placement: Placement, embedding = modelEmbedding): Promise<Item> {
  const id = crypto.randomUUID()
  const access = placement.visibility === 'public' ? 'public' : 'private'
  const prefix = placement.ownerId ? `saves/${placement.ownerId}/${id}` : `library/${id}`
  const words = lookInWords(tagged)

  const imageUrl = await media.put(`${prefix}/image.${extension(captured.image.contentType)}`, captured.image.bytes, captured.image.contentType, access)
  const mobileImageUrl = captured.mobile
    ? await media.put(`${prefix}/mobile.${extension(captured.mobile.contentType)}`, captured.mobile.bytes, captured.mobile.contentType, access)
    : null
  const videoUrl = captured.video ? await media.put(`${prefix}/scroll.webm`, captured.video.bytes, captured.video.contentType, access) : null
  const [embeddingImage, embeddingText] = await Promise.all([embedding.look(captured.image, words), embedding.text(words)])

  const sections: { id: string; title: string; tags: Tags; image: Captured['image']; imageUrl: string; embeddingImage: number[] }[] = []
  for (const [i, section] of (captured.sections ?? []).entries()) {
    const sectionTags: Tags = { ...tagged.tags, section: section.section }
    const sectionWords = `${words}\nSection: ${section.section}, ${section.title}`
    sections.push({
      id: crypto.randomUUID(),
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

/**
 * Sends the curator's sites (published or waiting for review) back through the curator, so they are captured again
 * under the current capture rules: their items and sections go, their media is deleted, their candidates are pending.
 */
export async function requeueSites(db: Db, media: MediaStore): Promise<string[]> {
  const { item, candidate } = schema
  const sites = await db
    .select({ id: item.id, sourceUrl: item.sourceUrl })
    .from(item)
    .where(and(eq(item.kind, 'site'), eq(item.origin, 'agent'), inArray(item.status, ['published', 'review'])))
  if (!sites.length) return []
  const ids = sites.map(site => site.id)
  const stored = await db
    .select({ imageUrl: item.imageUrl, mobileImageUrl: item.mobileImageUrl, videoUrl: item.videoUrl })
    .from(item)
    .where(or(inArray(item.id, ids), inArray(item.parentId, ids)))
  await db.transaction(async tx => {
    await tx.update(candidate).set({ status: 'pending', attempts: 0, itemId: null, error: null }).where(inArray(candidate.itemId, ids))
    // Sections go with their site (on delete cascade).
    await tx.delete(item).where(inArray(item.id, ids))
  })
  await media.remove(stored.flatMap(row => [row.imageUrl, row.mobileImageUrl, row.videoUrl]).filter((url): url is string => !!url))
  return sites.map(site => site.sourceUrl ?? site.id)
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
