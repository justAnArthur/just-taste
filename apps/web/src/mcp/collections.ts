// The viewer's collections, read straight from the collection tables.
import type { Item } from '@just-taste/core'
import { type Db, itemColumns, schema, toItem, visibleTo } from '@just-taste/db'
import { and, asc, count, desc, eq, or } from 'drizzle-orm'

const { collection, collectionItem, item } = schema

export async function listCollections(database: Db, viewerId: string) {
  return (
    database
      .select({ id: collection.id, name: collection.name, visibility: collection.visibility, items: count(item.id) })
      .from(collection)
      .leftJoin(collectionItem, eq(collectionItem.collectionId, collection.id))
      // Counts only what the viewer may still see, like get_collection's items.
      .leftJoin(item, and(eq(item.id, collectionItem.itemId), visibleTo('all', viewerId)))
      .where(eq(collection.ownerId, viewerId))
      .groupBy(collection.id)
      .orderBy(desc(collection.createdAt))
  )
}

/** One of the viewer's collections (or a public one), with the items in it the viewer may see. */
export async function getCollection(
  database: Db,
  viewerId: string,
  id: string,
): Promise<{ id: string; name: string; visibility: string; items: Item[] } | null> {
  const [found] = await database
    .select()
    .from(collection)
    .where(and(eq(collection.id, id), or(eq(collection.ownerId, viewerId), eq(collection.visibility, 'public'))))
  if (!found) return null
  const rows = await database
    .select({ item: itemColumns })
    .from(collectionItem)
    .innerJoin(item, eq(item.id, collectionItem.itemId))
    .where(and(eq(collectionItem.collectionId, id), visibleTo('all', viewerId)))
    .orderBy(asc(collectionItem.createdAt))
  return { id: found.id, name: found.name, visibility: found.visibility, items: rows.map(row => toItem(row.item)) }
}
