// Better Auth's options without a database, so the schema generator and the app build the same auth.
import { cimd } from '@better-auth/cimd'
import { fetchClientMetadataResource } from '@better-auth/cimd/node'
import { mcp } from '@better-auth/mcp'
import { appUrl, type Env } from '@just-taste/core'
import type { BetterAuthOptions } from 'better-auth'
import { jwt, magicLink } from 'better-auth/plugins'

/** The scopes MCP clients may ask for: read the library and your saves, and save new designs. */
export const MCP_SCOPES = ['openid', 'profile', 'email', 'offline_access', 'designs:read', 'designs:write'] as const

/** Local development's stand-in secret. Anywhere reachable by others it would let anyone forge sessions and upload links. */
const LOCAL_SECRET = 'just-taste-local-development-secret-not-for-production'

/** BETTER_AUTH_SECRET; required on any Vercel deployment (previews are public too) and in a production build. */
export function authSecret(e: Env): string {
  if (e.BETTER_AUTH_SECRET) return e.BETTER_AUTH_SECRET
  if (e.VERCEL_ENV || e.NODE_ENV === 'production') throw new Error('BETTER_AUTH_SECRET is required outside local development')
  return LOCAL_SECRET
}

/** Magic links need a mailer; only local development may print them to the console instead. */
export const magicLinksOn = (e: Env) => Boolean(e.RESEND_API_KEY) || !e.VERCEL_ENV

export function authOptions(e: Env, sendMagicLink: (email: string, url: string) => Promise<void>) {
  const origin = appUrl(e)
  return {
    baseURL: origin,
    secret: authSecret(e),
    socialProviders: {
      ...(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET ? { google: { clientId: e.GOOGLE_CLIENT_ID, clientSecret: e.GOOGLE_CLIENT_SECRET } } : {}),
      ...(e.GITHUB_CLIENT_ID && e.GITHUB_CLIENT_SECRET
        ? {
            github: {
              clientId: e.GITHUB_CLIENT_ID,
              clientSecret: e.GITHUB_CLIENT_SECRET,
              // A GitHub App can't ask for email addresses, so a hidden email becomes the account's noreply address.
              mapProfileToUser: (profile: { id: number | string; login: string; name?: string | null; email?: string | null }) => ({
                name: profile.name || profile.login,
                email: profile.email ?? `${profile.id}+${profile.login}@users.noreply.github.com`,
              }),
            },
          }
        : {}),
    },
    plugins: [
      magicLink({ sendMagicLink: ({ email, url }) => sendMagicLink(email, url) }),
      jwt(),
      mcp({
        loginPage: '/sign-in',
        consentPage: '/consent',
        resource: `${origin}/api/mcp`,
        scopes: [...MCP_SCOPES],
        // MCP clients that don't publish a client metadata document (cimd below) register themselves, as public clients.
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        // Most clients omit application_type; a loopback or custom-scheme redirect (127.0.0.1, cursor://) makes them native.
        clientRegistrationDefaultApplicationType: 'infer',
      }),
      cimd({ fetchClientMetadataResource, metadataProfile: 'mcp-2026-07-28' }),
    ],
  } satisfies BetterAuthOptions
}
