// The review queue: what the judge scored between the thresholds, for an admin to publish or turn away.
import Button from '@justanarthur/modo-ui/components/actions/button'
import EmptyState from '@justanarthur/modo-ui/components/feedback/empty-state'
import { db } from '@just-taste/db'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { reviewQueue } from '@/review'
import { approveAction, rejectAction } from '../_actions/review.ts'
import { currentViewer } from '../_actions/session.ts'
import { hostOf } from '../_ui/item-card.tsx'
import { ItemImage, ratioOf, TILE_SIZES } from '../_ui/media.tsx'

export const metadata: Metadata = { title: 'Review' }

export default async function Review() {
  const user = await currentViewer()
  if (!user?.isAdmin) notFound()
  const queue = await reviewQueue(await db())
  return (
    <main className="flex flex-col gap-6 px-4 py-5 sm:px-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-title weight-semibold">Review</h1>
        <p className="text-body text-muted-foreground">
          {queue.length} waiting. Approving publishes an item (and its sections) to the library; rejecting keeps it out.
        </p>
      </div>
      {queue.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {queue.map(item => (
            <li key={item.id} data-testid="review-item" className="flex flex-col overflow-hidden rounded-lg border border-border">
              {/* Not linked: an item in review isn't visible on its own page until it is published. */}
              <div className="relative bg-muted" style={{ aspectRatio: `1 / ${ratioOf(item, 0.56, 0.9)}` }}>
                <ItemImage item={item} sizes={TILE_SIZES} />
              </div>
              <div className="flex flex-1 flex-col gap-2 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="truncate text-body weight-medium">{item.title}</h2>
                  <span className="shrink-0 font-mono text-caption">{item.score?.toFixed(1) ?? '–'}</span>
                </div>
                <p className="text-caption text-muted-foreground">
                  {item.kind}
                  {item.sourceUrl && (
                    <>
                      {' · '}
                      <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-foreground hover:underline">
                        {hostOf(item.sourceUrl) ?? 'Source'} ↗
                      </a>
                    </>
                  )}
                </p>
                {item.judgeReasons && <p className="flex-1 text-caption">{item.judgeReasons}</p>}
                <div className="flex gap-2 pt-1">
                  <form action={approveAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <Button type="submit" size="compact" variant="success">
                      Approve
                    </Button>
                  </form>
                  <form action={rejectAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <Button type="submit" size="compact" variant="destructive">
                      Reject
                    </Button>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState className="py-16" title="The queue is empty" description="Nothing is waiting for a decision." />
      )}
    </main>
  )
}
