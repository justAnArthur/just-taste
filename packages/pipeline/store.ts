// Writing a capture as items: the media to the store, then the item and its sections in one transaction.
import type { Captured, Item, MediaStore, Origin, Status, Tags, Visibility } from '@just-taste/core'
import { type Db, schema, toItem } from '@just-taste/db'
import { embedLook, embedText, lookInWords } from './ai.ts'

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
      .returning()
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
    .returning()
  return toItem(row!)
}
