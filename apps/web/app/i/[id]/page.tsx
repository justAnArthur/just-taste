// One item: the big picture (and its video), what it is, where it came from, its sections and more like it.
import type { Item } from '@just-taste/core'
import { db } from '@just-taste/db'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache, type ReactNode } from 'react'
import { collectionsHolding, collectionsOf } from '@/collections'
import { hrefFor, search } from '@/library'
import { reactionOf } from '@/reactions'
import { currentViewer } from '../../_actions/session.ts'
import { CollectionMenu } from '../../_ui/collection-menu.tsx'
import { hostOf, ItemCard, Masonry, PLATFORM_NAMES } from '../../_ui/item-card.tsx'
import { ItemImage, ScoreTab } from '../../_ui/media.tsx'
import { SectionStrip } from '../../_ui/strip.tsx'
import { Reactions } from '../../_ui/reactions.tsx'

type Props = { params: Promise<{ id: string }> }

const load = cache(async (id: string) => {
  const user = await currentViewer()
  const item = await (await search()).get(id, user?.id ?? null)
  return { user, item }
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { item } = await load((await params).id)
  return item ? { title: item.title, description: item.description ?? undefined } : {}
}

function Attribution({ item }: { item: Item }) {
  const host = hostOf(item.sourceUrl)
  return (
    <p className="jt-label text-muted-foreground">
      {PLATFORM_NAMES[item.platform]}
      {item.authorHandle && <> · by @{item.authorHandle}</>}
      {item.sourceUrl && (
        <>
          {' · '}
          <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="jt-link text-foreground">
            {host ?? 'Source'} ↗
          </a>
        </>
      )}
    </p>
  )
}

export default async function ItemPage({ params }: Props) {
  const { user, item } = await load((await params).id)
  if (!item) notFound()
  const viewerId = user?.id ?? null
  const service = await search()
  const database = await db()
  const [sections, similar, parent, reaction, collections, holding] = await Promise.all([
    item.kind === 'site' ? service.sectionsOf(item.id, viewerId) : [],
    service.similar(item.id, viewerId, 12),
    item.parentId ? service.get(item.parentId, viewerId) : null,
    user ? reactionOf(database, user.id, item.id) : (0 as const),
    user ? collectionsOf(database, user.id) : [],
    user ? collectionsHolding(database, user.id, item.id) : [],
  ])
  const { tags } = item
  // Without embeddings `similar` falls back to the newest items, which can hold this one and its own sections.
  const more = similar.filter(other => other.id !== item.id && other.parentId !== item.id)

  const styleLinks = tags.styles.map((style, index) => (
    <span key={style}>
      {index > 0 && ', '}
      <Link href={hrefFor('/library', { styles: [style] })} className="jt-link">
        {style}
      </Link>
    </span>
  ))
  const motion = tags.motion.filter(value => value !== 'none')
  // A full-page capture is many screens tall: show its top, cropped, and link the whole picture.
  const tall = !!item.width && !!item.height && item.height / item.width > 1.25

  return (
    <main className="flex flex-col gap-[var(--jt-section-gap)] px-[var(--jt-margin)] pt-8 lg:pt-12">
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-6">
        <div className="flex flex-col gap-4 lg:col-span-8">
          <div
            className="relative overflow-hidden rounded-[var(--jt-radius-picture)] bg-muted"
            style={tall || !item.width || !item.height ? { aspectRatio: tall ? '4 / 5' : '4 / 3' } : undefined}
          >
            <ItemImage item={item} eager sizes={tall ? '(min-width: 1024px) 66vw, 100vw' : undefined} />
            <ScoreTab score={item.ownerId ? null : item.score} />
          </div>
          {tall && item.imageUrl && (
            <a href={item.imageUrl} target="_blank" rel="noopener noreferrer" className="jt-link jt-label self-start">
              Open the whole capture ↗
            </a>
          )}
          {item.videoUrl && <video src={item.videoUrl} controls muted loop playsInline className="w-full rounded-[var(--jt-radius-picture)] bg-muted" />}
        </div>
        <aside className="flex flex-col gap-8 lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          <div className="flex flex-col gap-3">
            <h1 className="jt-title">{item.title}</h1>
            <Attribution item={item} />
            {parent && (
              <p className="jt-label text-muted-foreground">
                From{' '}
                <Link href={`/i/${parent.id}`} className="jt-link text-foreground">
                  {parent.title}
                </Link>
              </p>
            )}
            {item.description && <p className="jt-label">{item.description}</p>}
          </div>
          {user && (
            <div className="flex flex-wrap gap-2">
              <Reactions itemId={item.id} initial={reaction} />
              <CollectionMenu itemId={item.id} collections={collections} holding={holding} />
            </div>
          )}
          <dl className="jt-label flex flex-col">
            {item.score !== null && !item.ownerId && (
              <Row term="Score">
                <span className="tabular-nums">{item.score.toFixed(1)}</span> out of 10
              </Row>
            )}
            {tags.styles.length > 0 && <Row term="Styles">{styleLinks}</Row>}
            {tags.section && (
              <Row term="Section">
                <Link href={hrefFor('/library', { styles: [], section: tags.section })} className="jt-link">
                  {tags.section}
                </Link>
              </Row>
            )}
            {motion.length > 0 && <Row term="Motion">{motion.join(', ')}</Row>}
            {tags.palette.length > 0 && (
              <Row term="Palette">
                <ul className="flex flex-wrap gap-x-4 gap-y-2">
                  {tags.palette.map(color => (
                    <li key={color} className="flex items-center gap-2 tabular-nums">
                      <span aria-hidden className="size-4 rounded-sm ring-1 ring-inset ring-foreground/15" style={{ background: color }} />
                      {color}
                    </li>
                  ))}
                </ul>
              </Row>
            )}
            {tags.fonts.length > 0 && <Row term="Fonts">{tags.fonts.join(', ')}</Row>}
            {tags.framework && <Row term="Built with">{tags.framework}</Row>}
          </dl>
          {tags.keywords.length > 0 && <p className="jt-small text-muted-foreground">{tags.keywords.join(' · ')}</p>}
        </aside>
      </div>

      {sections.length > 0 && (
        <section aria-labelledby="sections" className="-mx-[var(--jt-margin)] flex flex-col gap-6">
          <h2 id="sections" className="jt-heading px-[var(--jt-margin)]">
            Sections
          </h2>
          <SectionStrip sections={sections} />
        </section>
      )}
      {more.length > 0 && (
        <section aria-labelledby="more" className="flex flex-col gap-6">
          <h2 id="more" className="jt-heading">
            More like this
          </h2>
          <Masonry>
            {more.map(other => (
              <ItemCard key={other.id} item={other} />
            ))}
          </Masonry>
        </section>
      )}
    </main>
  )
}

/** One line of the record: the term on the left, its value on the right; spaced, not ruled (DESIGN.md: records). */
function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-4 py-2.5">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}
