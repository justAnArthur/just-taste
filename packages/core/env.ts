// The one reader of the environment: every variable just-taste reads, with its default.
import { z } from 'zod'

const secret = z.string().min(32, 'at least 32 characters')

export const Env = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    /** Set by Vercel: which kind of deployment this is, and its hosts. Unset locally. */
    VERCEL_ENV: z.enum(['production', 'preview', 'development']).optional(),
    VERCEL_URL: z.string().optional(),
    VERCEL_BRANCH_URL: z.string().optional(),
    VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),

    /** Postgres with pgvector (Neon in deployments). `pglite://<dir>` keeps an in-process Postgres there; `pglite://memory` for tests. */
    DATABASE_URL: z.string().default('pglite://.pglite'),

    /** Signs sessions. Required in production. */
    BETTER_AUTH_SECRET: secret.optional(),
    /** This app's own origin; derived from Vercel's variables when unset. */
    BETTER_AUTH_URL: z.url().optional(),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    GITHUB_CLIENT_ID: z.string().optional(),
    GITHUB_CLIENT_SECRET: z.string().optional(),
    /** Magic-link mail through Resend. Unset: the link is logged to the console (local development). */
    RESEND_API_KEY: z.string().optional(),
    MAIL_FROM: z.string().default('just-taste <taste@localhost>'),
    /** Comma-separated emails that may use the review queue and run the pipeline by hand. */
    ADMIN_EMAILS: z.string().default(''),

    /** Vercel Blob. Unset: files are written under `.blob/` and served by the app (local development). */
    BLOB_READ_WRITE_TOKEN: z.string().optional(),

    /** AI Gateway. On Vercel, OIDC authenticates instead. */
    AI_GATEWAY_API_KEY: z.string().optional(),
    /** Z.ai (OpenAI-compatible), for models named `zai:<id>`, e.g. MODEL_JUDGE=zai:glm-5.4. Everything else goes through AI Gateway. */
    ZAI_API_KEY: z.string().optional(),
    ZAI_BASE_URL: z.url().default('https://api.z.ai/api/coding/paas/v4'),
    MODEL_TRIAGE: z.string().default('anthropic/claude-haiku-5.5'),
    MODEL_JUDGE: z.string().default('anthropic/claude-sonnet-5.5'),
    /** A multimodal embedding model: images and text land in one space, so words can find a look. */
    MODEL_EMBED: z.string().default('cohere/embed-v4.0'),

    /** The pipeline: how many candidates one day's run may capture and judge. */
    PIPELINE_DAILY_LIMIT: z.coerce.number().int().positive().default(50),
    /** How many candidates are curated at once, and how many of those may be capturing (each capture is a browser). */
    PIPELINE_CONCURRENCY: z.coerce.number().int().positive().default(1),
    CAPTURE_CONCURRENCY: z.coerce.number().int().positive().default(2),
    /** Scores at or above publish; between review and publish wait for review; below review are rejected. */
    JUDGE_PUBLISH_AT: z.coerce.number().min(0).max(10).default(7.5),
    JUDGE_REVIEW_AT: z.coerce.number().min(0).max(10).default(6),
    /** Where web pages are captured: this machine's Chrome, or a Vercel Sandbox. Unset: a sandbox on Vercel, else local. */
    CAPTURER: z.enum(['local', 'sandbox']).optional(),
    /** Protects starting the curator by hand (POST /api/workflows/curate); the daily schedule is a private function. */
    CRON_SECRET: secret.optional(),
    /** Turns on the end-to-end tests' sign-in (POST /api/auth/test/sign-in with this secret). Never honoured in production. */
    TEST_SIGN_IN_SECRET: secret.optional(),
  })
  // Swapped thresholds would publish what should wait for review and never fill the queue.
  .refine(e => e.JUDGE_REVIEW_AT <= e.JUDGE_PUBLISH_AT, { path: ['JUDGE_REVIEW_AT'], message: 'must not be above JUDGE_PUBLISH_AT' })
export type Env = z.infer<typeof Env>

/** The environment, parsed: `process.env` by default, or the given variables (tests). */
export function env(source: Record<string, string | undefined> = process.env): Env {
  const parsed = Env.safeParse(source)
  if (parsed.success) return parsed.data
  throw new Error(`bad environment: ${parsed.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`)
}

/** This app's own origin: configured, else the Vercel production host, else the branch host, else localhost. */
export function appUrl(e: Env = env()): string {
  if (e.BETTER_AUTH_URL) return e.BETTER_AUTH_URL
  if (e.VERCEL_ENV === 'production' && e.VERCEL_PROJECT_PRODUCTION_URL) return `https://${e.VERCEL_PROJECT_PRODUCTION_URL}`
  const host = e.VERCEL_BRANCH_URL ?? e.VERCEL_URL
  return host ? `https://${host}` : 'http://localhost:3000'
}
