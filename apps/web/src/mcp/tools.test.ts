import { expect, test } from 'bun:test'
import type { Item } from '@just-taste/core'
import { callTool, deps, fakeSaves, ORIGIN, PNG, seeded } from './test-kit.ts'
import { READ, WRITE } from './tools.ts'

const ids = (json: unknown) => (json as { results: { id: string }[] }).results.map(result => result.id).sort()
const BOTH = [READ, WRITE]

test('search finds the library for anyone, and a private save only for its owner', async () => {
  const d = deps(await seeded())
  expect(ids((await callTool(d, 'bob', [READ], 'search_designs', { query: 'serif' })).json)).toEqual(['hero', 'site'])
  expect(ids((await callTool(d, 'bob', [READ], 'search_designs', { query: 'serif', scope: 'all' })).json)).toEqual(['hero', 'site'])
  expect(ids((await callTool(d, 'bob', [READ], 'search_designs', { scope: 'mine' })).json)).toEqual([])
  expect(ids((await callTool(d, 'alice', [READ], 'search_designs', { query: 'serif', scope: 'all' })).json)).toEqual(['hero', 'secret', 'site'])
  expect(ids((await callTool(d, 'alice', [READ], 'search_designs', { section: 'hero' })).json)).toEqual(['hero'])
})

test('results are compact, with absolute image URLs', async () => {
  const d = deps(await seeded())
  const { json } = await callTool(d, 'bob', [READ], 'search_designs', { styles: ['light'] })
  expect((json as { results: unknown[] }).results).toEqual([
    {
      id: 'site',
      title: 'Quiet serif studio',
      kind: 'site',
      tags: 'editorial, light · serif headline',
      source: 'https://studio.example',
      image: `${ORIGIN}/media/site.png`,
      mine: false,
    },
  ])
})

test('another user cannot get, view, list sections of or find similar to a private save', async () => {
  const d = deps(await seeded())
  for (const tool of ['get_design', 'view_design', 'page_sections', 'similar_designs']) {
    const outcome = await callTool(d, 'bob', [READ], tool, { id: 'secret' })
    expect(outcome.isError).toBe(true)
    expect(JSON.stringify(outcome.content)).not.toContain('Alice serif pin')
  }
  expect((await callTool(d, 'bob', [READ], 'get_design', { id: 'draft' })).isError).toBe(true)
  expect((await callTool(d, 'alice', [READ], 'get_design', { id: 'secret' })).json).toMatchObject({ title: 'Alice serif pin', mine: true })
})

test('get_design returns palette, fonts and the sections', async () => {
  const d = deps(await seeded())
  const { json } = await callTool(d, 'bob', [READ], 'get_design', { id: 'site' })
  expect(json).toMatchObject({ palette: ['#f4f1ea', '#1a1a1a'], fonts: ['GT Sectra'], sections: [{ id: 'hero', title: 'Serif hero', section: 'hero' }] })
  expect((await callTool(d, 'bob', [READ], 'page_sections', { id: 'hero' })).json).toMatchObject({ site: 'site', sections: [{ id: 'hero' }] })
})

test('view_design returns image content the model can see', async () => {
  const d = deps(await seeded())
  const outcome = await callTool(d, 'bob', [READ], 'view_design', { id: 'site' })
  expect(outcome.content[0]).toEqual({ type: 'image', data: Buffer.from(PNG).toString('base64'), mimeType: 'image/png' })
  expect(outcome.content[1]?.text).toContain(`${ORIGIN}/media/site.png`)
})

test('view_design shows the phone layout when asked, and says so when there is none', async () => {
  const d = deps(await seeded())
  const fetched: string[] = []
  const recording = (async (url: string) => {
    fetched.push(String(url))
    return new Response(PNG, { headers: { 'content-type': 'image/png' } })
  }) as unknown as typeof fetch
  const mobile = await callTool({ ...d, fetch: recording }, 'bob', [READ], 'view_design', { id: 'site', variant: 'mobile' })
  expect(fetched).toEqual([`${ORIGIN}/media/site-mobile.png`])
  expect(mobile.content[1]?.text).toContain('phone layout')
  const none = await callTool(d, 'bob', [READ], 'view_design', { id: 'hero', variant: 'mobile' })
  expect(none.content[1]?.text).toContain('no mobile capture, showing desktop')
  expect((await callTool(d, 'bob', [READ], 'get_design', { id: 'site' })).json).toMatchObject({ mobileImage: `${ORIGIN}/media/site-mobile.png` })
})

test('collections: only the owner lists theirs, and items keep their visibility', async () => {
  const d = deps(await seeded())
  expect((await callTool(d, 'alice', [READ], 'list_collections')).json).toEqual({
    collections: [{ id: 'board', name: 'Serif board', visibility: 'private', items: 2 }],
  })
  expect((await callTool(d, 'bob', [READ], 'list_collections')).json).toEqual({ collections: [] })
  expect((await callTool(d, 'bob', [READ], 'get_collection', { id: 'board' })).isError).toBe(true)
  const board = (await callTool(d, 'alice', [READ], 'get_collection', { id: 'board' })).json as { items: { id: string }[] }
  expect(board.items.map(item => item.id)).toEqual(['site', 'secret'])
})

test('each tool needs its scope: read tools designs:read, save tools designs:write', async () => {
  const d = deps(await seeded())
  const noRead = await callTool(d, 'bob', [WRITE], 'search_designs', {})
  expect(noRead.status).toBe(403)
  expect(noRead.headers.get('www-authenticate')).toContain('scope="designs:read"')
  const noWrite = await callTool(d, 'bob', [READ], 'save_design', { url: 'https://x.test' })
  expect(noWrite.status).toBe(403)
  expect(noWrite.headers.get('www-authenticate')).toContain('scope="designs:write"')
  expect((await callTool(d, 'bob', [READ], 'upload_image', { filename: 'a.png' })).status).toBe(403)
})

test('save_design hands the URL to Saves, and says so kindly while Saves is not built', async () => {
  const database = await seeded()
  const pending = await callTool(deps(database), 'bob', BOTH, 'save_design', { url: 'https://x.test/post/1' })
  expect(pending.isError).toBe(true)
  expect(pending.content[0]?.text).toContain('not available on this server yet')

  const calls: unknown[] = []
  const saves = fakeSaves({
    saveUrl: async (userId, url, note) => {
      calls.push({ userId, url, note })
      return {
        id: 'new',
        kind: 'site',
        title: 'Saved',
        ownerId: userId,
        tags: { styles: [], motion: [], palette: [], fonts: [], keywords: [] },
      } as unknown as Item
    },
  })
  const saved = await callTool(deps(database, saves), 'bob', BOTH, 'save_design', { url: 'https://x.test/post/1', note: 'nice grid' })
  expect(saved.json).toMatchObject({ saved: { id: 'new', mine: true } })
  expect(calls).toEqual([{ userId: 'bob', url: 'https://x.test/post/1', note: 'nice grid' }])
})

test('upload_image returns a one-time link on this app and a curl command', async () => {
  const d = deps(await seeded())
  const { json } = await callTool(d, 'bob', BOTH, 'upload_image', { filename: "bob's hero.png" })
  const { uploadUrl, curl } = json as { uploadUrl: string; curl: string }
  expect(uploadUrl).toStartWith(`${ORIGIN}/api/mcp/upload/`)
  expect(curl).toBe(`curl -sS -X PUT --data-binary @'bob'\\''s hero.png' '${uploadUrl}'`)
})
