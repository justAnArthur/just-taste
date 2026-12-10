// /library: every published item, newest first, filtered from the URL.
import type { Metadata } from 'next'
import EmptyState from '@justanarthur/modo-ui/components/feedback/empty-state'
import { FilterBar } from '../_ui/filters.tsx'
import { ApproximateNote } from '../_ui/approximate.tsx'
import { ItemGrid } from '../_ui/grid.tsx'
import { libraryFacets, libraryPage, parseFilters, type RawParams, toQuery } from '@/library'

export const metadata: Metadata = { title: 'Library' }

export default async function Library({ searchParams }: { searchParams: Promise<RawParams> }) {
  const filters = parseFilters(await searchParams)
  const query = toQuery(filters, 'library')
  const [page, facets] = await Promise.all([libraryPage(query), libraryFacets(query)])
  return (
    <main className="flex flex-col gap-5 px-4 py-5 sm:px-6">
      <FilterBar base="/library" filters={filters} facets={facets} />
      {page.approximate && filters.q && page.items.length > 0 && <ApproximateNote words={filters.q} />}
      {page.items.length ? (
        // The key resets the loaded pages whenever the filters change.
        <ItemGrid key={JSON.stringify(filters)} first={page.items} nextCursor={page.nextCursor} filters={filters} scope="library" />
      ) : (
        <EmptyState
          className="py-24"
          title={filters.q || filters.kind || filters.styles.length || filters.section ? 'Nothing matches' : 'The library is empty'}
          description={filters.q ? `No items for “${filters.q}” with these filters.` : 'The curator hasn’t published anything here yet.'}
        />
      )}
    </main>
  )
}
