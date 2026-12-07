// Likes and dislikes: one per user and item. Reacting the same way again takes the reaction back.
import { type Db, schema } from '@just-taste/db'
import { and, eq } from 'drizzle-orm'

const { reaction } = schema

export type ReactionValue = 1 | -1

/** Sets, flips or clears the user's reaction; returns what it is now (0: none). */
export async function react(db: Db, userId: string, itemId: string, value: ReactionValue): Promise<ReactionValue | 0> {
  const current = await reactionOf(db, userId, itemId)
  if (current === value) {
    await db.delete(reaction).where(and(eq(reaction.userId, userId), eq(reaction.itemId, itemId)))
    return 0
  }
  await db
    .insert(reaction)
    .values({ userId, itemId, value })
    .onConflictDoUpdate({ target: [reaction.userId, reaction.itemId], set: { value, createdAt: new Date() } })
  return value
}

export async function reactionOf(db: Db, userId: string, itemId: string): Promise<ReactionValue | 0> {
  const [row] = await db
    .select({ value: reaction.value })
    .from(reaction)
    .where(and(eq(reaction.userId, userId), eq(reaction.itemId, itemId)))
  return row?.value === 1 || row?.value === -1 ? row.value : 0
}
