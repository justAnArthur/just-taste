// The review queue: items the judge scored between the review and publish thresholds, waiting for an admin.
import type { Item } from '@just-taste/core'
import { type Db, itemColumns, schema, toItem } from '@just-taste/db'
import { and, desc, eq, isNull, sql } from 'drizzle-orm'

const { item } = schema

export type Reviewed = Item & { judgeReasons: string | null }

export async function reviewQueue(db: Db, limit = 60): Promise<Reviewed[]> {
  const rows = await db
    .select({ ...itemColumns, judgeReasons: item.judgeReasons })
    .from(item)
    // Sections follow their site's decision (approve and reject below), so the queue shows the site alone.
    .where(and(eq(item.status, 'review'), isNull(item.parentId)))
    .orderBy(sql`${item.score} desc nulls last`, desc(item.createdAt))
    .limit(limit)
  return rows.map(row => ({ ...toItem(row), judgeReasons: row.judgeReasons }))
}

/** Publishes a queued item (and the sections cut from it) into the library. */
export async function approve(db: Db, id: string, now = new Date()): Promise<void> {
  const published = { status: 'published' as const, publishedAt: now }
  const [row] = await db
    .update(item)
    .set(published)
    .where(and(eq(item.id, id), eq(item.status, 'review')))
    .returning({ id: item.id })
  if (row)
    await db
      .update(item)
      .set(published)
      .where(and(eq(item.parentId, id), eq(item.status, 'review')))
}

export async function reject(db: Db, id: string): Promise<void> {
  const [row] = await db
    .update(item)
    .set({ status: 'rejected' })
    .where(and(eq(item.id, id), eq(item.status, 'review')))
    .returning({ id: item.id })
  if (row)
    await db
      .update(item)
      .set({ status: 'rejected' })
      .where(and(eq(item.parentId, id), eq(item.status, 'review')))
}
