// Search over items: words (vector when an embedder is given, else text match), a look (vector), and filters.
import { type Item, SearchQuery, type SearchService, tidyTags } from '@just-taste/core'
import { and, count, countDistinct, eq, getTableColumns, inArray, isNotNull, isNull, notInArray, or, type SQL, sql } from 'drizzle-orm'
import type { Db } from './client.ts'
import { item } from './schema/index.ts'

/** Turns words into a vector in the image space, so text can find a look. Optional: without it, words match text. */
export type EmbedText = (text: string) => Promise<number[]>

const columns = getTableColumns(item)
/**
 * The columns an `Item` is made of. Not the embeddings (about 20 KB a row as text, which only the database's own
 * ranking needs), nor the judge's reasons, note and hash, which no list shows.
 */
export const itemColumns = {
  id: columns.id,
  kind: columns.kind,
  origin: columns.origin,
  ownerId: columns.ownerId,
  visibility: columns.visibility,
  status: columns.status,
  sourceUrl: columns.sourceUrl,
  platform: columns.platform,
  authorHandle: columns.authorHandle,
  title: columns.title,
  description: columns.description,
  tags: columns.tags,
  parentId: columns.parentId,
  score: columns.score,
  imageUrl: columns.imageUrl,
  mobileImageUrl: columns.mobileImageUrl,
  videoUrl: columns.videoUrl,
  width: columns.width,
  height: columns.height,
  createdAt: columns.createdAt,
}

type Row = Pick<typeof item.$inferSelect, keyof typeof itemColumns>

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
    tags: tidyTags(row.tags),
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

const STOPWORDS = new Set(['a', 'an', 'and', 'the', 'with', 'of', 'for', 'in', 'on', 'or', 'to', 'by', 'site', 'sites', 'website', 'page'])

/** The words of a query worth matching: lower case, letters and digits, no stopwords. */
export const searchWords = (text: string) => [...new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u))].filter(word => word.length > 1 && !STOPWORDS.has(word))

/** What words are matched against: the title, the description and the tags (styles, keywords, fonts, motion, section). */
const searchable = sql`concat_ws(' ', ${item.title}, ${item.description}, ${item.tags}->>'section', ${item.tags}->'styles', ${item.tags}->'keywords', ${item.tags}->'fonts', ${item.tags}->'motion')`

/** A word's stem for matching at a word start: "headlines" and "heroes" become "headline" and "hero", which find both. */
const stem = (word: string) => (word.length > 3 ? word.replace(/e?s$/, '') : word)

/** How many of the words an item's text holds, each at the start of a word, plural or not. */
const matchedWords = (words: string[]) =>
  sql.join(
    words.map(word => sql`(case when ${searchable} ~* ${`\\m${stem(word)}`} then 1 else 0 end)`),
    sql` + `,
  )

/** What a query narrows the items to (who may see them, kind, platform, section, styles), without words or a look. */
function narrowing(query: SearchQuery, viewerId: string | null): (SQL | undefined)[] {
  const filters: (SQL | undefined)[] = [visibleTo(query.scope, viewerId)]
  if (query.kind) filters.push(eq(item.kind, query.kind))
  if (query.kinds?.length) filters.push(inArray(item.kind, query.kinds))
  if (query.platform) filters.push(eq(item.platform, query.platform))
  if (query.section) filters.push(sql`${item.tags}->>'section' = ${query.section}`)
  if (query.styles?.length) filters.push(sql`jsonb_exists_any(${item.tags}->'styles', ${`{${query.styles.join(',')}}`}::text[])`)
  return filters
}

export function createSearch(db: Db, embedText?: EmbedText): SearchService {
  return {
    async search(input, viewerId) {
      const query = SearchQuery.parse(input)
      const filters = narrowing(query, viewerId)

      // Asked for several styles, the items holding more of them come first ("editorial, light": light editorial
      // sites before dark ones that are only editorial).
      const styles = query.styles ?? []
      const styled =
        styles.length > 1
          ? sql`(select count(*) from jsonb_array_elements_text(${item.tags}->'styles') as s(style) where s.style = any(${`{${styles.join(',')}}`}::text[])) desc, `
          : sql``
      let order: SQL = sql`${styled}${item.createdAt} desc, ${item.id} desc`
      const offset = query.cursor ? Math.max(0, Number.parseInt(query.cursor, 10) || 0) : 0

      if (query.likeItemId) {
        // Only a look the viewer may see: someone else's save must not steer the order (that would describe it).
        const [like] = await db
          .select({ hasLook: isNotNull(item.embeddingImage), parentId: item.parentId })
          .from(item)
          .where(and(eq(item.id, query.likeItemId), visibleTo('all', viewerId)))
        // Nothing looks like an item we have no look for.
        if (!like?.hasLook) return { items: [], nextCursor: null }
        filters.push(isNotNull(item.embeddingImage), sql`${item.id} <> ${query.likeItemId}`)
        // Not its own family: a site's sections, a section's site and its sibling sections all look alike by nature.
        const family = [query.likeItemId, ...(like.parentId ? [like.parentId] : [])]
        filters.push(notInArray(item.id, family), or(isNull(item.parentId), notInArray(item.parentId, family)))
        // The look stays in the database: ranked against it there instead of carried out and sent back (about 25 KB).
        // The inner `item` shadows the outer one, so the subquery reads only the look's own row.
        const look = db.select({ embedding: item.embeddingImage }).from(item).where(eq(item.id, query.likeItemId))
        order = sql`${item.embeddingImage} <=> (${look})`
      } else if (query.text) {
        // Words narrow, looks order: items holding the most of the query's words, closest look first among them.
        // When no item holds any word, the closest looks stand in, as one page marked approximate.
        // A gateway hiccup leaves the words alone to match, newest first.
        const words = searchWords(query.text)
        const vector = embedText ? await embedText(query.text).catch(() => null) : null
        const distance = vector
          ? sql`least(${item.embeddingImage} <=> ${vectorLiteral(vector)}::vector, coalesce(${item.embeddingText} <=> ${vectorLiteral(vector)}::vector, 2))`
          : null
        const matched = words.length ? matchedWords(words) : sql`0`
        const [best] = await db
          .select({ n: sql<number>`coalesce(max(${matched}), 0)::int` })
          .from(item)
          .where(and(...filters))
        if (best && best.n > 0) {
          filters.push(sql`${matched} >= ${best.n}`)
          if (distance) order = sql`${styled}${distance}, ${item.id}`
        } else if (distance) {
          if (offset > 0) return { items: [], nextCursor: null, approximate: true }
          const rows = await db
            .select(itemColumns)
            .from(item)
            .where(and(...filters, isNotNull(item.embeddingImage)))
            .orderBy(distance)
            .limit(query.limit)
          return { items: rows.map(toItem), nextCursor: null, approximate: true }
        } else return { items: [], nextCursor: null }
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
      // Like for like: sections next to sections, everything else next to sites, interactions and images.
      const [self] = await db.select({ kind: item.kind }).from(item).where(eq(item.id, itemId))
      const kinds = self?.kind === 'section' ? (['section'] as const) : (['site', 'interaction', 'image'] as const)
      const page = await this.search({ likeItemId: itemId, scope: 'all', kinds: [...kinds], limit }, viewerId)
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

    async facets(input, viewerId) {
      const query = SearchQuery.parse(input)
      // Counted in the database, which sends back a row per style or section instead of every matching item's tags.
      // Styles are counted without the chosen styles (choosing one more widens the grid); sections among all sections.
      const styled = db
        .select({ id: item.id, style: sql<string>`jsonb_array_elements_text(${item.tags}->'styles')`.as('style') })
        .from(item)
        .where(and(...narrowing({ ...query, styles: undefined }, viewerId)))
        .as('styled')
      const section = sql<string>`nullif(${item.tags}->>'section', '')`
      const [styles, sections, kinds] = await Promise.all([
        // Distinct items: a model sometimes lists a style twice, which must not count twice.
        db
          .select({ key: styled.style, n: countDistinct(styled.id) })
          .from(styled)
          .groupBy(styled.style),
        db
          .select({ key: section, n: count() })
          .from(item)
          .where(and(...narrowing({ ...query, kind: 'section', kinds: undefined, section: undefined }, viewerId), isNotNull(section)))
          .groupBy(section),
        db
          .select({ key: item.kind, n: count() })
          .from(item)
          .where(and(...narrowing({ ...query, kind: undefined, kinds: undefined, section: undefined }, viewerId)))
          .groupBy(item.kind),
      ])
      const counted = (rows: { key: string; n: number }[]) => Object.fromEntries(rows.map(row => [row.key, row.n]))
      return { styles: counted(styles), sections: counted(sections), kinds: counted(kinds) }
    },
  }
}
