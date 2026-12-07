// The daily schedule's target (vercel.json): a private function with the schedule/v1beta trigger, so only Vercel's
// scheduler can invoke it and no secret is needed. It starts one curator run per schedule occurrence, so a manual invoke runs again.
import { handleSchedule } from '@vercel/schedules'
import { startRun } from '../workflows/curate/start.ts'

export const POST = handleSchedule(async ({ executionId }) => {
  const run = await startRun(`schedule:${executionId}`)
  console.log(`schedule ${executionId}: curator run ${run.runId}${run.duplicate ? ' (already started)' : ''}`)
})
