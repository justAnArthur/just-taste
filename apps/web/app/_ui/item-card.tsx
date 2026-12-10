// One tile in a grid: the picture wearing its score, and under it its title and where it came from. Renders on the server and in the
// client's "Load more" alike, so it holds no hooks.
import type { Item } from '@just-taste/core'
import Link from 'next/link'
import { ItemImage, ratioOf, ScoreTab, TILE_SIZES } from './media.tsx'

export const PLATFORM_NAMES: Record<Item['platform'], string> = {
  web: 'Web',
  x: 'X',
  pinterest: 'Pinterest',
  dribbble: 'Dribbble',
  behance: 'Behance',
  instagram: 'Instagram',
  upload: 'Upload',
  other: 'Other',
}

export const hostOf = (url: string | null) => {
  if (!url) return null
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}

export function ItemCard({ item, eager }: { item: Item; eager?: boolean }) {
  const source = item.authorHandle ? `@${item.authorHandle}` : (hostOf(item.sourceUrl) ?? PLATFORM_NAMES[item.platform])
  return (
    <Link
      href={`/i/${item.id}`}
      data-testid="item-card"
      className="group mb-6 flex flex-col gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
    >
      <span className="relative block overflow-hidden rounded-[var(--jt-radius-picture)] bg-muted" style={{ aspectRatio: `1 / ${ratioOf(item)}` }}>
        <ItemImage item={item} eager={eager} decorative sizes={TILE_SIZES} />
        <ScoreTab score={item.ownerId ? null : item.score} />
      </span>
      <span className="jt-small flex min-w-0 items-baseline justify-between gap-3">
        <span className="min-w-0">
          <span className="block truncate weight-medium transition-colors duration-150 group-hover:text-muted-foreground">{item.title}</span>
          <span className="block truncate text-muted-foreground">{source}</span>
        </span>
        {item.kind !== 'site' && <span className="shrink-0 text-muted-foreground">{KIND_NAMES[item.kind]}</span>}
      </span>
    </Link>
  )
}

const KIND_NAMES: Record<Item['kind'], string> = { site: 'Site', section: 'Section', interaction: 'Interaction', image: 'Image' }

/** Masonry by CSS columns: dense, ordered top to bottom per column, no layout script. */
export function Masonry({ children }: { children: React.ReactNode }) {
  return <div className="columns-2 gap-4 sm:columns-3 lg:columns-4 2xl:columns-5">{children}</div>
}
