// Starting the curator: authorised by CRON_SECRET, at most one run per day.
import { env } from '@just-taste/core'
import { start } from 'workflow/api'
import { HookConflictError } from 'workflow/errors'
import { curateWorkflow } from './workflow.ts'

/** Constant-time comparison, so the secret can't be guessed byte by byte from response times. */
function sameSecret(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given)
  const b = new TextEncoder().encode(expected)
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0)
  return diff === 0
}

export function authorised(request: Request, secret = env().CRON_SECRET): boolean {
  return !!secret && sameSecret(request.headers.get('authorization') ?? '', `Bearer ${secret}`)
}

export async function startCurator(request: Request): Promise<Response> {
  if (!authorised(request)) return new Response('Unauthorized', { status: 401 })
  const day = new Date().toISOString().slice(0, 10)
  try {
    // One run per day: a schedule delivered twice must not curate the same candidates twice.
    const run = await start(curateWorkflow, [], { hook: { token: `curate:${day}`, minRetention: '2 days', metadata: { day } } })
    return Response.json({ runId: run.runId, duplicate: false })
  } catch (error) {
    if (HookConflictError.is(error)) return Response.json({ runId: error.conflictingRunId, duplicate: true })
    throw error
  }
}
