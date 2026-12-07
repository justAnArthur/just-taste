// The just-taste MCP server (protocol 2026-07-28, Streamable HTTP, POST only), behind OAuth bearer tokens.
import { appUrl } from '@just-taste/core'
import { db } from '@just-taste/db'
import { saves } from '@just-taste/pipeline'
import { auth } from '@/auth'
import { createMcpEndpoint } from '@/mcp/handler'

export const dynamic = 'force-dynamic'

const shared = globalThis as { justTasteMcp?: Promise<(request: Request) => Promise<Response>> }
const endpoint = () =>
  (shared.justTasteMcp ??= Promise.all([auth(), db()]).then(([a, database]) => createMcpEndpoint(a, { database, saves, origin: appUrl() })))

export async function POST(request: Request): Promise<Response> {
  return (await endpoint())(request)
}
