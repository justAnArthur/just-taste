import { expect, test } from 'bun:test'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Captured, MediaStore, Motion } from '@just-taste/core'
import { memoryDb, schema } from '@just-taste/db'
import { dhash, normalise } from '@just-taste/ingest'
import { eq } from 'drizzle-orm'
import sharp from 'sharp'
import { languageModel } from './ai.ts'
import { type CurateDeps, curateOne, decide, findDuplicate, MAX_ATTEMPTS, pendingCandidates } from './curate.ts'
import { isSafeKey, localMediaStore, mediaPath } from './media.ts'
import { createSaves } from './saves.ts'
import { limited } from './run.ts'
import { pruneSections, recaptureSite, retireMedia, sitesToRecapture } from './store.ts'

test('media keys can never leave the media folder', () => {
  const root = '/srv/app/.blob'
  expect(mediaPath(root, 'library/abc/image.webp')).toBe('/srv/app/.blob/library/abc/image.webp')
  for (const key of ['../secrets', 'library/../../etc/passwd', '/etc/passwd', 'a//b', 'a/./b', '', 'a\\..\\b', 'a/%2e%2e/b', 'a\u0000b', '..'])
    expect(mediaPath(root, key)).toBeNull()
  expect(isSafeKey('saves/u1/x/0-hero.webp')).toBe(true)
})

test('the local media store writes under its root and answers /media/<key>', async () => {
  const root = await mkdtemp(join(tmpdir(), 'just-taste-media-'))
  try {
    const store = localMediaStore(root)
    expect(await store.put('library/a/image.webp', new Uint8Array([1, 2, 3]), 'image/webp', 'public')).toBe('/media/library/a/image.webp')
    expect((await readdir(root)).sort()).toEqual(['.gitignore', 'library'])
    await expect(store.put('../escape.txt', new Uint8Array([1]), 'text/plain', 'public')).rejects.toThrow('bad media key')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('scores publish, wait for review, or are rejected at the thresholds', () => {
  const thresholds = { publishAt: 8, reviewAt: 6 }
  expect(decide(9.5, thresholds)).toBe('published')
  expect(decide(8, thresholds)).toBe('published')
  expect(decide(7.9, thresholds)).toBe('review')
  expect(decide(6, thresholds)).toBe('review')
  expect(decide(5.9, thresholds)).toBe('rejected')
})

const picture = (background: string, split = false) =>
  sharp({ create: { width: 1440, height: 2000, channels: 3, background } })
    .composite(split ? [{ input: { create: { width: 720, height: 2000, channels: 3, background: '#ffffff' } }, left: 0, top: 0 }] : [])
    .png()
    .toBuffer()

async function capture(url: string, background = '#202020', split = false): Promise<Captured> {
  const bytes = await picture(background, split)
  const image = await normalise(bytes)
  return {
    sourceUrl: url,
    platform: 'web',
    authorHandle: null,
    title: 'Example',
    image,
    mobile: image,
    video: { bytes: new Uint8Array([26, 69, 223, 163]), contentType: 'video/webm' },
    sections: [{ section: 'hero', title: 'Hero', image }],
    hints: { fonts: ['Inter'], palette: ['#202020'] },
    phash: await dhash(bytes),
  }
}

const unit = Array.from({ length: 1024 }, (_, i) => (i === 0 ? 1 : 0))

function fakes(db: CurateDeps['db'], score: number, captures: Record<string, Captured>, motion: Motion[] = []) {
  const stored: string[] = []
  const removed: string[] = []
  const media: MediaStore = {
    put: async key => (stored.push(key), `/media/${key}`),
    remove: async urls => void removed.push(...urls),
  }
  const deps: CurateDeps = {
    db,
    media,
    // Like the real capture: a scroll video only when asked for.
    capture: async (url, options) => (options?.video ? captures[url]! : { ...captures[url]!, video: undefined }),
    triage: async () => ({ real: true, blocked: false, reason: 'a designed site' }),
    judge: { judge: async () => ({ score, reasons: 'crisp type' }) },
    tagger: {
      tag: async () => ({
        title: 'Example',
        description: 'Dark, typographic.',
        tags: { styles: ['dark'], motion, palette: [], fonts: [], keywords: ['grain'] },
      }),
    },
    embedding: { look: async () => unit, text: async () => unit },
  }
  return { deps, stored, removed }
}

test('a site that scores high is published with its sections and media', async () => {
  const db = await memoryDb()
  const { deps, stored } = fakes(db, 8.5, { 'https://a.test/': await capture('https://a.test/') })
  const outcome = await curateOne('https://a.test/', deps)
  expect(outcome).toMatchObject({ status: 'published', score: 8.5 })
  const items = await db.select().from(schema.item)
  const site = items.find(item => item.kind === 'site')!
  expect(site).toMatchObject({ status: 'published', visibility: 'public', origin: 'agent', judgeReasons: 'crisp type' })
  expect(site.publishedAt).toBeInstanceOf(Date)
  // A still site keeps no scroll video.
  expect(site.videoUrl).toBeNull()
  expect(site.mobileImageUrl).toBe(`/media/library/${site.id}/mobile.webp`)
  expect(items.find(item => item.kind === 'section')).toMatchObject({ parentId: site.id, title: 'Example — Hero', tags: { section: 'hero', styles: ['dark'] } })
  expect(stored).toEqual([`library/${site.id}/image.webp`, `library/${site.id}/mobile.webp`, `library/${site.id}/0-hero.webp`])
  const [candidate] = await db.select().from(schema.candidate)
  expect(candidate).toMatchObject({ status: 'captured', itemId: site.id, attempts: 1 })
})

test('a published site whose motion is the point gets its scroll recorded; one waiting for review does not', async () => {
  const db = await memoryDb()
  const published = fakes(db, 8.5, { 'https://m.test/': await capture('https://m.test/') }, ['parallax'])
  const moving = await curateOne('https://m.test/', published.deps)
  const [kept] = await db.select({ videoUrl: schema.item.videoUrl }).from(schema.item).where(eq(schema.item.id, moving.itemId!))
  expect(kept!.videoUrl).toBe(`/media/library/${moving.itemId}/scroll.webm`)
  const other = await memoryDb()
  const review = fakes(other, 7, { 'https://r.test/': await capture('https://r.test/') }, ['parallax'])
  const waiting = await curateOne('https://r.test/', review.deps)
  expect(waiting.status).toBe('review')
  const [none] = await other.select({ videoUrl: schema.item.videoUrl }).from(schema.item).where(eq(schema.item.id, waiting.itemId!))
  expect(none!.videoUrl).toBeNull()
})

test('a middling score waits for review; a low one is rejected and keeps no media', async () => {
  const db = await memoryDb()
  const review = fakes(db, 7, { 'https://b.test/': await capture('https://b.test/', '#2050a0') })
  expect((await curateOne('https://b.test/', review.deps)).status).toBe('review')
  const reject = fakes(db, 3, { 'https://c.test/': await capture('https://c.test/', '#a02050', true) })
  const outcome = await curateOne('https://c.test/', reject.deps)
  expect(outcome.status).toBe('rejected')
  expect(reject.stored).toEqual([])
  const [rejected] = await db.select().from(schema.item).where(eq(schema.item.id, outcome.itemId!))
  expect(rejected).toMatchObject({ status: 'rejected', imageUrl: null, videoUrl: null, embeddingImage: null })
})

test('dedupe: the same site (any path, www or not) or a near-identical picture is skipped', async () => {
  const db = await memoryDb()
  const first = await capture('https://d.test/')
  const { deps } = fakes(db, 9, { 'https://d.test/': first, 'https://mirror.test/': { ...(await capture('https://mirror.test/')), phash: first.phash } })
  const { itemId } = await curateOne('https://d.test/', deps)
  expect(await findDuplicate(db, { url: 'https://www.d.test/pricing' })).toBe(itemId!)
  expect(await findDuplicate(db, { url: 'https://e.test/' })).toBeNull()
  expect(await curateOne('https://www.d.test/', deps)).toMatchObject({ status: 'duplicate', itemId })
  expect(await curateOne('https://mirror.test/', deps)).toMatchObject({ status: 'duplicate', itemId })
  // One bit off is still the same picture; a flipped one isn't.
  const near = (BigInt(`0x${first.phash}`) ^ 1n).toString(16).padStart(16, '0')
  expect(await findDuplicate(db, { phash: near })).toBe(itemId!)
  expect(await findDuplicate(db, { phash: (await capture('https://f.test/', '#202020', true)).phash })).toBeNull()
})

test('a bot check the triage sees is a failed capture, not a rejection', async () => {
  const db = await memoryDb()
  const { deps } = fakes(db, 9, { 'https://h.test/': await capture('https://h.test/') })
  deps.triage = async () => ({ real: false, blocked: true, reason: 'a Cloudflare challenge' })
  await expect(curateOne('https://h.test/', deps)).rejects.toThrow('bot check')
  expect(await db.select().from(schema.item)).toEqual([])
  const [candidate] = await db.select().from(schema.candidate)
  expect(candidate).toMatchObject({ status: 'failed', attempts: 1 })
})

test('a failed capture is recorded on its candidate and rethrown for a retry', async () => {
  const db = await memoryDb()
  const { deps } = fakes(db, 9, {})
  deps.capture = async () => {
    throw new Error('page timed out')
  }
  await expect(curateOne('https://g.test/', deps)).rejects.toThrow('page timed out')
  const [candidate] = await db.select().from(schema.candidate)
  expect(candidate).toMatchObject({ status: 'failed', error: 'page timed out' })
})

test('saves are private, published, owned and never judged', async () => {
  const db = await memoryDb()
  await db.insert(schema.user).values({ id: 'u1', name: 'A', email: 'a@x.test' })
  const { deps, stored } = fakes(db, 0, {})
  const captured = {
    ...(await capture('https://pin.test/1')),
    platform: 'pinterest' as const,
    sections: [],
    video: undefined,
    mobile: undefined,
    authorHandle: 'kent',
  }
  const saves = createSaves({
    db: async () => db,
    ingest: { fromUrl: async () => captured, fromUpload: async () => ({ ...captured, platform: 'upload', sourceUrl: null }) },
    tagger: deps.tagger,
    media: deps.media,
    embedding: deps.embedding,
  })
  const item = await saves.saveUrl('u1', 'https://pin.test/1', '  for the hero  ')
  expect(item).toMatchObject({
    kind: 'image',
    origin: 'user',
    ownerId: 'u1',
    visibility: 'private',
    status: 'published',
    platform: 'pinterest',
    authorHandle: 'kent',
    score: null,
  })
  expect(stored).toEqual([`saves/u1/${item.id}/image.webp`])
  const [row] = await db.select().from(schema.item).where(eq(schema.item.id, item.id))
  expect(row!.note).toBe('for the hero')
  expect((await saves.saveUpload('u1', new Uint8Array(), 'x.png')).platform).toBe('upload')
})

/** Two gradients: one rising left to right, one falling, so their dHashes are far apart. */
const gradient = (width: number, height: number, rising: boolean) => {
  const pixels = Buffer.alloc(width * height * 3)
  for (let i = 0; i < width * height; i++) {
    const x = i % width
    pixels.fill(Math.round(((rising ? x : width - 1 - x) / width) * 255), i * 3, i * 3 + 3)
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .webp({ lossless: true })
    .toBuffer()
}

test('pruning removes stored sections that are strips, blank, or copies of the first screen, and keeps the rest', async () => {
  const db = await memoryDb()
  const files: Record<string, Uint8Array> = {
    '/media/site.webp': new Uint8Array(await gradient(1440, 2000, true)),
    '/media/nav.webp': new Uint8Array(await gradient(1440, 64, false)),
    '/media/hero.webp': new Uint8Array(await gradient(1440, 900, true)),
    '/media/blank.webp': new Uint8Array(
      await sharp({ create: { width: 1440, height: 600, channels: 3, background: '#ffffff' } })
        .webp()
        .toBuffer(),
    ),
    '/media/pricing.webp': new Uint8Array(await gradient(1440, 700, false)),
  }
  const base = { origin: 'agent' as const, platform: 'web' as const, status: 'published' as const }
  await db.insert(schema.item).values({ ...base, id: 'site', kind: 'site', title: 'Site', imageUrl: '/media/site.webp', width: 1440, height: 2000 })
  const sections = [
    ['nav', 'Navigation', 64],
    ['hero', 'Hero', 900],
    ['blank', 'Questions', 600],
    ['pricing', 'Pricing', 700],
  ] as const
  for (const [id, title, height] of sections)
    await db.insert(schema.item).values({ ...base, id, kind: 'section', title, parentId: 'site', imageUrl: `/media/${id}.webp`, width: 1440, height })

  const removed = await pruneSections(db, async url => files[url]!)
  expect(removed.map(({ id, reason }) => [id, reason]).sort()).toEqual([
    ['blank', 'blank'],
    ['hero', 'a duplicate of the page or another section'],
    ['nav', 'a thin strip'],
  ])
  const left = await db.select({ id: schema.item.id }).from(schema.item).where(eq(schema.item.parentId, 'site'))
  expect(left.map(row => row.id)).toEqual(['pricing'])
})

test("recapture puts new pictures and sections in place and keeps the site, its likes and its sections' ids", async () => {
  const db = await memoryDb()
  const { deps, removed } = fakes(db, 8.5, { 'https://a.test/': await capture('https://a.test/') })
  const site = await curateOne('https://a.test/', deps)
  const [hero] = await db.select({ id: schema.item.id, imageUrl: schema.item.imageUrl }).from(schema.item).where(eq(schema.item.parentId, site.itemId!))
  const [before] = await db.select({ imageUrl: schema.item.imageUrl }).from(schema.item).where(eq(schema.item.id, site.itemId!))
  const again = await capture('https://a.test/', '#f0f0f0')
  again.sections = [...again.sections!, { section: 'footer', title: 'Footer', image: again.image }]

  expect(await sitesToRecapture(db)).toEqual([{ id: site.itemId!, url: 'https://a.test/', video: false }])
  const retired = retireMedia(deps.media, 0)
  await retired.retire(await recaptureSite(db, deps.media, site.itemId!, again, deps.embedding))
  await retired.drain()

  const [after] = await db.select().from(schema.item).where(eq(schema.item.id, site.itemId!))
  expect(after).toMatchObject({ status: 'published', score: 8.5, title: 'Example', phash: again.phash })
  expect(after!.imageUrl).not.toBe(before!.imageUrl)
  const sections = await db
    .select({ id: schema.item.id, tags: schema.item.tags, status: schema.item.status })
    .from(schema.item)
    .where(eq(schema.item.parentId, site.itemId!))
  expect(sections.map(section => [section.tags.section, section.status]).sort()).toEqual([
    ['footer', 'published'],
    ['hero', 'published'],
  ])
  expect(sections.find(section => section.tags.section === 'hero')!.id).toBe(hero!.id)
  expect(removed).toContain(before!.imageUrl!)
  expect(removed).toContain(hero!.imageUrl!)
})

test('a recapture without the scroll video the site had keeps the old capture', async () => {
  const db = await memoryDb()
  const { deps } = fakes(db, 8.5, { 'https://a.test/': await capture('https://a.test/') }, ['canvas'])
  const site = await curateOne('https://a.test/', deps)
  const [before] = await db.select({ imageUrl: schema.item.imageUrl }).from(schema.item).where(eq(schema.item.id, site.itemId!))
  const again = { ...(await capture('https://a.test/', '#f0f0f0')), video: undefined }
  await expect(recaptureSite(db, deps.media, site.itemId!, again, deps.embedding)).rejects.toThrow('no scroll video')
  const [after] = await db.select({ imageUrl: schema.item.imageUrl }).from(schema.item).where(eq(schema.item.id, site.itemId!))
  expect(after!.imageUrl).toBe(before!.imageUrl)
  expect(await sitesToRecapture(db, { withoutVideo: true })).toEqual([])
})

test('failed candidates come back after the pending ones until their attempts run out', async () => {
  const db = await memoryDb()
  await db.insert(schema.candidate).values([
    { url: 'https://failed.example/', normalized: 'failed.example', discoveredFrom: 'seed', status: 'failed', attempts: 3 },
    { url: 'https://spent.example/', normalized: 'spent.example', discoveredFrom: 'seed', status: 'failed', attempts: MAX_ATTEMPTS },
    { url: 'https://new.example/', normalized: 'new.example', discoveredFrom: 'seed' },
    { url: 'https://done.example/', normalized: 'done.example', discoveredFrom: 'seed', status: 'captured' },
  ])
  expect((await pendingCandidates(db, 10)).map(candidate => candidate.url)).toEqual(['https://new.example/', 'https://failed.example/'])
})

test('zai: models go to Z.ai and need its key; other ids go to the gateway as they are', () => {
  const saved = process.env.ZAI_API_KEY
  try {
    expect(languageModel('anthropic/claude-sonnet-5.5')).toBe('anthropic/claude-sonnet-5.5')
    delete process.env.ZAI_API_KEY
    expect(() => languageModel('zai:glm-5.4')).toThrow('ZAI_API_KEY')
    process.env.ZAI_API_KEY = 'test-key'
    expect(languageModel('zai:glm-5.4')).toMatchObject({ modelId: 'glm-5.4', provider: 'zai.chat' })
  } finally {
    if (saved === undefined) delete process.env.ZAI_API_KEY
    else process.env.ZAI_API_KEY = saved
  }
})

test('limited runs at most n calls at once and keeps every result', async () => {
  let running = 0
  let most = 0
  const task = limited(2, async (n: number) => {
    most = Math.max(most, ++running)
    await new Promise(resolve => setTimeout(resolve, 10))
    running--
    return n * 2
  })
  expect(await Promise.all([1, 2, 3, 4, 5].map(n => task(n)))).toEqual([2, 4, 6, 8, 10])
  expect(most).toBe(2)
})
