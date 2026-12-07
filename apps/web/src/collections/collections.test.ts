import { expect, test } from 'bun:test'
import { memoryDb, schema } from '@just-taste/db'
import { eq } from 'drizzle-orm'
import {
  addToCollection,
  collectionsHolding,
  collectionsOf,
  createCollection,
  deleteCollection,
  getCollection,
  itemsOf,
  removeFromCollection,
  renameCollection,
} from './queries.ts'

async function seeded() {
  const db = await memoryDb()
  await db.insert(schema.user).values([
    { id: 'ann', name: 'Ann', email: 'ann@x.test' },
    { id: 'bob', name: 'Bob', email: 'bob@x.test' },
  ])
  const base = { kind: 'site' as const, origin: 'agent' as const, platform: 'web' as const, status: 'published' as const }
  await db.insert(schema.item).values([
    { ...base, id: 'a', title: 'A', imageUrl: '/media/a.avif' },
    { ...base, id: 'b', title: 'B', imageUrl: '/media/b.avif' },
    { ...base, id: 'bobs', title: 'Bob’s save', origin: 'user', ownerId: 'bob', visibility: 'private' },
  ])
  return db
}

test('creates, renames, lists with counts and covers, and deletes', async () => {
  const db = await seeded()
  const id = await createCollection(db, 'ann', '  Heroes  ')
  await addToCollection(db, 'ann', id, 'a')
  await addToCollection(db, 'ann', id, 'b')
  await addToCollection(db, 'ann', id, 'b')
  await renameCollection(db, 'ann', id, 'Hero sections')
  const [listed] = await collectionsOf(db, 'ann')
  expect(listed).toMatchObject({ id, name: 'Hero sections', count: 2 })
  expect(['/media/a.avif', '/media/b.avif']).toContain(listed.cover!)
  expect(await collectionsHolding(db, 'ann', 'a')).toEqual([id])

  await removeFromCollection(db, 'ann', id, 'a')
  expect((await itemsOf(db, id, 'ann')).map(item => item.id)).toEqual(['b'])
  await deleteCollection(db, 'ann', id)
  expect(await collectionsOf(db, 'ann')).toEqual([])
})

test('refuses an empty name', async () => {
  const db = await seeded()
  expect(createCollection(db, 'ann', '   ')).rejects.toThrow('needs a name')
})

test('a stranger can neither see nor change a private collection', async () => {
  const db = await seeded()
  const id = await createCollection(db, 'ann', 'Mine')
  expect(await getCollection(db, id, 'bob')).toBeNull()
  expect(await getCollection(db, id, null)).toBeNull()
  expect((await getCollection(db, id, 'ann'))?.name).toBe('Mine')
  await renameCollection(db, 'bob', id, 'Taken')
  await deleteCollection(db, 'bob', id)
  expect((await getCollection(db, id, 'ann'))?.name).toBe('Mine')
  expect(addToCollection(db, 'bob', id, 'a')).rejects.toThrow('No such collection')
})

test("someone else's private save can't be added, nor show as a cover or in a count", async () => {
  const db = await seeded()
  const id = await createCollection(db, 'ann', 'Mine')
  expect(addToCollection(db, 'ann', id, 'bobs')).rejects.toThrow('No such item')
  // An item that turns private after it was added stops counting.
  await addToCollection(db, 'ann', id, 'a')
  await db.update(schema.item).set({ ownerId: 'bob', visibility: 'private', imageUrl: '/media/secret.avif' }).where(eq(schema.item.id, 'a'))
  expect((await collectionsOf(db, 'ann'))[0]).toMatchObject({ count: 0, cover: null })
})

test('hides items the viewer may not see', async () => {
  const db = await seeded()
  const id = await createCollection(db, 'bob', 'Mixed')
  await addToCollection(db, 'bob', id, 'a')
  await addToCollection(db, 'bob', id, 'bobs')
  expect((await itemsOf(db, id, 'bob')).map(item => item.id).sort()).toEqual(['a', 'bobs'])
  expect((await itemsOf(db, id, 'ann')).map(item => item.id)).toEqual(['a'])
})
