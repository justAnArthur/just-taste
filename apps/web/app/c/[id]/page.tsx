// One collection: its items as a grid; its owner can rename or delete it.
import Button from '@justanarthur/modo-ui/components/actions/button'
import EmptyState from '@justanarthur/modo-ui/components/feedback/empty-state'
import { db } from '@just-taste/db'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getCollection, itemsOf } from '@/collections'
import { deleteCollectionAction } from '../../_actions/collections.ts'
import { currentViewer } from '../../_actions/session.ts'
import { ItemCard, Masonry } from '../../_ui/item-card.tsx'
import { NameForm } from '../../collections/name-form.tsx'

type Props = { params: Promise<{ id: string }> }

export const metadata: Metadata = { title: 'Collection' }

export default async function CollectionPage({ params }: Props) {
  const { id } = await params
  const user = await currentViewer()
  const database = await db()
  const collection = await getCollection(database, id, user?.id ?? null)
  if (!collection) notFound()
  const items = await itemsOf(database, id, user?.id ?? null)
  const mine = collection.ownerId === user?.id
  return (
    <main className="flex flex-col gap-6 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-title weight-semibold">{collection.name}</h1>
          <p className="text-caption text-muted-foreground">
            {items.length} item{items.length === 1 ? '' : 's'}
          </p>
        </div>
        {mine && (
          <div className="flex items-start gap-2">
            <NameForm id={collection.id} name={collection.name} label="Collection name" submit="Rename" />
            <form action={deleteCollectionAction}>
              <input type="hidden" name="id" value={collection.id} />
              <Button type="submit" variant="destructive" size="compact">
                Delete
              </Button>
            </form>
          </div>
        )}
      </div>
      {items.length ? (
        <Masonry>
          {items.map(item => (
            <ItemCard key={item.id} item={item} />
          ))}
        </Masonry>
      ) : (
        <EmptyState className="py-16" title="Nothing here yet" description="Add items from their page with “Add to collection”." />
      )}
    </main>
  )
}
