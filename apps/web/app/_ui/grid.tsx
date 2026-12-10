'use client'
// A grid's first page comes from the server; the next ones load through a server action as the end comes into view.
// Cards go into the shortest column and stay there, so loading more never moves what is already on screen
// (CSS columns re-balance every card on each append).
import Button from '@justanarthur/modo-ui/components/actions/button'
import type { Item } from '@just-taste/core'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from 'react'
import type { Filters } from '@/library'
import { morePage } from '../_actions/library.ts'
import { ItemCard } from './item-card.tsx'
import { ratioOf } from './media.tsx'

interface GridProps {
  first: Item[]
  nextCursor: string | null
  filters: Filters
  scope: 'library' | 'mine'
}

/** Columns by width, as the old CSS columns had them: 2, then 3 from 640px, 4 from 1024px, 5 from 1536px. */
const BREAKPOINTS = [
  [1536, 5],
  [1024, 4],
  [640, 3],
] as const
const columnsNow = () => BREAKPOINTS.find(([width]) => matchMedia(`(min-width: ${width}px)`).matches)?.[1] ?? 2
const onResize = (change: () => void) => {
  addEventListener('resize', change)
  return () => removeEventListener('resize', change)
}

/** Each card into the column that is shortest so far, by the cards' heights relative to their width. */
function intoColumns(items: Item[], count: number): Item[][] {
  const columns = Array.from({ length: count }, () => ({ height: 0, items: [] as Item[] }))
  for (const item of items) {
    const shortest = columns.reduce((low, column) => (column.height < low.height ? column : low))
    shortest.items.push(item)
    shortest.height += ratioOf(item)
  }
  return columns.map(column => column.items)
}

export function ItemGrid({ first, nextCursor, filters, scope }: GridProps) {
  const [more, setMore] = useState<Item[]>([])
  const [cursor, setCursor] = useState(nextCursor)
  const [failed, setFailed] = useState(false)
  const [pending, start] = useTransition()
  const count = useSyncExternalStore(onResize, columnsNow, () => 4)
  const end = useRef<HTMLDivElement>(null)

  const items = useMemo(() => [...first, ...more], [first, more])
  const columns = useMemo(() => intoColumns(items, count), [items, count])

  const load = () =>
    start(async () => {
      if (!cursor) return
      try {
        const page = await morePage(filters, scope, cursor)
        setMore(previous => [...previous, ...page.items])
        setCursor(page.nextCursor)
        setFailed(false)
      } catch (error) {
        console.error(error)
        setFailed(true)
      }
    })

  // The next page starts loading well before the end is on screen; a failure waits for the button.
  useEffect(() => {
    const target = end.current
    if (!target || !cursor || pending || failed) return
    const observer = new IntersectionObserver(entries => entries.some(entry => entry.isIntersecting) && load(), { rootMargin: '1200px 0px' })
    observer.observe(target)
    return () => observer.disconnect()
  })

  return (
    <>
      <div className="flex items-start gap-3">
        {columns.map((column, index) => (
          <div key={index} className="flex min-w-0 flex-1 flex-col">
            {column.map(item => (
              <ItemCard key={item.id} item={item} eager={items.indexOf(item) < 8} />
            ))}
          </div>
        ))}
      </div>
      {cursor && (
        <div ref={end} className="flex flex-col items-center gap-2 py-8">
          {failed ? (
            <>
              <p className="text-caption text-destructive">Couldn’t load more.</p>
              <Button variant="secondary" loading={pending} onClick={load}>
                Try again
              </Button>
            </>
          ) : (
            <p role="status" className="text-caption text-muted-foreground">
              {pending ? 'Loading more…' : ' '}
            </p>
          )}
        </div>
      )}
    </>
  )
}
