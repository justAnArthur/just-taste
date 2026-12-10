// Collections: a user's named sets of items. Every write is scoped to the owner, so a stranger's id changes nothing.
import type { Item } from '@just-taste/core'
import { type Db, itemColumns, schema, toItem, visibleTo } from '@just-taste/db'
import { and, desc, eq, inArray, sql } from 'drizzle-orm'

const { collection, collectionItem, item } = schema

export interface Collection {
  id: string
  name: string
  ownerId: string
  visibility: 'public' | 'private'
  count: number
  cover: string | null
}

const cleanName = (name: string) => {
  const clean = name.trim().slice(0, 80)
  if (!clean) throw new Error('A collection needs a name.')
  return clean
}

export async function createCollection(db: Db, ownerId: string, name: string): Promise<string> {
  const [row] = await db
    .insert(collection)
    .values({ ownerId, name: cleanName(name) })
    .returning({ id: collection.id })
  return row.id
}

export async function renameCollection(db: Db, ownerId: string, id: string, name: string): Promise<void> {
  await db
    .update(collection)
    .set({ name: cleanName(name) })
    .where(and(eq(collection.id, id), eq(collection.ownerId, ownerId)))
}

export async function deleteCollection(db: Db, ownerId: string, id: string): Promise<void> {
  await db.delete(collection).where(and(eq(collection.id, id), eq(collection.ownerId, ownerId)))
}

/** The owner's collections, newest first, each with its size and newest item's image. */
export async function collectionsOf(db: Db, ownerId: string): Promise<Collection[]> {
  const rows = await db
    .select({
      id: collection.id,
      name: collection.name,
      ownerId: collection.ownerId,
      visibility: collection.visibility,
      count: sql<number>`count(${item.id})::int`,
      cover: sql<string | null>`(array_agg(${item.imageUrl} order by ${collectionItem.createdAt} desc) filter (where ${item.imageUrl} is not null))[1]`,
    })
    .from(collection)
    .leftJoin(collectionItem, eq(collectionItem.collectionId, collection.id))
    // Only items the owner may still see count and give the cover (one can turn private or be rejected after it was added).
    .leftJoin(item, and(eq(item.id, collectionItem.itemId), visibleTo('all', ownerId)))
    .where(eq(collection.ownerId, ownerId))
    .groupBy(collection.id)
    .orderBy(desc(collection.createdAt))
  return rows
}

/** A collection the viewer may see: their own, or a public one. */
export async function getCollection(db: Db, id: string, viewerId: string | null) {
  const [row] = await db.select().from(collection).where(eq(collection.id, id))
  if (!row || (row.ownerId !== viewerId && row.visibility !== 'public')) return null
  return row
}

/** A collection's items the viewer may see (an item can turn private or be rejected after it was added). */
export async function itemsOf(db: Db, collectionId: string, viewerId: string | null): Promise<Item[]> {
  const visible = visibleTo('all', viewerId)
  const rows = await db
    .select({ item: itemColumns })
    .from(collectionItem)
    .innerJoin(item, eq(item.id, collectionItem.itemId))
    .where(and(eq(collectionItem.collectionId, collectionId), visible))
    .orderBy(desc(collectionItem.createdAt))
  return rows.map(row => toItem(row.item))
}

async function owns(db: Db, ownerId: string, collectionId: string) {
  const [row] = await db
    .select({ id: collection.id })
    .from(collection)
    .where(and(eq(collection.id, collectionId), eq(collection.ownerId, ownerId)))
  return Boolean(row)
}

export async function addToCollection(db: Db, ownerId: string, collectionId: string, itemId: string): Promise<void> {
  if (!(await owns(db, ownerId, collectionId))) throw new Error('No such collection.')
  // Only what the owner may see: someone else's save or a rejected capture would show up as the cover.
  const [visible] = await db
    .select({ id: item.id })
    .from(item)
    .where(and(eq(item.id, itemId), visibleTo('all', ownerId)))
  if (!visible) throw new Error('No such item.')
  await db.insert(collectionItem).values({ collectionId, itemId }).onConflictDoNothing()
}

export async function removeFromCollection(db: Db, ownerId: string, collectionId: string, itemId: string): Promise<void> {
  if (!(await owns(db, ownerId, collectionId))) return
  await db.delete(collectionItem).where(and(eq(collectionItem.collectionId, collectionId), eq(collectionItem.itemId, itemId)))
}

/** Which of the owner's collections hold this item, for the add-to-collection menu. */
export async function collectionsHolding(db: Db, ownerId: string, itemId: string): Promise<string[]> {
  const mine = db.select({ id: collection.id }).from(collection).where(eq(collection.ownerId, ownerId))
  const rows = await db
    .select({ id: collectionItem.collectionId })
    .from(collectionItem)
    .where(and(eq(collectionItem.itemId, itemId), inArray(collectionItem.collectionId, mine)))
  return rows.map(row => row.id)
}
