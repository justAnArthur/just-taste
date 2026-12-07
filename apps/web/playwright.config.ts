// End-to-end tests. Against a deployment: E2E_BASE_URL and TEST_SIGN_IN_SECRET (the deployment's). Locally, with
// neither set, the seed script fills a fresh PGlite directory and `next dev` serves it (no build needed).
import { defineConfig } from '@playwright/test'
import { z } from 'zod'

const Env = z.object({
  E2E_BASE_URL: z.url().optional(),
  TEST_SIGN_IN_SECRET: z.string().default('local-e2e-secret-local-e2e-secret-0000'),
  /** A browser already installed (`chrome`), instead of Playwright's own download. */
  E2E_CHANNEL: z.string().optional(),
})
const e = Env.parse(process.env)
const port = 3109
const database = 'e2e/.pglite'

export const ADMIN_EMAIL = 'admin@e2e.test'

export default defineConfig({
  testDir: 'e2e',
  // One browser at a time locally: the specs share one seeded database and parallel Chrome can freeze a laptop.
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { channel: e.E2E_CHANNEL, baseURL: e.E2E_BASE_URL ?? `http://localhost:${port}` },
  metadata: { testSignInSecret: e.TEST_SIGN_IN_SECRET },
  webServer: e.E2E_BASE_URL
    ? undefined
    : {
        command: `bun e2e/seed.ts ${database} && bunx next dev -p ${port}`,
        port,
        reuseExistingServer: false,
        timeout: 180_000,
        env: {
          DATABASE_URL: `pglite://${database}`,
          BETTER_AUTH_URL: `http://localhost:${port}`,
          TEST_SIGN_IN_SECRET: e.TEST_SIGN_IN_SECRET,
          ADMIN_EMAILS: ADMIN_EMAIL,
        },
      },
})
