// What the landing page shows of the library besides its newest page: every published site's score, and one site with
// its sections. Cached like the library itself (same tag and window), so the front door costs no query per visit.
import type { Item } from '@just-taste/core'
import { db, schema, visibleTo } from '@just-taste/db'
import { and, count, eq, isNotNull, isNull } from 'drizzle-orm'
import { unstable_cache } from 'next/cache'
import { LIBRARY_TAG, libraryPage } from './cached.ts'
import { toQuery } from './params.ts'
import { search } from './search.ts'

const options = { tags: [LIBRARY_TAG], revalidate: 600 }
const revive = (item: Item): Item => ({ ...item, createdAt: new Date(item.createdAt) })

/** The Judge's score of every published site, lowest first. */
export const libraryScores = unstable_cache(
  async (): Promise<number[]> => {
    const database = await db()
    const rows = await database
      .select({ score: schema.item.score })
      .from(schema.item)
      .where(and(visibleTo('library', null), eq(schema.item.kind, 'site'), isNotNull(schema.item.score)))
    return rows.flatMap(row => (row.score === null ? [] : [row.score])).sort((a, b) => a - b)
  },
  ['library-scores'],
  options,
)

/** How many sites the Curator captured and the Judge decided on, by verdict. Rejected captures are kept (without
 *  media) so they aren't captured twice, which is what makes this count possible. */
export const judgedCounts = unstable_cache(
  async (): Promise<Record<'published' | 'review' | 'rejected', number>> => {
    const database = await db()
    const rows = await database
      .select({ status: schema.item.status, n: count() })
      .from(schema.item)
      .where(and(eq(schema.item.origin, 'agent'), eq(schema.item.kind, 'site'), isNull(schema.item.ownerId)))
      .groupBy(schema.item.status)
    const of = (status: string) => rows.find(row => row.status === status)?.n ?? 0
    return { published: of('published'), review: of('review'), rejected: of('rejected') }
  },
  ['library-judged-counts'],
  options,
)

/** The newest site cut into at least `min` sections, with them in page order. */
const cachedCut = unstable_cache(
  async (min: number): Promise<{ site: Item; sections: Item[] } | null> => {
    const service = await search()
    const { items } = await libraryPage(toQuery({ kind: 'site', styles: [] }, 'library'))
    for (const site of items) {
      const sections = (await service.sectionsOf(site.id, null)).filter(section => section.imageUrl)
      if (sections.length >= min) return { site, sections }
    }
    return null
  },
  ['library-cut-site'],
  options,
)

export async function cutSite(min = 3) {
  const cut = await cachedCut(min)
  return cut && { site: revive(cut.site), sections: cut.sections.map(revive) }
}
