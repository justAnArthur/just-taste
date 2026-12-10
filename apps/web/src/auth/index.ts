// Sign-in: Google, GitHub or a magic link; and the OAuth server MCP clients authorise against.
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { env, type Env } from '@just-taste/core'
import { type Db, db, schema } from '@just-taste/db'
import { betterAuth } from 'better-auth'
import { authOptions, magicLinksOn } from './options.ts'
import { testSignInFor } from './test-sign-in.ts'

export { authOptions, MCP_SCOPES } from './options.ts'

async function sendMagicLink(e: Env, email: string, url: string): Promise<void> {
  if (!e.RESEND_API_KEY) {
    // A deployment's logs are no inbox: anyone who reads them could sign in as anyone.
    if (!magicLinksOn(e)) throw new Error('magic links are off: RESEND_API_KEY is not set')
    console.log(`magic link for ${email}: ${url}`)
    return
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${e.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: e.MAIL_FROM, to: email, subject: 'Sign in to just-taste', text: `Sign in: ${url}` }),
  })
  if (!response.ok) throw new Error(`Resend refused the magic link: ${response.status}`)
}

export function createAuth(database: Db, e: Env = env()) {
  const options = authOptions(e, (email, url) => sendMagicLink(e, email, url))
  return betterAuth({
    ...options,
    plugins: [...options.plugins, ...testSignInFor(e)],
    database: drizzleAdapter(database, { provider: 'pg', schema }),
  })
}
export type Auth = ReturnType<typeof createAuth>

const shared = globalThis as { justTasteAuth?: Promise<Auth> }
/** This process's auth, built once over this process's database. */
export const auth = (): Promise<Auth> => (shared.justTasteAuth ??= db().then(database => createAuth(database)))

/** The signed-in user for these request headers, or null. */
export async function viewer(headers: Headers): Promise<{ id: string; email: string; name: string; isAdmin: boolean } | null> {
  const session = await (await auth()).api.getSession({ headers })
  if (!session) return null
  const admins = env()
    .ADMIN_EMAILS.split(',')
    .map(email => email.trim().toLowerCase())
  const { id, email, name } = session.user
  return { id, email, name, isAdmin: admins.includes(email.toLowerCase()) }
}
