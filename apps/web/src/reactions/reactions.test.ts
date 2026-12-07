import { expect, test } from 'bun:test'
import { memoryDb, schema } from '@just-taste/db'
import { react, reactionOf } from './queries.ts'

test('a like toggles, and a dislike replaces it', async () => {
  const db = await memoryDb()
  await db.insert(schema.user).values({ id: 'ann', name: 'Ann', email: 'ann@x.test' })
  await db.insert(schema.item).values({ id: 'a', kind: 'site', origin: 'agent', platform: 'web', title: 'A', status: 'published' })

  expect(await reactionOf(db, 'ann', 'a')).toBe(0)
  expect(await react(db, 'ann', 'a', 1)).toBe(1)
  expect(await reactionOf(db, 'ann', 'a')).toBe(1)
  expect(await react(db, 'ann', 'a', -1)).toBe(-1)
  expect(await reactionOf(db, 'ann', 'a')).toBe(-1)
  expect(await react(db, 'ann', 'a', -1)).toBe(0)
  expect(await db.select().from(schema.reaction)).toEqual([])
})
