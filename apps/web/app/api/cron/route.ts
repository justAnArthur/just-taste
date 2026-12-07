// The daily schedule's target (vercel.json): a private function with the schedule/v1beta trigger, so only Vercel's
// scheduler can invoke it and no secret is needed. It starts the curator workflow for the scheduled day.
import { handleSchedule } from '@vercel/schedules'
import { startDailyRun } from '../workflows/curate/start.ts'

export const POST = handleSchedule(async ({ executionId, scheduledAt }) => {
  const run = await startDailyRun(scheduledAt)
  console.log(`schedule ${executionId}: curator run ${run.runId}${run.duplicate ? ' (already started)' : ''}`)
})
