'use server'
import { db } from '@just-taste/db'
import { refresh, revalidatePath } from 'next/cache'
import { approve, reject } from '@/review'
import { admin } from './session.ts'

export async function approveAction(form: FormData): Promise<void> {
  await admin()
  await approve(await db(), String(form.get('id')))
  revalidatePath('/')
  refresh()
}

export async function rejectAction(form: FormData): Promise<void> {
  await admin()
  await reject(await db(), String(form.get('id')))
  refresh()
}
