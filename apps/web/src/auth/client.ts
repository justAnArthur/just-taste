// The browser's side of Better Auth: magic links, social sign-in, sign-out. The OAuth provider's client plugin adds
// the signed MCP authorisation query to sign-in requests, so an MCP client's login comes back to its consent.
import { oauthProviderClient } from '@better-auth/oauth-provider/client'
import { magicLinkClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient({ plugins: [magicLinkClient(), oauthProviderClient()] })
