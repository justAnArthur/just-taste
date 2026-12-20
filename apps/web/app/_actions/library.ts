'use server'
import type { Item } from '@just-taste/core'
import { type Filters, libraryPage, parseFilters, search, toQuery } from '@/library'
import { currentViewer } from './session.ts'

/** The next page of a grid, for its "Load more". */
export async function morePage(sent: Filters, scope: 'library' | 'mine', cursor: string): Promise<{ items: Item[]; nextCursor: string | null }> {
  // The client sends these: held to the same rules as the URL's.
  const filters = parseFilters({ q: sent.q, kind: sent.kind, style: sent.styles, section: sent.section })
  if (scope === 'library') return libraryPage({ ...toQuery(filters, scope), cursor })
  const user = await currentViewer()
  if (!user) return { items: [], nextCursor: null }
  return (await search()).search({ ...toQuery(filters, scope), cursor }, user?.id ?? null)
}
