'use server'
import { saves } from '@just-taste/pipeline'
import { refresh } from 'next/cache'
import { type FormResult, reason, signedIn } from './session.ts'

const note = (form: FormData) => String(form.get('note') ?? '').trim() || undefined

export async function saveUrlAction(_: FormResult, form: FormData): Promise<FormResult> {
  try {
    const user = await signedIn()
    const raw = String(form.get('url') ?? '').trim()
    const url = URL.canParse(raw) ? raw : URL.canParse(`https://${raw}`) ? `https://${raw}` : null
    if (!raw || !url || !/^https?:/.test(url)) return { error: 'Paste a link that starts with https://.' }
    await saves.saveUrl(user.id, url, note(form))
  } catch (error) {
    return { error: `Couldn’t save that link: ${reason(error)}` }
  }
  refresh()
  return { ok: true }
}

export async function saveUploadAction(_: FormResult, form: FormData): Promise<FormResult> {
  try {
    const user = await signedIn()
    const file = form.get('file')
    if (!(file instanceof File) || file.size === 0) return { error: 'Pick or drop an image first.' }
    if (!file.type.startsWith('image/')) return { error: 'That file isn’t an image.' }
    await saves.saveUpload(user.id, new Uint8Array(await file.arrayBuffer()), file.name, note(form))
  } catch (error) {
    return { error: `Couldn’t save that image: ${reason(error)}` }
  }
  refresh()
  return { ok: true }
}
