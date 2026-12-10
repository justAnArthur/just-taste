import { brandName } from '@just-taste/core'
import { db, schema } from '@just-taste/db'
import { isSignInWall } from '@just-taste/ingest'
import { and, eq, inArray, like, or } from 'drizzle-orm'
import { mediaStore } from './media.ts'
const apply = process.argv[2] === 'apply'
const database = await db()
const { item } = schema
const sites = await database
  .select({ id: item.id, title: item.title, url: item.sourceUrl, status: item.status, a: item.imageUrl, b: item.mobileImageUrl, c: item.videoUrl })
  .from(item)
  .where(and(eq(item.kind, 'site'), eq(item.origin, 'agent')))
const walls = sites.filter(s => s.url && s.status !== 'rejected' && isSignInWall(s.url, s.url, s.title))
console.log(
  'sign-in pages:',
  walls.map(s => `${s.title} (${s.url})`),
)
const renames = sites.flatMap(s => {
  const t = brandName(s.title, s.url)
  return t !== s.title ? [{ ...s, next: t }] : []
})
for (const r of renames) console.log(`rename: ${r.title}  →  ${r.next}`)
if (apply) {
  const ids = walls.map(s => s.id)
  if (ids.length) {
    const family = await database
      .select({ a: item.imageUrl, b: item.mobileImageUrl, c: item.videoUrl })
      .from(item)
      .where(or(inArray(item.id, ids), inArray(item.parentId, ids)))
    await database
      .update(item)
      .set({
        status: 'rejected',
        judgeReasons: 'a sign-in page, not the site',
        imageUrl: null,
        mobileImageUrl: null,
        videoUrl: null,
        embeddingImage: null,
        publishedAt: null,
      })
      .where(inArray(item.id, ids))
    await database.delete(item).where(inArray(item.parentId, ids))
    await mediaStore().remove(family.flatMap(f => [f.a, f.b, f.c]).filter((u): u is string => !!u))
  }
  for (const r of renames) {
    await database.transaction(async tx => {
      await tx.update(item).set({ title: r.next }).where(eq(item.id, r.id))
      const kids = await tx
        .select({ id: item.id, title: item.title })
        .from(item)
        .where(and(eq(item.parentId, r.id), like(item.title, `${r.title} — %`)))
      for (const k of kids)
        await tx
          .update(item)
          .set({ title: r.next + k.title.slice(r.title.length) })
          .where(eq(item.id, k.id))
    })
  }
  console.log(`applied: ${ids.length} sign-in pages rejected, ${renames.length} renamed`)
}
process.exit()
