// One tile in a grid: the picture, and on hover its title and where it came from. Renders on the server and in the
// client's "Load more" alike, so it holds no hooks.
import type { Item } from '@just-taste/core'
import Link from 'next/link'
import { ItemImage, ratioOf, TILE_SIZES } from './media.tsx'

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
      className="group relative mb-3 block break-inside-avoid overflow-hidden rounded-lg bg-muted outline-none ring-border transition hover:ring-1 focus-visible:ring-2 focus-visible:ring-focus-ring"
      style={{ aspectRatio: `1 / ${ratioOf(item)}` }}
    >
      <ItemImage item={item} eager={eager} decorative sizes={TILE_SIZES} />
      <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/70 to-transparent p-3 pt-10 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
        <span className="min-w-0">
          <span className="block truncate text-body weight-medium">{item.title}</span>
          <span className="block truncate text-caption opacity-80">{source}</span>
        </span>
        {item.kind !== 'site' && <span className="shrink-0 rounded bg-white/20 px-1.5 py-0.5 text-micro uppercase tracking-wide">{item.kind}</span>}
      </span>
    </Link>
  )
}

/** Masonry by CSS columns: dense, ordered top to bottom per column, no layout script. */
export function Masonry({ children }: { children: React.ReactNode }) {
  return <div className="columns-2 gap-3 sm:columns-3 lg:columns-4 2xl:columns-5">{children}</div>
}
