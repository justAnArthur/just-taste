import { expect, test } from 'bun:test'
import { memoryDb, schema } from '@just-taste/db'
import { eq } from 'drizzle-orm'
import { approve, reject, reviewQueue } from './queries.ts'

async function seeded() {
  const db = await memoryDb()
  const base = { kind: 'site' as const, origin: 'agent' as const, platform: 'web' as const, status: 'review' as const }
  await db.insert(schema.item).values([
    { ...base, id: 'low', title: 'Low', score: 6.2, judgeReasons: 'Tidy but plain.' },
    { ...base, id: 'high', title: 'High', score: 7.6, judgeReasons: 'Bold type.' },
    { ...base, id: 'hero', title: 'High hero', kind: 'section', parentId: 'high' },
    { ...base, id: 'live', title: 'Live', status: 'published' },
  ])
  return db
}

const statusOf = async (db: Awaited<ReturnType<typeof seeded>>, id: string) =>
  (await db.select({ status: schema.item.status, publishedAt: schema.item.publishedAt }).from(schema.item).where(eq(schema.item.id, id)))[0]

test('the queue holds review items, best score first, with the judge’s reasons, and no sections (they follow their site)', async () => {
  const db = await seeded()
  const queue = await reviewQueue(db)
  expect(queue.map(item => item.id)).toEqual(['high', 'low'])
  expect(queue[0].judgeReasons).toBe('Bold type.')
})

test('approve publishes the item and its sections now', async () => {
  const db = await seeded()
  const now = new Date('2026-12-07T10:00:00Z')
  await approve(db, 'high', now)
  expect(await statusOf(db, 'high')).toEqual({ status: 'published', publishedAt: now })
  expect((await statusOf(db, 'hero')).status).toBe('published')
})

test('reject rejects, and neither touches an item outside the queue', async () => {
  const db = await seeded()
  await reject(db, 'low')
  expect((await statusOf(db, 'low')).status).toBe('rejected')
  await reject(db, 'live')
  await approve(db, 'low')
  expect((await statusOf(db, 'live')).status).toBe('published')
  expect((await statusOf(db, 'low')).status).toBe('rejected')
})
