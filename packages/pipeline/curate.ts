// Curating one candidate: capture → dedupe → triage → judge → (tag, embed, publish or queue for review) or reject.
import { type Captured, env, type Item, type Judge, keepsVideo, type MediaStore, type Tagger } from '@just-taste/core'
import { type Db, itemColumns, db as openDb, schema, toItem } from '@just-taste/db'
import { CaptureBlocked, captureWeb, NotAPage, RobotsDisallowed } from '@just-taste/ingest'
import { and, desc, eq, inArray, isNotNull, lt, or, sql } from 'drizzle-orm'
import { judge, tagger, triage, type Triage } from './ai.ts'
import { defaultRubric } from './data/index.ts'
import { normalizeUrl } from './discover.ts'
import { mediaStore } from './media.ts'
import { type Embedding, modelEmbedding, persist, persistRejected } from './store.ts'

/** Pages this close (in dHash bits) are the same page. */
export const PHASH_DISTANCE = 6

export type Decision = 'published' | 'review' | 'rejected'

export function decide(
  score: number,
  thresholds: { publishAt: number; reviewAt: number } = { publishAt: env().JUDGE_PUBLISH_AT, reviewAt: env().JUDGE_REVIEW_AT },
): Decision {
  if (score >= thresholds.publishAt) return 'published'
  if (score >= thresholds.reviewAt) return 'review'
  return 'rejected'
}

/** The host of a URL without www, as Postgres sees it in a stored source URL. */
const hostSql = sql`regexp_replace(lower(substring(${schema.item.sourceUrl} from '^[a-zA-Z]+://([^/:?#]+)')), '^www\\.', '')`

/** An agent item already in the library (in any status) for the same site, or with a near-identical picture. */
export async function findDuplicate(db: Db, { url, phash }: { url?: string; phash?: string }): Promise<string | null> {
  const base = and(eq(schema.item.origin, 'agent'), inArray(schema.item.kind, ['site', 'image']))
  if (url) {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '')
    const [same] = await db
      .select({ id: schema.item.id })
      .from(schema.item)
      .where(and(base, sql`${hostSql} = ${host}`))
      .limit(1)
    if (same) return same.id
  }
  if (phash && /^[0-9a-f]{16}$/.test(phash)) {
    const [near] = await db
      .select({ id: schema.item.id })
      .from(schema.item)
      .where(and(base, isNotNull(schema.item.phash), sql`bit_count(('x' || ${schema.item.phash})::bit(64) # ('x' || ${phash})::bit(64)) <= ${PHASH_DISTANCE}`))
      .limit(1)
    if (near) return near.id
  }
  return null
}

/** The rubric in force: the newest row, else the default. */
export async function currentRubric(db: Db): Promise<string> {
  const [row] = await db.select({ body: schema.rubric.body }).from(schema.rubric).orderBy(desc(schema.rubric.version)).limit(1)
  return row?.body ?? defaultRubric()
}

/** The admins' latest likes (1) or dislikes (-1): the judge's taste examples. */
export async function adminReactions(db: Db, value: 1 | -1, limit = 6, admins = env().ADMIN_EMAILS): Promise<Item[]> {
  const emails = admins
    .split(',')
    .map(email => email.trim().toLowerCase())
    .filter(Boolean)
  if (!emails.length) return []
  const rows = await db
    .select({ item: itemColumns })
    .from(schema.reaction)
    .innerJoin(schema.item, eq(schema.item.id, schema.reaction.itemId))
    .innerJoin(schema.user, eq(schema.user.id, schema.reaction.userId))
    .where(and(eq(schema.reaction.value, value), inArray(sql`lower(${schema.user.email})`, emails)))
    .orderBy(desc(schema.reaction.createdAt))
    .limit(limit)
  return rows.map(row => toItem(row.item))
}

/** What the admins saved themselves: their own taste, so the judge sees it next to what they liked. */
export async function adminSaves(db: Db, limit = 6, admins = env().ADMIN_EMAILS): Promise<Item[]> {
  const emails = admins
    .split(',')
    .map(email => email.trim().toLowerCase())
    .filter(Boolean)
  if (!emails.length) return []
  const rows = await db
    .select({ item: itemColumns })
    .from(schema.item)
    .innerJoin(schema.user, eq(schema.user.id, schema.item.ownerId))
    .where(and(eq(schema.item.origin, 'user'), inArray(sql`lower(${schema.user.email})`, emails), inArray(schema.item.kind, ['site', 'image'])))
    .orderBy(desc(schema.item.createdAt))
    .limit(limit)
  return rows.map(row => toItem(row.item))
}

export interface CurateDeps {
  db: Db
  media: MediaStore
  /** Captures a page; a scroll video only when asked for (it is kept for few sites, so it is recorded after judging). */
  capture(url: string, options?: { video?: boolean }): Promise<Captured>
  triage(captured: Captured): Promise<Triage>
  judge: Judge
  tagger: Tagger
  embedding: Embedding
}

export async function defaultDeps(): Promise<CurateDeps> {
  return {
    db: await openDb(),
    media: mediaStore(),
    capture: (url, options) => captureWeb(url, { video: options?.video ?? false }),
    triage,
    judge,
    tagger,
    embedding: modelEmbedding,
  }
}

export interface Outcome {
  url: string
  status: Decision | 'duplicate' | 'skipped' | 'failed'
  itemId?: string
  score?: number
  reason?: string
}

async function settleCandidate(db: Db, url: string, fields: Partial<typeof schema.candidate.$inferInsert>) {
  await db
    .insert(schema.candidate)
    .values({ url, normalized: normalizeUrl(url), discoveredFrom: 'manual', attempts: 1, ...fields })
    .onConflictDoUpdate({ target: schema.candidate.normalized, set: { ...fields, attempts: sql`${schema.candidate.attempts} + 1` } })
}

/** Curates one URL (a candidate's, or one given by hand) and records the outcome on its candidate row. Throws only on failures worth retrying. */
export async function curateOne(url: string, deps?: CurateDeps): Promise<Outcome> {
  const d = deps ?? (await defaultDeps())
  const { db } = d
  try {
    const known = await findDuplicate(db, { url })
    if (known) {
      await settleCandidate(db, url, { status: 'skipped', itemId: known, error: 'site already in the library' })
      return { url, status: 'duplicate', itemId: known, reason: 'site already in the library' }
    }

    const captured = await d.capture(url)
    const twin = await findDuplicate(db, { phash: captured.phash })
    if (twin) {
      await settleCandidate(db, url, { status: 'skipped', itemId: twin, error: 'looks the same as an item in the library' })
      return { url, status: 'duplicate', itemId: twin, reason: 'looks the same as an item in the library' }
    }

    const agent = { origin: 'agent' as const, ownerId: null, visibility: 'public' as const }
    const first = await d.triage(captured)
    if (first.blocked) throw new CaptureBlocked(`${url} showed a bot check: ${first.reason}`)
    if (!first.real) {
      const item = await persistRejected(db, captured, { ...agent, status: 'rejected', score: 0, judgeReasons: `triage: ${first.reason}` })
      await settleCandidate(db, url, { status: 'captured', itemId: item.id, error: null })
      return { url, status: 'rejected', itemId: item.id, score: 0, reason: first.reason }
    }

    const [rubric, reacted, saved, disliked] = await Promise.all([currentRubric(db), adminReactions(db, 1), adminSaves(db), adminReactions(db, -1)])
    // Likes and own saves in turns, so both kinds of taste reach the judge's few examples.
    const liked = reacted
      .flatMap((item, i) => (saved[i] ? [item, saved[i]] : [item]))
      .concat(saved.slice(reacted.length))
      .slice(0, 8)
    const verdict = await d.judge.judge(captured, { rubric, liked, disliked })
    const status = decide(verdict.score)
    const placement = { ...agent, status, score: verdict.score, judgeReasons: verdict.reasons }
    let item: Item
    if (status === 'rejected') item = await persistRejected(db, captured, placement)
    else {
      const tagged = await d.tagger.tag(captured)
      // Motion is the point of this site: record its scroll now that it is known to be kept.
      if (keepsVideo({ status, tags: tagged.tags }) && !captured.video) captured.video = (await d.capture(url, { video: true })).video
      item = await persist(db, d.media, captured, tagged, placement, d.embedding)
    }
    await settleCandidate(db, url, { status: 'captured', itemId: item.id, error: null })
    return { url, status, itemId: item.id, score: verdict.score, reason: verdict.reasons }
  } catch (error) {
    const message = (error as Error).message.slice(0, 1_000)
    if (error instanceof RobotsDisallowed || error instanceof NotAPage) {
      await settleCandidate(db, url, { status: 'skipped', error: message })
      return { url, status: 'skipped', reason: message }
    }
    await settleCandidate(db, url, { status: 'failed', error: message })
    throw error
  }
}

/** A run spends up to three attempts on a failing candidate; it gets one more day's run before it is given up. */
export const MAX_ATTEMPTS = 6

/** The next candidates to curate: pending ones, oldest first, then failed ones that still have attempts left. */
export async function pendingCandidates(db: Db, limit: number): Promise<{ id: string; url: string }[]> {
  const { status, attempts, createdAt } = schema.candidate
  return db
    .select({ id: schema.candidate.id, url: schema.candidate.url })
    .from(schema.candidate)
    .where(or(eq(status, 'pending'), and(eq(status, 'failed'), lt(attempts, MAX_ATTEMPTS))))
    .orderBy(sql`${status} = 'failed'`, createdAt)
    .limit(limit)
}
