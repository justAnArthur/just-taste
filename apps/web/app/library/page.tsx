// /library: every published item, newest first, filtered from the URL.
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import EmptyState from '@justanarthur/modo-ui/components/feedback/empty-state'
import { FilterBar } from '../_ui/filters.tsx'
import { ApproximateNote } from '../_ui/approximate.tsx'
import { ItemGrid } from '../_ui/grid.tsx'
import { env } from '@just-taste/core'
import { hrefFor, isCanonical, libraryFacets, libraryPage, libraryScores, parseFilters, type RawParams, toQuery } from '@/library'

export const metadata: Metadata = { title: 'Library' }

export default async function Library({ searchParams }: { searchParams: Promise<RawParams> }) {
  const params = await searchParams
  const filters = parseFilters(params)
  // Any other spelling of the same filters goes to the one URL, so crawlers' made-up combinations can't each cost a query.
  if (!isCanonical(params, filters)) redirect(hrefFor('/library', filters))
  const query = toQuery(filters, 'library')
  const [page, facets, scores] = await Promise.all([libraryPage(query), libraryFacets(query), libraryScores()])
  return (
    <main className="flex flex-col gap-10 px-[var(--jt-margin)] pt-10 lg:pt-14">
      <div className="flex flex-col gap-4">
        <h1 className="jt-heading">The library</h1>
        {scores.length > 0 && (
          <p className="jt-text text-muted-foreground">
            <strong className="weight-semibold text-foreground">{scores.length.toLocaleString('en')} sites</strong>, with their sections and interactions, each
            scored {env().JUDGE_PUBLISH_AT} or more out of 10 by the Judge. Newest first.
          </p>
        )}
      </div>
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
