// Your saves: paste a link or drop an image, then find it again with the same filters as the library.
import EmptyState from '@justanarthur/modo-ui/components/feedback/empty-state'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { parseFilters, type RawParams, search, toQuery } from '@/library'
import { currentViewer } from '../_actions/session.ts'
import { FilterBar } from '../_ui/filters.tsx'
import { ApproximateNote } from '../_ui/approximate.tsx'
import { ItemGrid } from '../_ui/grid.tsx'
import { SaveForm } from './save-form.tsx'

export const metadata: Metadata = { title: 'My saves' }

export default async function Saves({ searchParams }: { searchParams: Promise<RawParams> }) {
  const user = await currentViewer()
  if (!user) redirect('/sign-in?next=/saves')
  const filters = parseFilters(await searchParams)
  const service = await search()
  const query = toQuery(filters, 'mine')
  const [page, facets] = await Promise.all([service.search(query, user.id), service.facets(query, user.id)])
  return (
    <main className="flex flex-col gap-8 px-[var(--jt-margin)] pt-10 lg:pt-14">
      <div className="flex flex-col gap-1">
        <h1 className="jt-title">My saves</h1>
        <p className="jt-label max-w-[62ch] text-muted-foreground">
          Private to you. Paste a link from anywhere (a site, X, Pinterest, Dribbble) or drop an image.
        </p>
      </div>
      <SaveForm />
      <FilterBar base="/saves" filters={filters} facets={facets} withImages />
      {page.approximate && filters.q && page.items.length > 0 && <ApproximateNote words={filters.q} />}
      {page.items.length ? (
        <ItemGrid key={JSON.stringify(filters)} first={page.items} nextCursor={page.nextCursor} filters={filters} scope="mine" />
      ) : (
        <EmptyState className="py-16" title="No saves yet" description="What you save shows up here, tagged and searchable." />
      )}
    </main>
  )
}
