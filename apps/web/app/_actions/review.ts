'use server'
import { db } from '@just-taste/db'
import { updateTag } from 'next/cache'
import { LIBRARY_TAG } from '@/library'
import { approve, reject } from '@/review'
import { admin } from './session.ts'

export async function approveAction(form: FormData): Promise<void> {
  await admin()
  await approve(await db(), String(form.get('id')))
  updateTag(LIBRARY_TAG)
}

export async function rejectAction(form: FormData): Promise<void> {
  await admin()
  await reject(await db(), String(form.get('id')))
  updateTag(LIBRARY_TAG)
}
