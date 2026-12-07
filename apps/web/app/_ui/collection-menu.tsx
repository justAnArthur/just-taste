'use client'
// Add to collection: the viewer's collections as checkboxes, and a field to start a new one with this item in it.
import Button from '@justanarthur/modo-ui/components/actions/button'
import Popover from '@justanarthur/modo-ui/components/overlays/popover'
import { useIcon } from '@justanarthur/modo-ui/lib/icon-context'
import { useActionState, useState, useTransition } from 'react'
import { createCollectionAction, setInCollection } from '../_actions/collections.ts'

interface CollectionMenuProps {
  itemId: string
  collections: { id: string; name: string }[]
  holding: string[]
}

export function CollectionMenu({ itemId, collections, holding }: CollectionMenuProps) {
  const [inside, setInside] = useState(() => new Set(holding))
  const [, start] = useTransition()
  const [created, create, creating] = useActionState(createCollectionAction, {})
  const Folder = useIcon('folder')
  // A collection made here holds the item from the start.
  const [seen, setSeen] = useState(created)
  if (seen !== created) {
    setSeen(created)
    if (created.id) setInside(previous => new Set(previous).add(created.id!))
  }

  const toggle = (id: string, on: boolean) =>
    start(async () => {
      setInside(previous => {
        const next = new Set(previous)
        if (on) next.add(id)
        else next.delete(id)
        return next
      })
      await setInCollection(id, itemId, on)
    })

  return (
    <Popover>
      <Popover.Trigger render={<Button variant="outline" size="compact" leadingIcon={Folder} />}>
        {inside.size ? `In ${inside.size} collection${inside.size === 1 ? '' : 's'}` : 'Add to collection'}
      </Popover.Trigger>
      <Popover.Content side="bottom" align="start" className="w-64 p-2">
        <div className="flex flex-col gap-1">
          {collections.map(collection => (
            <label key={collection.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-body hover:bg-muted">
              <input type="checkbox" checked={inside.has(collection.id)} onChange={event => toggle(collection.id, event.target.checked)} />
              <span className="truncate">{collection.name}</span>
            </label>
          ))}
          <form key={seen.id} action={create} className="mt-1 flex gap-1 border-t border-border pt-2">
            <input type="hidden" name="itemId" value={itemId} />
            <input
              name="name"
              required
              placeholder="New collection"
              aria-label="New collection name"
              className="h-7 min-w-0 flex-1 rounded bg-muted px-2 text-caption outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            />
            <Button type="submit" size="compact" loading={creating}>
              Add
            </Button>
          </form>
          {created.error && <p className="px-2 text-caption text-destructive">{created.error}</p>}
        </div>
      </Popover.Content>
    </Popover>
  )
}
