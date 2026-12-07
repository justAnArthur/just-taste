// Test helpers: a seeded in-memory library and a way to call the MCP endpoint like a 2026-07-28 client.
import type { Item, Saves } from '@just-taste/core'
import { type Db, memoryDb, schema } from '@just-taste/db'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { searchOver } from './search.ts'
import { createMcpServer, type McpDeps } from './tools.ts'

export const ORIGIN = 'http://localhost:3000'
export const SECRET = 'test-secret-test-secret-test-secret-1234'
/** A 1×1 PNG. */
export const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), c =>
  c.charCodeAt(0),
)

const tags = (more: Partial<Item['tags']> = {}) => ({ styles: [], motion: [], palette: [], fonts: [], keywords: [], ...more })

/** Two users; a published site with a hero section, a draft, alice's private save, and a collection of alice's. */
export async function seeded(): Promise<Db> {
  const database = await memoryDb()
  await database.insert(schema.user).values([
    { id: 'alice', name: 'Alice', email: 'alice@x.test' },
    { id: 'bob', name: 'Bob', email: 'bob@x.test' },
  ])
  const base = { origin: 'agent' as const, platform: 'web' as const, status: 'published' as const }
  await database.insert(schema.item).values([
    {
      ...base,
      id: 'site',
      kind: 'site',
      title: 'Quiet serif studio',
      sourceUrl: 'https://studio.example',
      imageUrl: '/media/site.png',
      mobileImageUrl: '/media/site-mobile.png',
      tags: tags({ styles: ['editorial', 'light'], palette: ['#f4f1ea', '#1a1a1a'], fonts: ['GT Sectra'], keywords: ['serif headline'] }),
    },
    {
      ...base,
      id: 'hero',
      kind: 'section',
      parentId: 'site',
      title: 'Serif hero',
      imageUrl: 'https://cdn.example/hero.png',
      tags: tags({ section: 'hero', styles: ['editorial'] }),
    },
    { ...base, id: 'draft', kind: 'site', title: 'Serif draft', status: 'review' },
    {
      ...base,
      id: 'secret',
      kind: 'image',
      origin: 'user',
      platform: 'pinterest',
      ownerId: 'alice',
      visibility: 'private',
      title: 'Alice serif pin',
      imageUrl: '/media/secret.png',
    },
  ])
  await database.insert(schema.collection).values({ id: 'board', ownerId: 'alice', name: 'Serif board' })
  await database.insert(schema.collectionItem).values([
    { collectionId: 'board', itemId: 'site' },
    { collectionId: 'board', itemId: 'secret' },
  ])
  return database
}

export const fakeSaves = (overrides: Partial<Saves> = {}): Saves => ({
  saveUrl: async () => {
    throw new Error('saves are not implemented yet')
  },
  saveUpload: async () => {
    throw new Error('saves are not implemented yet')
  },
  ...overrides,
})

/** Serves images: every URL answers the 1×1 PNG. */
export const imageFetch = (async () => new Response(PNG, { headers: { 'content-type': 'image/png' } })) as unknown as typeof fetch

export function deps(database: Db, saves: Saves = fakeSaves()): McpDeps {
  return { database, search: searchOver(database), saves, origin: ORIGIN, secret: SECRET, fetch: imageFetch }
}

const ENVELOPE = {
  'io.modelcontextprotocol/protocolVersion': '2026-07-28',
  'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' },
  'io.modelcontextprotocol/clientCapabilities': {},
}

/** A modern (2026-07-28) JSON-RPC POST for `tools/call`. */
export function toolRequest(name: string, args: Record<string, unknown> = {}, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}/api/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2026-07-28',
      'mcp-method': 'tools/call',
      'mcp-name': name,
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args, _meta: ENVELOPE } }),
  })
}

export interface ToolOutcome {
  status: number
  isError: boolean
  content: { type: string; text?: string; data?: string; mimeType?: string }[]
  /** The first text block, parsed when it is JSON. */
  json: unknown
  headers: Headers
}

export async function readTool(response: Response): Promise<ToolOutcome> {
  const body = (await response.json()) as { result?: { content: ToolOutcome['content']; isError?: boolean } }
  const content = body.result?.content ?? []
  const first = content.find(block => block.type === 'text')?.text
  let json: unknown = first
  try {
    json = first ? JSON.parse(first) : undefined
  } catch {
    // plain text
  }
  return { status: response.status, isError: body.result?.isError ?? false, content, json, headers: response.headers }
}

/** Calls one tool as `userId` with `scopes`, past auth (the route test covers auth). */
export async function callTool(d: McpDeps, userId: string, scopes: string[], name: string, args: Record<string, unknown> = {}): Promise<ToolOutcome> {
  const handler = createMcpHandler(() => createMcpServer(d, { userId, scopes }), { legacy: 'reject' })
  return readTool(await handler.fetch(toolRequest(name, args), { authInfo: { token: 't', clientId: 'c', scopes } }))
}
