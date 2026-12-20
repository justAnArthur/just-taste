// The public library is the same for every visitor, so its pages and filter counts come from Next's data cache rather
// than the database on every request (crawlers load it many times a minute). Approving an item clears it at once;
// what the curator publishes shows within the revalidate window.
import { type Item, LIBRARY_CACHE_SECONDS, type SearchQuery } from '@just-taste/core'
import { unstable_cache } from 'next/cache'
import { search } from './search.ts'

export const LIBRARY_TAG = 'library'
const options = { tags: [LIBRARY_TAG], revalidate: LIBRARY_CACHE_SECONDS }

// The cache stores JSON, so dates come back as strings.
const revive = (item: Item): Item => ({ ...item, createdAt: new Date(item.createdAt) })

const cachedPage = unstable_cache(async (query: SearchQuery) => (await search()).search({ ...query, scope: 'library' }, null), ['library-page'], options)

export async function libraryPage(query: SearchQuery) {
  const page = await cachedPage(query)
  return { ...page, items: page.items.map(revive) }
}

const cachedFacets = unstable_cache(async (query: SearchQuery) => (await search()).facets({ ...query, scope: 'library' }, null), ['library-facets'], options)

/** Counts depend only on the filters, not the words or the page, so those stay out of the cache key. */
export const libraryFacets = ({ text: _text, cursor: _cursor, ...filters }: SearchQuery) => cachedFacets(filters)
