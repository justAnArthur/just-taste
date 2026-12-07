// Short-lived, single-use upload links for `upload_image`: an HMAC-signed claim, burnt in the verification table on first use.
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { type Db, schema } from '@just-taste/db'
import { and, eq, gt } from 'drizzle-orm'

export const UPLOAD_TTL_SECONDS = 10 * 60
const IDENTIFIER = 'mcp-upload'

export interface UploadClaim {
  userId: string
  filename: string
  note?: string
  /** The nonce: also the verification row's id. */
  id: string
  /** Seconds since the epoch. */
  expiresAt: number
}

const sign = (body: string, secret: string) => createHmac('sha256', secret).update(`${IDENTIFIER}.${body}`).digest('base64url')

/** Signs a claim and records its nonce, so the link works once. */
export async function issueUploadToken(
  database: Db,
  secret: string,
  input: { userId: string; filename: string; note?: string },
  now = Date.now(),
): Promise<{ token: string; claim: UploadClaim }> {
  const claim: UploadClaim = { ...input, id: randomUUID(), expiresAt: Math.floor(now / 1000) + UPLOAD_TTL_SECONDS }
  await database.insert(schema.verification).values({ id: claim.id, identifier: IDENTIFIER, value: claim.userId, expiresAt: new Date(claim.expiresAt * 1000) })
  const body = Buffer.from(JSON.stringify(claim)).toString('base64url')
  return { token: `${body}.${sign(body, secret)}`, claim }
}

/** The claim when the signature holds and it hasn't expired; doesn't burn it. */
export function verifyUploadToken(token: string, secret: string, now = Date.now()): UploadClaim | null {
  const [body, signature, extra] = token.split('.')
  if (!body || !signature || extra !== undefined) return null
  const expected = Buffer.from(sign(body, secret))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  let claim: UploadClaim
  try {
    claim = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as UploadClaim
  } catch {
    return null
  }
  if (typeof claim.userId !== 'string' || typeof claim.id !== 'string' || typeof claim.expiresAt !== 'number') return null
  return claim.expiresAt * 1000 > now ? claim : null
}

/** Verifies and burns the token: the delete is the single-use check, so two racing uploads can't both pass. */
export async function consumeUploadToken(database: Db, token: string, secret: string, now = Date.now()): Promise<UploadClaim | null> {
  const claim = verifyUploadToken(token, secret, now)
  if (!claim) return null
  const burnt = await database
    .delete(schema.verification)
    .where(
      and(
        eq(schema.verification.id, claim.id),
        eq(schema.verification.identifier, IDENTIFIER),
        eq(schema.verification.value, claim.userId),
        gt(schema.verification.expiresAt, new Date(now)),
      ),
    )
    .returning({ id: schema.verification.id })
  return burnt.length ? claim : null
}
