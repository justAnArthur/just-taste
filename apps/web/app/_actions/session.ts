// What every server action checks first: who is asking.
import { viewer } from '@/auth'
import { headers } from 'next/headers'

export type Viewer = NonNullable<Awaited<ReturnType<typeof viewer>>>

/** What a form's action reports back: nothing yet, a refusal to show, or done. */
export interface FormResult {
  error?: string
  ok?: boolean
}

export const currentViewer = async () => viewer(await headers())

export async function signedIn(): Promise<Viewer> {
  const user = await currentViewer()
  if (!user) throw new Error('Sign in first.')
  return user
}

export async function admin(): Promise<Viewer> {
  const user = await signedIn()
  if (!user.isAdmin) throw new Error('Only admins can do that.')
  return user
}

/** A thrown error's message, for a form to show. */
export const reason = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.')
