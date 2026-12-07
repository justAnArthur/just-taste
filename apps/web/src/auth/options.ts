// Better Auth's options without a database, so the schema generator and the app build the same auth.
import { cimd } from '@better-auth/cimd'
import { fetchClientMetadataResource } from '@better-auth/cimd/node'
import { mcp } from '@better-auth/mcp'
import { appUrl, type Env } from '@just-taste/core'
import type { BetterAuthOptions } from 'better-auth'
import { jwt, magicLink } from 'better-auth/plugins'

/** The scopes MCP clients may ask for: read the library and your saves, and save new designs. */
export const MCP_SCOPES = ['openid', 'profile', 'email', 'offline_access', 'designs:read', 'designs:write'] as const

export function authOptions(e: Env, sendMagicLink: (email: string, url: string) => Promise<void>) {
  const origin = appUrl(e)
  return {
    baseURL: origin,
    secret: e.BETTER_AUTH_SECRET ?? 'just-taste-local-development-secret-not-for-production',
    socialProviders: {
      ...(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET ? { google: { clientId: e.GOOGLE_CLIENT_ID, clientSecret: e.GOOGLE_CLIENT_SECRET } } : {}),
      ...(e.GITHUB_CLIENT_ID && e.GITHUB_CLIENT_SECRET ? { github: { clientId: e.GITHUB_CLIENT_ID, clientSecret: e.GITHUB_CLIENT_SECRET } } : {}),
    },
    plugins: [
      magicLink({ sendMagicLink: ({ email, url }) => sendMagicLink(email, url) }),
      jwt(),
      mcp({
        loginPage: '/sign-in',
        consentPage: '/consent',
        resource: `${origin}/api/mcp`,
        scopes: [...MCP_SCOPES],
      }),
      cimd({ fetchClientMetadataResource, metadataProfile: 'mcp-2026-07-28' }),
    ],
  } satisfies BetterAuthOptions
}
