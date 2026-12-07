import { expect, test } from 'bun:test'
import { sql } from 'drizzle-orm'
import { memoryDb, schema } from './index.ts'

test('migrates an in-memory database with pgvector and stores an item with an embedding', async () => {
  const db = await memoryDb()
  const vector = Array.from({ length: 1024 }, (_, i) => (i === 0 ? 1 : 0))
  await db.insert(schema.item).values({ kind: 'site', origin: 'agent', platform: 'web', title: 'Example', embeddingImage: vector })
  const rows = await db.execute(sql`select title, embedding_image <=> ${JSON.stringify(vector)}::vector as distance from item`)
  expect((rows as { rows: unknown[] }).rows[0]).toMatchObject({ title: 'Example', distance: 0 })
})
