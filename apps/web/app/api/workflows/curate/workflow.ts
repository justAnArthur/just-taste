// The daily curator as a Vercel Workflow: discover, then one durable step per candidate, each retried on its own.
import { env } from '@just-taste/core'
import { db } from '@just-taste/db'
import { curateOne, discover, type Outcome, pendingCandidates } from '@just-taste/pipeline'

export async function curateWorkflow(limit?: number) {
  'use workflow'
  const candidates = await discoverStep(limit)
  const outcomes: Outcome[] = []
  for (const candidate of candidates) {
    try {
      outcomes.push(await curateStep(candidate.url))
    } catch (error) {
      // Retries are spent: the candidate is marked failed; the run goes on with the next one.
      outcomes.push({ url: candidate.url, status: 'failed', reason: (error as Error).message })
    }
  }
  return outcomes.map(({ url, status, score }) => ({ url, status, score }))
}

async function discoverStep(limit?: number) {
  'use step'
  const database = await db()
  // One step has one function's time: fewer gallery pages and published sites than a local run reads.
  const found = await discover(database, { perGallery: 8, snowballFrom: 15 })
  console.log(`discovered: ${JSON.stringify(found)}`)
  return pendingCandidates(database, limit ?? env().PIPELINE_DAILY_LIMIT)
}

async function curateStep(url: string) {
  'use step'
  return curateOne(url)
}
// A capture or a model call can fail for a moment; three tries, then the candidate stays failed.
curateStep.maxRetries = 2
