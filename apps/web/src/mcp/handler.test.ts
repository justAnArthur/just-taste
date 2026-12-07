import { expect, test } from 'bun:test'
import { env } from '@just-taste/core'
import { createAuth } from '../auth/index.ts'
import { createMcpEndpoint, mcpResource } from './handler.ts'
import { fakeSaves, imageFetch, ORIGIN, readTool, seeded, toolRequest } from './test-kit.ts'

async function setup() {
  const database = await seeded()
  const auth = createAuth(database, env({ BETTER_AUTH_URL: ORIGIN, BETTER_AUTH_SECRET: 'route-test-secret-route-test-secret-12' }))
  const endpoint = createMcpEndpoint(auth, { database, saves: fakeSaves(), origin: ORIGIN, fetch: imageFetch })
  const issuer = (await auth.$context).baseURL
  /** An access token as the OAuth provider would issue it, signed with the app's own JWKS. */
  const mint = async (claims: Record<string, unknown>) => {
    const now = Math.floor(Date.now() / 1000)
    const { token } = await auth.api.signJWT({
      body: {
        payload: { iss: issuer, aud: mcpResource(ORIGIN), sub: 'alice', azp: 'test-client', scope: 'designs:read', iat: now, exp: now + 300, ...claims },
      },
    })
    return token
  }
  return { auth, endpoint, mint }
}

test('without a token: 401 pointing at the protected resource metadata', async () => {
  const { endpoint } = await setup()
  const response = await endpoint(toolRequest('search_designs'))
  expect(response.status).toBe(401)
  const challenge = response.headers.get('www-authenticate') ?? ''
  expect(challenge).toStartWith('Bearer ')
  expect(challenge).toContain(`resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/api/mcp"`)
  expect(challenge).toContain('scope="designs:read designs:write"')
})

test('the auth handler serves the metadata the challenge points at', async () => {
  const { auth } = await setup()
  const resource = await auth.handler(new Request(`${ORIGIN}/.well-known/oauth-protected-resource/api/mcp`))
  expect(resource.status).toBe(200)
  const metadata = (await resource.json()) as { resource: string; authorization_servers: string[]; scopes_supported: string[] }
  expect(metadata.resource).toBe(`${ORIGIN}/api/mcp`)
  expect(metadata.scopes_supported).toEqual(['designs:read', 'designs:write'])
  const issuerPath = new URL(metadata.authorization_servers[0] ?? '').pathname
  const server = await auth.handler(new Request(`${ORIGIN}/.well-known/oauth-authorization-server${issuerPath}`))
  expect(server.status).toBe(200)
  expect(((await server.json()) as { issuer: string }).issuer).toBe(metadata.authorization_servers[0])
})

test('a bad or foreign token is refused', async () => {
  const { endpoint, mint } = await setup()
  expect((await endpoint(toolRequest('search_designs', {}, { authorization: 'Bearer nope' }))).status).toBe(401)
  const otherAudience = await mint({ aud: `${ORIGIN}/api/other` })
  expect((await endpoint(toolRequest('search_designs', {}, { authorization: `Bearer ${otherAudience}` }))).status).toBe(401)
})

test('a valid token calls a tool end to end as its user', async () => {
  const { endpoint, mint } = await setup()
  const token = await mint({})
  const outcome = await readTool(await endpoint(toolRequest('search_designs', { scope: 'mine' }, { authorization: `Bearer ${token}` })))
  expect(outcome.status).toBe(200)
  expect((outcome.json as { results: { id: string }[] }).results.map(result => result.id)).toEqual(['secret'])
  const view = await readTool(await endpoint(toolRequest('view_design', { id: 'site' }, { authorization: `Bearer ${token}` })))
  expect(view.content[0]?.type).toBe('image')
})

test('a token without designs:write gets a step-up challenge for save tools', async () => {
  const { endpoint, mint } = await setup()
  const token = await mint({})
  const response = await endpoint(toolRequest('save_design', { url: 'https://x.test' }, { authorization: `Bearer ${token}` }))
  expect(response.status).toBe(403)
  expect(response.headers.get('www-authenticate')).toContain('insufficient_scope')
})
