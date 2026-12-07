// Only for `bunx auth generate`: the app's auth options over a stand-in database, to write packages/db/schema/auth.ts.
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { env } from '@just-taste/core'
import { betterAuth } from 'better-auth'
import { authOptions } from '../src/auth/options.ts'

export const auth = betterAuth({
  ...authOptions(env(), async () => {}),
  database: drizzleAdapter({}, { provider: 'pg' }),
})
