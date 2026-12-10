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
import { ItemImage, ratioOf, ScoreTab } from '../_ui/media.tsx'

export const metadata: Metadata = { title: 'Review' }

export default async function Review() {
  const user = await currentViewer()
  if (!user?.isAdmin) notFound()
  const queue = await reviewQueue(await db())
  return (
    <main className="flex flex-col gap-8 px-[var(--jt-margin)] pt-10 lg:pt-14">
      <div className="flex flex-col gap-1">
        <h1 className="jt-title">Review</h1>
        <p className="jt-label text-muted-foreground">
          {queue.length} waiting. Approving publishes an item (and its sections) to the library; rejecting keeps it out.
        </p>
      </div>
      {queue.length ? (
        <ul className="flex flex-col gap-16">
          {queue.map(item => (
            <li key={item.id} data-testid="review-item" className="grid gap-6 lg:grid-cols-12">
              {/* Not linked: an item in review isn't visible on its own page until it is published. */}
              <div
                className="relative overflow-hidden rounded-[var(--jt-radius-picture)] bg-muted lg:col-span-5"
                style={{ aspectRatio: `1 / ${ratioOf(item, 0.56, 0.9)}` }}
              >
                <ItemImage item={item} sizes="(min-width: 1024px) 40vw, 100vw" />
                <ScoreTab score={item.score} />
              </div>
              <div className="flex flex-col gap-4 lg:col-span-6 lg:col-start-7">
                <div className="flex flex-col gap-1">
                  <h2 className="jt-title">{item.title}</h2>
                  <p className="jt-label text-muted-foreground">
                    {item.kind}
                    {item.sourceUrl && (
                      <>
                        {' · '}
                        <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="jt-link text-foreground">
                          {hostOf(item.sourceUrl) ?? 'Source'} ↗
                        </a>
                      </>
                    )}
                  </p>
                </div>
                <p className="jt-label">
                  <span className="tabular-nums weight-semibold">{item.score?.toFixed(1) ?? '–'}</span>
                  <span className="text-muted-foreground"> out of 10, between the review and publish lines</span>
                </p>
                {item.judgeReasons && <p className="jt-text">{item.judgeReasons}</p>}
                <div className="flex gap-2">
                  <form action={approveAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <Button type="submit" variant="success">
                      Approve
                    </Button>
                  </form>
                  <form action={rejectAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <Button type="submit" variant="destructive">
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
