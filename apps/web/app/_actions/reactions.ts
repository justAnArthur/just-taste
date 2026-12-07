'use server'
import { db } from '@just-taste/db'
import { react, type ReactionValue } from '@/reactions'
import { signedIn } from './session.ts'

export async function toggleReaction(itemId: string, value: ReactionValue): Promise<ReactionValue | 0> {
  const user = await signedIn()
  return react(await db(), user.id, itemId, value)
}
