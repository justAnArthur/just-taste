// The library: every published item, newest first, filtered from the URL.
import EmptyState from '@justanarthur/modo-ui/components/feedback/empty-state'
import { currentViewer } from './_actions/session.ts'
import { FilterBar } from './_ui/filters.tsx'
import { ItemGrid } from './_ui/grid.tsx'
import { parseFilters, type RawParams, search, toQuery } from '@/library'

export default async function Library({ searchParams }: { searchParams: Promise<RawParams> }) {
  const filters = parseFilters(await searchParams)
  const [user, service] = await Promise.all([currentViewer(), search()])
  const [page, facets] = await Promise.all([service.search(toQuery(filters, 'library'), user?.id ?? null), service.facets('library', user?.id ?? null)])
  return (
    <main className="flex flex-col gap-5 px-4 py-5 sm:px-6">
      <FilterBar base="/" filters={filters} facets={facets} />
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
