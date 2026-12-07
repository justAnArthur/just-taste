'use server'
import { db } from '@just-taste/db'
import { refresh } from 'next/cache'
import { redirect } from 'next/navigation'
import { addToCollection, createCollection, deleteCollection, removeFromCollection, renameCollection } from '@/collections'
import { type FormResult, reason, signedIn } from './session.ts'

export async function createCollectionAction(_: FormResult, form: FormData): Promise<FormResult & { id?: string }> {
  let id: string
  try {
    const user = await signedIn()
    id = await createCollection(await db(), user.id, String(form.get('name') ?? ''))
    const itemId = form.get('itemId')
    if (typeof itemId === 'string' && itemId) await addToCollection(await db(), user.id, id, itemId)
  } catch (error) {
    return { error: reason(error) }
  }
  refresh()
  return { ok: true, id }
}

export async function renameCollectionAction(_: FormResult, form: FormData): Promise<FormResult> {
  try {
    const user = await signedIn()
    await renameCollection(await db(), user.id, String(form.get('id')), String(form.get('name') ?? ''))
  } catch (error) {
    return { error: reason(error) }
  }
  refresh()
  return { ok: true }
}

export async function deleteCollectionAction(form: FormData): Promise<void> {
  const user = await signedIn()
  await deleteCollection(await db(), user.id, String(form.get('id')))
  redirect('/collections')
}

/** Puts the item in the collection, or takes it out. */
export async function setInCollection(collectionId: string, itemId: string, inside: boolean): Promise<void> {
  const user = await signedIn()
  const database = await db()
  if (inside) await addToCollection(database, user.id, collectionId, itemId)
  else await removeFromCollection(database, user.id, collectionId, itemId)
}
