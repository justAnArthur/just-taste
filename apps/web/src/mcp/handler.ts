// The /api/mcp endpoint: Better Auth checks the bearer token, then a fresh MCP server per request serves the call.
import { requireMcpAuth } from '@better-auth/mcp'
import type { Saves } from '@just-taste/core'
import type { Db } from '@just-taste/db'
import { type AuthInfo, createMcpHandler } from '@modelcontextprotocol/server'
import type { BetterAuthOptions } from 'better-auth'
import { searchOver } from './search.ts'
import { createMcpServer, type McpDeps, READ, WRITE } from './tools.ts'

/** The slice of a Better Auth instance this endpoint needs. */
type McpAuth = Parameters<typeof requireMcpAuth>[0] & { options: BetterAuthOptions & { secret?: string } }

export const mcpResource = (origin: string) => `${origin}/api/mcp`

const scopesOf = (claim: unknown): string[] => (typeof claim === 'string' ? claim.split(' ').filter(Boolean) : [])

export function createMcpEndpoint(auth: McpAuth, input: { database: Db; saves: Saves; origin: string; fetch?: typeof fetch }) {
  const resource = mcpResource(input.origin)
  const secret = auth.options.secret
  if (!secret) throw new Error('the MCP endpoint needs the auth secret to sign upload links')
  const deps: McpDeps = { ...input, search: searchOver(input.database), secret }
  const mcp = createMcpHandler(
    ({ authInfo }) => {
      const userId = authInfo?.extra?.userId
      if (typeof userId !== 'string') throw new Error('MCP request without a verified user')
      return createMcpServer(deps, { userId, scopes: authInfo?.scopes ?? [] })
    },
    { legacy: 'reject' },
  )

  return requireMcpAuth(
    auth,
    async (request, claims) => {
      if (typeof claims.sub !== 'string') return Response.json({ error: 'invalid_token', error_description: 'the token names no user' }, { status: 401 })
      const authInfo: AuthInfo = {
        token: request.headers.get('authorization')?.replace(/^\w+\s+/, '') ?? '',
        clientId: typeof claims.azp === 'string' ? claims.azp : '',
        scopes: scopesOf(claims.scope),
        expiresAt: claims.exp,
        resource: new URL(resource),
        resourceMetadataUrl: `${input.origin}/.well-known/oauth-protected-resource/api/mcp`,
        extra: { userId: claims.sub },
      }
      return mcp.fetch(request, { authInfo })
    },
    { resource, challengeScopes: [READ, WRITE] },
  )
}
