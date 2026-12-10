import { expect, test } from 'bun:test'
import type { SearchQuery, Style } from '@just-taste/core'
import { memoryDb, schema } from './index.ts'
import { createSearch, searchWords } from './search.ts'

const unit = (i: number) => Array.from({ length: 1024 }, (_, j) => (j === i ? 1 : 0))

async function seeded() {
  const db = await memoryDb()
  const [owner] = await db.insert(schema.user).values({ id: 'u1', name: 'A', email: 'a@x.test' }).returning()
  const base = { kind: 'site' as const, origin: 'agent' as const, platform: 'web' as const, status: 'published' as const }
  await db.insert(schema.item).values([
    {
      ...base,
      kind: 'section',
      id: 'dark',
      title: 'Dark hero',
      tags: { styles: ['dark'], section: 'hero', motion: [], palette: [], fonts: [], keywords: [] },
      embeddingImage: unit(0),
    },
    {
      ...base,
      id: 'near',
      title: 'Near dark',
      tags: { styles: ['dark', 'minimal'], motion: [], palette: [], fonts: [], keywords: [] },
      embeddingImage: unit(0).map((v, j) => (j === 1 ? 0.2 : v)),
    },
    {
      ...base,
      kind: 'section',
      id: 'far',
      title: 'Gradient pricing',
      tags: { styles: ['gradient'], section: 'pricing', motion: [], palette: [], fonts: [], keywords: [] },
      embeddingImage: unit(5),
    },
    { ...base, id: 'draft', title: 'Dark draft', status: 'review' },
    { ...base, id: 'mine', title: 'My dark pin', origin: 'user', platform: 'pinterest', ownerId: owner.id, visibility: 'private', status: 'published' },
  ])
  return { db, search: createSearch(db) }
}

test('the library shows published public items only; mine shows my saves', async () => {
  const { search } = await seeded()
  const library = await search.search({ text: 'dark' }, null)
  expect(library.items.map(item => item.id).sort()).toEqual(['dark', 'near'])
  const mine = await search.search({ scope: 'mine' }, 'u1')
  expect(mine.items.map(item => item.id)).toEqual(['mine'])
  expect(await search.get('mine', null)).toBeNull()
  expect((await search.get('mine', 'u1'))?.title).toBe('My dark pin')
})

test('filters by style and section, and counts facets', async () => {
  const { search } = await seeded()
  expect((await search.search({ styles: ['gradient'] }, null)).items.map(item => item.id)).toEqual(['far'])
  expect((await search.search({ section: 'hero' }, null)).items.map(item => item.id)).toEqual(['dark'])
  expect(await search.facets({}, null)).toEqual({
    styles: { dark: 2, minimal: 1, gradient: 1 },
    sections: { hero: 1, pricing: 1 },
    kinds: { site: 1, section: 2 },
  })
})

test('a style pill counts exactly what choosing it shows, under the other filters', async () => {
  const { search } = await seeded()
  for (const query of [{ kinds: ['site'] }, { kind: 'section' }, { kind: 'section', styles: ['dark'] }] satisfies SearchQuery[]) {
    const { styles } = await search.facets(query, null)
    for (const [style, count] of Object.entries(styles))
      expect([style, (await search.search({ ...query, styles: [style as Style] }, null)).items.length]).toEqual([style, count])
  }
  expect((await search.facets({ kinds: ['site'] }, null)).styles).toEqual({ dark: 1, minimal: 1 })
})

test("similar orders by look, like for like, and leaves out the item's own family", async () => {
  const { db, search } = await seeded()
  const base = { origin: 'agent' as const, platform: 'web' as const, status: 'published' as const }
  await db.insert(schema.item).values([
    { ...base, id: 'other', kind: 'site', title: 'Other dark site', embeddingImage: unit(0).map((v, j) => (j === 2 ? 0.5 : v)) },
    { ...base, id: 'own', kind: 'section', parentId: 'near', title: 'Near hero', embeddingImage: unit(0) },
    { ...base, id: 'cousin', kind: 'section', parentId: 'other', title: 'Other hero', embeddingImage: unit(0) },
  ])
  // A site: other sites only, never its own sections.
  expect((await search.similar('near', null)).map(item => item.id)).toEqual(['other'])
  // A section: other sections, closest first, never its own site.
  expect((await search.similar('own', null)).map(item => item.id)).toEqual(['dark', 'cousin', 'far'])
})

test("someone else's save can't be the look a search orders by", async () => {
  const { db, search } = await seeded()
  await db.insert(schema.item).values({
    id: 'secret',
    kind: 'image',
    origin: 'user',
    platform: 'upload',
    title: 'Private look',
    ownerId: 'u1',
    visibility: 'private',
    status: 'published',
    embeddingImage: unit(5),
  })
  expect(await search.similar('secret', null)).toEqual([])
  expect((await search.search({ likeItemId: 'secret' }, 'u2')).items).toEqual([])
  expect((await search.similar('secret', 'u1')).map(item => item.id)).toEqual(['near'])
})

test('a negative cursor starts at the first page', async () => {
  const { search } = await seeded()
  expect((await search.search({ cursor: '-5' }, null)).items).toHaveLength(3)
})

test('pages with a cursor', async () => {
  const { search } = await seeded()
  const first = await search.search({ limit: 2 }, null)
  expect(first.items).toHaveLength(2)
  const second = await search.search({ limit: 2, cursor: first.nextCursor ?? undefined }, null)
  expect(second.items).toHaveLength(1)
  expect(second.nextCursor).toBeNull()
})

test('several kinds at once', async () => {
  const { db, search } = await seeded()
  await db
    .insert(schema.item)
    .values({ id: 'cut', kind: 'section', origin: 'agent', platform: 'web', status: 'published', title: 'Dark hero cut', parentId: 'dark' })
  const ids = (await search.search({ kinds: ['site'] }, null)).items.map(item => item.id)
  expect(ids).not.toContain('cut')
  expect((await search.search({ kinds: ['section'] }, null)).items.map(item => item.id).sort()).toEqual(['cut', 'dark', 'far'])
})

test('words narrow: the items holding the most of them, closest look first', async () => {
  const { db } = await seeded()
  // Every word looks like the far gradient pricing section, so the look decides the order within a match.
  const search = createSearch(db, async () => unit(5))
  expect((await search.search({ text: 'dark' }, null)).items.map(item => item.id).sort()).toEqual(['dark', 'near'])
  // Both words beat one; "heroes" finds "hero" (a word start), stopwords don't count.
  expect((await search.search({ text: 'the dark heroes' }, null)).items.map(item => item.id)).toEqual(['dark'])
  // No item holds both, so each that holds one, the closest look first.
  expect((await search.search({ text: 'gradient dark' }, null)).items.map(item => item.id)).toEqual(['far', 'dark', 'near'])
})

test('words that match nothing show one page of the closest looks, marked approximate', async () => {
  const { db } = await seeded()
  const page = await createSearch(db, async () => unit(5)).search({ text: 'banana' }, null)
  expect(page).toMatchObject({ approximate: true, nextCursor: null })
  expect(page.items.map(item => item.id)[0]).toBe('far')
  // Without an embedder there is no look to fall back on.
  expect(await createSearch(db).search({ text: 'banana' }, null)).toEqual({ items: [], nextCursor: null })
  expect(searchWords('A dark, serif-headline site')).toEqual(['dark', 'serif', 'headline'])
})

test('asked for several styles, items holding more of them come first', async () => {
  const { db, search } = await seeded()
  // Newest and last by id: without ranking it would lead.
  await db.insert(schema.item).values({
    kind: 'site',
    origin: 'agent',
    platform: 'web',
    status: 'published',
    id: 'zz',
    title: 'Only dark',
    tags: { styles: ['dark'], motion: [], palette: [], fonts: [], keywords: [] },
  })
  const { items } = await search.search({ styles: ['dark', 'minimal'] }, null)
  expect(items.map(item => item.id)).toEqual(['near', 'zz', 'dark'])
})
