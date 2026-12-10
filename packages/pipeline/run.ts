// The daily run: discover, then curate pending candidates, up to PIPELINE_DAILY_LIMIT, PIPELINE_CONCURRENCY at a time.
import { env } from '@just-taste/core'
import { curateOne, type CurateDeps, defaultDeps, type Outcome, pendingCandidates } from './curate.ts'
import { type Discovered, discover } from './discover.ts'

export interface DailyRun {
  discovered: Discovered
  outcomes: Outcome[]
}

/** At most `n` calls of `task` run at once. */
export function limited<A extends unknown[], R>(n: number, task: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  let running = 0
  const waiting: (() => void)[] = []
  return async (...args) => {
    while (running >= n) await new Promise<void>(resolve => waiting.push(resolve))
    running++
    try {
      return await task(...args)
    } finally {
      running--
      waiting.shift()?.()
    }
  }
}

export async function runDaily({
  limit = env().PIPELINE_DAILY_LIMIT,
  concurrency = env().PIPELINE_CONCURRENCY,
  captures = env().CAPTURE_CONCURRENCY,
  deps,
  onOutcome,
}: { limit?: number; concurrency?: number; captures?: number; deps?: CurateDeps; onOutcome?: (outcome: Outcome) => void } = {}): Promise<DailyRun> {
  const d = deps ?? (await defaultDeps())
  const discovered = await discover(d.db)
  // Workers overlap judging with capturing; browsers stay within `captures`, since each one is a whole Chrome.
  const shared: CurateDeps = { ...d, capture: limited(captures, (url: string, options?: { video?: boolean }) => d.capture(url, options)) }
  const queue = (await pendingCandidates(d.db, limit)).map(candidate => candidate.url)
  const outcomes: Outcome[] = []
  const worker = async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      let outcome: Outcome
      try {
        outcome = await curateOne(url, shared)
      } catch (error) {
        outcome = { url, status: 'failed', reason: (error as Error).message }
      }
      outcomes.push(outcome)
      onOutcome?.(outcome)
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker))
  return { discovered, outcomes }
}
