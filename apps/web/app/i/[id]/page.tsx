// One item: the big picture (and its video), what it is, where it came from, its sections and more like it.
import Badge from '@justanarthur/modo-ui/components/data-display/badge'
import type { Item } from '@just-taste/core'
import { db } from '@just-taste/db'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { collectionsHolding, collectionsOf } from '@/collections'
import { hrefFor, search } from '@/library'
import { reactionOf } from '@/reactions'
import { currentViewer } from '../../_actions/session.ts'
import { CollectionMenu } from '../../_ui/collection-menu.tsx'
import { hostOf, ItemCard, Masonry, PLATFORM_NAMES } from '../../_ui/item-card.tsx'
import { ItemImage } from '../../_ui/media.tsx'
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
    <p className="text-caption text-muted-foreground">
      {PLATFORM_NAMES[item.platform]}
      {item.authorHandle && <> · by @{item.authorHandle}</>}
      {item.sourceUrl && (
        <>
          {' · '}
          <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-foreground underline-offset-2 hover:underline">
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

  return (
    <main className="flex flex-col gap-10 px-4 py-6 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-4">
          <div className="relative overflow-hidden rounded-lg bg-muted" style={item.width && item.height ? undefined : { aspectRatio: '4 / 3' }}>
            <ItemImage item={item} eager />
          </div>
          {item.videoUrl && <video src={item.videoUrl} controls muted loop playsInline className="w-full rounded-lg bg-muted" />}
        </div>
        <aside className="flex flex-col gap-5 lg:sticky lg:top-20 lg:self-start">
          <div className="flex flex-col gap-2">
            <h1 className="text-title weight-semibold">{item.title}</h1>
            <Attribution item={item} />
            {parent && (
              <p className="text-caption text-muted-foreground">
                From{' '}
                <Link href={`/i/${parent.id}`} className="text-foreground hover:underline">
                  {parent.title}
                </Link>
              </p>
            )}
            {item.description && <p className="text-body text-muted-foreground">{item.description}</p>}
          </div>
          {user && (
            <div className="flex flex-wrap gap-2">
              <Reactions itemId={item.id} initial={reaction} />
              <CollectionMenu itemId={item.id} collections={collections} holding={holding} />
            </div>
          )}
          {(tags.styles.length > 0 || tags.section || tags.motion.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {tags.styles.map(style => (
                <Link key={style} href={hrefFor('/library', { styles: [style] })}>
                  <Badge>{style}</Badge>
                </Link>
              ))}
              {tags.section && (
                <Link href={hrefFor('/library', { styles: [], section: tags.section })}>
                  <Badge variant="outline">{tags.section}</Badge>
                </Link>
              )}
              {tags.motion
                .filter(motion => motion !== 'none')
                .map(motion => (
                  <Badge key={motion} variant="dot" color="violet">
                    {motion}
                  </Badge>
                ))}
            </div>
          )}
          {tags.palette.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="text-caption text-muted-foreground">Palette</h2>
              <ul className="flex flex-wrap gap-2">
                {tags.palette.map(color => (
                  <li key={color} className="flex flex-col items-center gap-1">
                    <span className="size-9 rounded-md ring-1 ring-border" style={{ background: color }} />
                    <span className="font-mono text-micro text-muted-foreground">{color}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {tags.fonts.length > 0 && (
            <section className="flex flex-col gap-1">
              <h2 className="text-caption text-muted-foreground">Fonts</h2>
              <p className="text-body">{tags.fonts.join(', ')}</p>
            </section>
          )}
          {tags.framework && <p className="text-caption text-muted-foreground">Built with {tags.framework}</p>}
          {tags.keywords.length > 0 && <p className="text-caption text-muted-foreground">{tags.keywords.join(' · ')}</p>}
        </aside>
      </div>

      {sections.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-subtitle weight-medium">Sections</h2>
          <Masonry>
            {sections.map(section => (
              <ItemCard key={section.id} item={section} />
            ))}
          </Masonry>
        </section>
      )}
      {more.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-subtitle weight-medium">More like this</h2>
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
