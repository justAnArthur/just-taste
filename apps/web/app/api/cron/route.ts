// The daily schedule's target (vercel.json): checks CRON_SECRET and starts the curator workflow.
import { startCurator } from '../workflows/curate/start.ts'

export const GET = (request: Request) => startCurator(request)
export const POST = GET
