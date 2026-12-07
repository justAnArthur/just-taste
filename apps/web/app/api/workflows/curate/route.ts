// Starts the curator workflow by hand (an admin, or the CLI against a deployment): POST with the cron secret.
import { startCurator } from './start.ts'

export const POST = (request: Request) => startCurator(request)
