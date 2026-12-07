// Starting the curator: by the schedule (once per occurrence), or by hand with CRON_SECRET (once per day).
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

/**
 * Starts a curator run under `key`, or finds the one already started with it: a schedule occurrence delivered twice
 * (same execution id) must not curate the same candidates twice, while a fresh invocation gets a fresh run.
 */
export async function startRun(key: string): Promise<{ runId: string | undefined; duplicate: boolean }> {
  try {
    const run = await start(curateWorkflow, [], { hook: { token: `curate:${key}`, minRetention: '2 days', metadata: { key } } })
    return { runId: run.runId, duplicate: false }
  } catch (error) {
    if (HookConflictError.is(error)) return { runId: error.conflictingRunId, duplicate: true }
    throw error
  }
}

/** A start by hand (an admin, or the CLI against a deployment), with the cron secret. */
export async function startCurator(request: Request): Promise<Response> {
  if (!authorised(request)) return new Response('Unauthorized', { status: 401 })
  return Response.json(await startRun(`manual:${new Date().toISOString().slice(0, 10)}`))
}
