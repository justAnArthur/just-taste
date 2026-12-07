// The just-taste MCP tools: search the library and your saves, look at designs, save new ones.
import { KINDS, PLATFORMS, type Saves, type SearchService, SECTIONS, STYLES } from '@just-taste/core'
import type { Db } from '@just-taste/db'
import { type CallToolResult, McpServer, requireScopes } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { getCollection, listCollections } from './collections.ts'
import { absolute, compact, fetchImage, full } from './present.ts'
import { issueUploadToken, UPLOAD_TTL_SECONDS } from './upload-token.ts'

export const READ = 'designs:read'
export const WRITE = 'designs:write'

export interface McpDeps {
  database: Db
  search: SearchService
  saves: Saves
  /** This app's origin: resolves `/media/…` paths and builds upload links. */
  origin: string
  /** Signs upload links (the auth secret). */
  secret: string
  fetch?: typeof fetch
}

/** Who is calling: the user the access token was issued to, and what it was granted. */
export interface McpViewer {
  userId: string
  scopes: readonly string[]
}

const text = (value: unknown): CallToolResult => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] })
const failure = (message: string): CallToolResult => ({ content: [{ type: 'text', text: message }], isError: true })
const shell = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`
const notFound = (id: string) => failure(`No design ${id} that you can see. Use an id from search_designs.`)

/** The token's scopes are also checked here, so a server built without auth info still can't overreach. */
function allowed(viewer: McpViewer, scope: string): CallToolResult | null {
  return viewer.scopes.includes(scope) ? null : failure(`This connection was not granted ${scope}. Reconnect the just-taste server and allow it.`)
}

/** Saving lives in the pipeline; until it's deployed its error says "not implemented". */
function saveFailure(error: unknown): CallToolResult {
  const message = error instanceof Error ? error.message : String(error)
  if (/not implemented/i.test(message)) return failure('Saving is not available on this server yet. Keep the link and try again later.')
  return failure(`Could not save it: ${message}`)
}

const searchInput = z.object({
  query: z.string().max(300).optional().describe('Words for the look or content: "dark editorial hero with serif headline", "bento grid features".'),
  kind: z.enum(KINDS).optional().describe('site = a whole page, section = one part of a page, interaction = motion, image = a saved picture.'),
  styles: z.array(z.enum(STYLES)).max(5).optional().describe('Match any of these styles.'),
  section: z.enum(SECTIONS).optional().describe('Only this kind of section (hero, pricing, footer…).'),
  platform: z.enum(PLATFORMS).optional(),
  scope: z.enum(['library', 'mine', 'all']).default('library').describe('library = the curated public library, mine = your saves, all = both.'),
  limit: z.number().int().min(1).max(30).default(12),
  cursor: z.string().optional().describe('nextCursor from a previous page.'),
})

export function registerTools(server: McpServer, deps: McpDeps, viewer: McpViewer): void {
  const { database, search, saves, origin } = deps
  const read = { scopeChallenge: requireScopes(READ), annotations: { readOnlyHint: true, openWorldHint: false } }
  const write = { scopeChallenge: requireScopes(WRITE) }

  server.registerTool(
    'search_designs',
    {
      title: 'Search designs',
      description:
        'Find design references in the just-taste library (curated websites, page sections, interactions) and in your own saves. Use it before designing or restyling a page, section or UI, whenever you need inspiration or the user says "make it look like…". Run 2–4 searches from different angles (style, section, words) and then look at the best hits with view_design; never choose from titles alone.',
      inputSchema: searchInput,
      ...read,
    },
    async input => {
      const denied = allowed(viewer, READ)
      if (denied) return denied
      const page = await search.search({ ...input, text: input.query }, viewer.userId)
      return text({ results: page.items.map(item => compact(item, origin)), nextCursor: page.nextCursor })
    },
  )

  server.registerTool(
    'similar_designs',
    {
      title: 'Similar designs',
      description: 'Designs that look like a given one (by image embedding). Use it once you found a reference you like and want more in the same vein.',
      inputSchema: z.object({ id: z.string(), limit: z.number().int().min(1).max(30).default(8) }),
      ...read,
    },
    async ({ id, limit }) => {
      const denied = allowed(viewer, READ)
      if (denied) return denied
      if (!(await search.get(id, viewer.userId))) return notFound(id)
      const items = await search.similar(id, viewer.userId, limit)
      return text({ results: items.map(item => compact(item, origin)) })
    },
  )

  server.registerTool(
    'get_design',
    {
      title: 'Get a design',
      description:
        'Full metadata of one design: palette (hex), fonts, styles, motion, framework, source and its sections. Use it after view_design when you write the art direction and need exact colours and type.',
      inputSchema: z.object({ id: z.string() }),
      ...read,
    },
    async ({ id }) => {
      const denied = allowed(viewer, READ)
      if (denied) return denied
      const item = await search.get(id, viewer.userId)
      if (!item) return notFound(id)
      const sections = item.kind === 'site' ? await search.sectionsOf(id, viewer.userId) : []
      return text(full(item, sections, origin))
    },
  )

  server.registerTool(
    'view_design',
    {
      title: 'View a design',
      description:
        'Shows the design itself as an image, so you can judge it with your own eyes. Use it on the 3–6 most promising search results before deciding anything; titles and tags are not enough.',
      inputSchema: z.object({ id: z.string(), variant: z.enum(['desktop', 'mobile']).default('desktop') }),
      ...read,
    },
    async ({ id, variant }) => {
      const denied = allowed(viewer, READ)
      if (denied) return denied
      const item = await search.get(id, viewer.userId)
      if (!item) return notFound(id)
      // A site's phone layout when asked for and captured; otherwise the main picture, and the caption says so.
      const mobile = variant === 'mobile' ? absolute(item.mobileImageUrl, origin) : null
      const url = mobile ?? absolute(item.imageUrl, origin)
      if (!url) return failure(`${item.title} has no image yet.`)
      const image = await fetchImage(url, deps.fetch)
      if (!image.ok) return text(`${item.title}: ${image.reason}. Open it at ${url}.`)
      const fallback = variant === 'mobile' && !mobile ? ' — no mobile capture, showing desktop' : ''
      const caption = `${item.title} (${item.kind}${item.tags.section ? `, ${item.tags.section}` : ''})${mobile ? ', phone layout' : fallback}. ${url}`
      return {
        content: [
          { type: 'image', data: image.data, mimeType: image.mimeType },
          { type: 'text', text: caption },
        ],
      }
    },
  )

  server.registerTool(
    'page_sections',
    {
      title: 'Page sections',
      description:
        'The sections cut from a site (hero, features, pricing, footer…), each with its own id to view. Use it to study how one site builds its page, or to pull a single section as a reference.',
      inputSchema: z.object({ id: z.string().describe('A site id, or a section id to list its siblings.') }),
      ...read,
    },
    async ({ id }) => {
      const denied = allowed(viewer, READ)
      if (denied) return denied
      const item = await search.get(id, viewer.userId)
      if (!item) return notFound(id)
      const siteId = item.kind === 'site' ? item.id : item.parentId
      if (!siteId) return text({ site: id, sections: [] })
      const sections = await search.sectionsOf(siteId, viewer.userId)
      return text({ site: siteId, sections: sections.map(section => compact(section, origin)) })
    },
  )

  server.registerTool(
    'list_collections',
    {
      title: 'Your collections',
      description: "The user's own collections of designs (moodboards). Use it when the user refers to a collection by name or asks to work from their boards.",
      inputSchema: z.object({}),
      ...read,
    },
    async () => {
      const denied = allowed(viewer, READ)
      if (denied) return denied
      return text({ collections: await listCollections(database, viewer.userId) })
    },
  )

  server.registerTool(
    'get_collection',
    {
      title: 'Get a collection',
      description: 'The designs in one collection. Use it after list_collections to work from a board the user put together.',
      inputSchema: z.object({ id: z.string() }),
      ...read,
    },
    async ({ id }) => {
      const denied = allowed(viewer, READ)
      if (denied) return denied
      const found = await getCollection(database, viewer.userId, id)
      if (!found) return failure(`No collection ${id} that you can see. Use an id from list_collections.`)
      return text({ ...found, items: found.items.map(item => compact(item, origin)) })
    },
  )

  server.registerTool(
    'save_design',
    {
      title: 'Save a design',
      description:
        "Saves a URL (a website, an X post, a Pinterest pin, a Dribbble shot…) to the user's private just-taste saves, where it gets tagged and becomes searchable. Use it when the user asks to save something, or offer it for a good find.",
      inputSchema: z.object({ url: z.url(), note: z.string().max(500).optional().describe('Why it is worth keeping.') }),
      ...write,
    },
    async ({ url, note }) => {
      const denied = allowed(viewer, WRITE)
      if (denied) return denied
      try {
        const item = await saves.saveUrl(viewer.userId, url, note)
        return text({ saved: compact(item, origin) })
      } catch (error) {
        return saveFailure(error)
      }
    },
  )

  server.registerTool(
    'upload_image',
    {
      title: 'Upload a screenshot',
      description:
        "Gives a one-time upload link (valid 10 minutes) for a local image file, such as a screenshot, to save it to the user's private saves. Use it when the user wants to save a picture from disk; then run the returned curl command.",
      inputSchema: z.object({
        filename: z.string().min(1).max(200).describe('The file name, with its extension: "hero.png".'),
        note: z.string().max(500).optional(),
      }),
      ...write,
    },
    async ({ filename, note }) => {
      const denied = allowed(viewer, WRITE)
      if (denied) return denied
      const { token } = await issueUploadToken(database, deps.secret, { userId: viewer.userId, filename, note })
      const uploadUrl = `${origin}/api/mcp/upload/${token}`
      return text({
        uploadUrl,
        expiresInSeconds: UPLOAD_TTL_SECONDS,
        curl: `curl -sS -X PUT --data-binary @${shell(filename)} ${shell(uploadUrl)}`,
        how: 'Run the curl command from the folder that holds the file (or replace the path after @). The link works once.',
      })
    },
  )
}

export const INSTRUCTIONS =
  "just-taste is a library of good website designs, cut into sections, plus the user's private saves. Before designing a page or section, search it (search_designs), look at the best hits (view_design), and base the art direction on what you saw, citing ids. Offer save_design for good finds."

/** A fresh server for one request, bound to its viewer. */
export function createMcpServer(deps: McpDeps, viewer: McpViewer): McpServer {
  const server = new McpServer({ name: 'just-taste', version: '0.1.0' }, { instructions: INSTRUCTIONS })
  registerTools(server, deps, viewer)
  return server
}
