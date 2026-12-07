// A sign-in for Playwright only: POST /api/auth/test/sign-in with the shared secret signs in as any email, with no
// mail round trip. It exists only off production and only when TEST_SIGN_IN_SECRET is set.
import { timingSafeEqual } from 'node:crypto'
import type { Env } from '@just-taste/core'
import type { BetterAuthPlugin } from 'better-auth'
import { APIError, createAuthEndpoint } from 'better-auth/api'
import { setSessionCookie } from 'better-auth/cookies'
import { z } from 'zod'

export const TEST_SIGN_IN_PATH = '/test/sign-in'
export const TEST_SECRET_HEADER = 'x-test-sign-in-secret'

const same = (given: string | null | undefined, secret: string) => {
  const a = Buffer.from(given ?? '')
  const b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}

export const testSignIn = (secret: string) =>
  ({
    id: 'test-sign-in',
    endpoints: {
      testSignIn: createAuthEndpoint(TEST_SIGN_IN_PATH, { method: 'POST', body: z.object({ email: z.email(), name: z.string().optional() }) }, async ctx => {
        if (!same(ctx.headers?.get(TEST_SECRET_HEADER), secret)) throw new APIError('UNAUTHORIZED', { message: 'wrong test sign-in secret' })
        const email = ctx.body.email.toLowerCase()
        const users = ctx.context.internalAdapter
        const user =
          (await users.findUserByEmail(email))?.user ??
          (await users.createUser({ email, name: ctx.body.name ?? email.split('@')[0], emailVerified: true }, { method: 'test-sign-in' }))
        const session = await users.createSession(user.id)
        await setSessionCookie(ctx, { session, user })
        return ctx.json({ user: { id: user.id, email } })
      }),
    },
  }) satisfies BetterAuthPlugin

const isProduction = (e: Env) => e.VERCEL_ENV === 'production' || (e.VERCEL_ENV === undefined && e.NODE_ENV === 'production')

/** The plugin for this environment: never in production, and only with a secret. */
export const testSignInFor = (e: Env) => (!isProduction(e) && e.TEST_SIGN_IN_SECRET ? [testSignIn(e.TEST_SIGN_IN_SECRET)] : [])
