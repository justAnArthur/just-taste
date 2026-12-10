// Search over items: words (vector when an embedder is given, else text match), a look (vector), and filters.
import { type Item, SearchQuery, type SearchService, type Tags } from '@just-taste/core'
import { and, eq, getTableColumns, inArray, isNotNull, or, type SQL, sql } from 'drizzle-orm'
import type { Db } from './client.ts'
import { item } from './schema/index.ts'

/** Turns words into a vector in the image space, so text can find a look. Optional: without it, words match text. */
export type EmbedText = (text: string) => Promise<number[]>

const { embeddingImage: _image, embeddingText: _text, ...listed } = getTableColumns(item)
/** Every item column but the two embeddings (about 20 KB a row as text), which only the database's own ranking needs. */
export const itemColumns = listed

type Row = Omit<typeof item.$inferSelect, 'embeddingImage' | 'embeddingText'>

export function toItem(row: Row): Item {
  return {
    id: row.id,
    kind: row.kind,
    origin: row.origin,
    ownerId: row.ownerId,
    visibility: row.visibility,
    status: row.status,
    sourceUrl: row.sourceUrl,
    platform: row.platform,
    authorHandle: row.authorHandle,
    title: row.title,
    description: row.description,
    tags: row.tags,
    parentId: row.parentId,
    score: row.score,
    imageUrl: row.imageUrl,
    mobileImageUrl: row.mobileImageUrl,
    videoUrl: row.videoUrl,
    width: row.width,
    height: row.height,
    createdAt: row.createdAt,
  }
}

/** Who may see what: published public items, and the viewer's own saves. */
export function visibleTo(scope: SearchQuery['scope'], viewerId: string | null): SQL | undefined {
  const library = and(eq(item.status, 'published'), eq(item.visibility, 'public'))
  const mine = viewerId ? eq(item.ownerId, viewerId) : sql`false`
  if (scope === 'mine') return mine
  if (scope === 'all') return or(library, mine)
  return library
}

const vectorLiteral = (vector: number[]) => JSON.stringify(vector)

export function createSearch(db: Db, embedText?: EmbedText): SearchService {
  return {
    async search(input, viewerId) {
      const query = SearchQuery.parse(input)
      const filters: (SQL | undefined)[] = [visibleTo(query.scope, viewerId)]
      if (query.kind) filters.push(eq(item.kind, query.kind))
      if (query.kinds?.length) filters.push(inArray(item.kind, query.kinds))
      if (query.platform) filters.push(eq(item.platform, query.platform))
      if (query.section) filters.push(sql`${item.tags}->>'section' = ${query.section}`)
      if (query.styles?.length) filters.push(sql`jsonb_exists_any(${item.tags}->'styles', ${`{${query.styles.join(',')}}`}::text[])`)

      let order: SQL = sql`${item.createdAt} desc, ${item.id} desc`
      const offset = query.cursor ? Math.max(0, Number.parseInt(query.cursor, 10) || 0) : 0

      if (query.likeItemId) {
        // Only a look the viewer may see: someone else's save must not steer the order (that would describe it).
        const [like] = await db
          .select({ embedding: item.embeddingImage })
          .from(item)
          .where(and(eq(item.id, query.likeItemId), visibleTo('all', viewerId)))
        // Nothing looks like an item we have no look for.
        if (!like?.embedding) return { items: [], nextCursor: null }
        filters.push(isNotNull(item.embeddingImage), sql`${item.id} <> ${query.likeItemId}`)
        order = sql`${item.embeddingImage} <=> ${vectorLiteral(like.embedding)}::vector`
      } else if (query.text) {
        // A gateway hiccup degrades words to a text match rather than failing the search.
        const vector = embedText ? await embedText(query.text).catch(() => null) : null
        if (vector) {
          filters.push(isNotNull(item.embeddingImage))
          // Words against both the look and the description; the closer of the two wins.
          order = sql`least(${item.embeddingImage} <=> ${vectorLiteral(vector)}::vector, coalesce(${item.embeddingText} <=> ${vectorLiteral(vector)}::vector, 2))`
        } else {
          const like = `%${query.text.replace(/[%_\\]/g, match => `\\${match}`)}%`
          filters.push(sql`(${item.title} ilike ${like} or ${item.description} ilike ${like} or ${item.tags}::text ilike ${like})`)
        }
      }

      const rows = await db
        .select(itemColumns)
        .from(item)
        .where(and(...filters))
        .orderBy(order)
        .limit(query.limit + 1)
        .offset(offset)
      const page = rows.slice(0, query.limit)
      return { items: page.map(toItem), nextCursor: rows.length > query.limit ? String(offset + query.limit) : null }
    },

    async similar(itemId, viewerId, limit = 12) {
      const page = await this.search({ likeItemId: itemId, scope: 'all', limit }, viewerId)
      return page.items
    },

    async get(itemId, viewerId) {
      const [row] = await db
        .select(itemColumns)
        .from(item)
        .where(and(eq(item.id, itemId), visibleTo('all', viewerId)))
      return row ? toItem(row) : null
    },

    async sectionsOf(siteId, viewerId) {
      const rows = await db
        .select(itemColumns)
        .from(item)
        .where(and(eq(item.parentId, siteId), visibleTo('all', viewerId)))
        .orderBy(item.createdAt)
      return rows.map(toItem)
    },

    async facets(scope, viewerId) {
      const rows = await db
        .select({ tags: item.tags })
        .from(item)
        .where(visibleTo(scope ?? 'library', viewerId))
      const styles: Record<string, number> = {}
      const sections: Record<string, number> = {}
      for (const { tags } of rows as { tags: Tags }[]) {
        for (const style of tags.styles ?? []) styles[style] = (styles[style] ?? 0) + 1
        if (tags.section) sections[tags.section] = (sections[tags.section] ?? 0) + 1
      }
      return { styles, sections }
    },
  }
}
