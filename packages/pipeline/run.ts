// The daily run: discover, then curate pending candidates one by one, up to PIPELINE_DAILY_LIMIT.
import { env } from '@just-taste/core'
import { curateOne, type CurateDeps, defaultDeps, type Outcome, pendingCandidates } from './curate.ts'
import { type Discovered, discover } from './discover.ts'

export interface DailyRun {
  discovered: Discovered
  outcomes: Outcome[]
}

export async function runDaily({ limit = env().PIPELINE_DAILY_LIMIT, deps }: { limit?: number; deps?: CurateDeps } = {}): Promise<DailyRun> {
  const d = deps ?? (await defaultDeps())
  const discovered = await discover(d.db)
  const outcomes: Outcome[] = []
  for (const { url } of await pendingCandidates(d.db, limit)) {
    try {
      outcomes.push(await curateOne(url, d))
    } catch (error) {
      outcomes.push({ url, status: 'failed', reason: (error as Error).message })
    }
  }
  return { discovered, outcomes }
}
