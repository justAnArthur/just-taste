'use client'
// A grid's first page comes from the server; "Load more" asks for the next ones through a server action.
import Button from '@justanarthur/modo-ui/components/actions/button'
import type { Item } from '@just-taste/core'
import { useState, useTransition } from 'react'
import type { Filters } from '@/library'
import { morePage } from '../_actions/library.ts'
import { ItemCard, Masonry } from './item-card.tsx'

interface GridProps {
  first: Item[]
  nextCursor: string | null
  filters: Filters
  scope: 'library' | 'mine'
}

export function ItemGrid({ first, nextCursor, filters, scope }: GridProps) {
  const [more, setMore] = useState<Item[]>([])
  const [cursor, setCursor] = useState(nextCursor)
  const [failed, setFailed] = useState(false)
  const [pending, start] = useTransition()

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

  return (
    <>
      <Masonry>
        {[...first, ...more].map((item, index) => (
          <ItemCard key={item.id} item={item} eager={index < 8} />
        ))}
      </Masonry>
      {cursor && (
        <div className="flex flex-col items-center gap-2 py-8">
          <Button variant="secondary" loading={pending} onClick={load}>
            Load more
          </Button>
          {failed && <p className="text-caption text-destructive">Couldn’t load more. Try again.</p>}
        </div>
      )}
    </>
  )
}
