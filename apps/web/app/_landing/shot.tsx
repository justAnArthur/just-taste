// One capture as the landing page shows it: the picture, cropped from the top, wearing the Judge's score in its corner
// like a door number, and under it what it is and where it came from.
import type { Item } from '@just-taste/core'
import Link from 'next/link'
import { hostOf } from '../_ui/item-card.tsx'
import { ItemImage } from '../_ui/media.tsx'

/** A score as the Judge gives it: one decimal. */
export const scoreOf = (score: number | null) => (score === null ? null : score.toFixed(1))

/** "Linear — Hero" → "Linear": the library's titles carry the page's own tagline after a dash. */
export const shortTitle = (title: string) => title.split(/\s[—|·:-]\s/)[0] ?? title

interface ShotProps {
  item: Item
  sizes: string
  /** Height over width of the frame. */
  ratio?: string
  eager?: boolean
  caption?: 'full' | 'none'
}

export function Shot({ item, sizes, ratio = '3 / 4', eager, caption = 'full' }: ShotProps) {
  const score = scoreOf(item.score)
  return (
    <Link href={`/i/${item.id}`} className="group flex flex-col gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
      <span className="relative block overflow-hidden rounded-md bg-muted" style={{ aspectRatio: ratio }}>
        <ItemImage item={item} decorative eager={eager} sizes={sizes} />
        {score && (
          <span className="absolute right-0 top-0 bg-background px-2 pb-1.5 pt-1 text-[0.875rem] leading-none tabular-nums weight-medium text-foreground">
            <span className="sr-only">Score </span>
            {score}
          </span>
        )}
      </span>
      {caption === 'full' && (
        <span className="flex min-w-0 flex-col text-[0.875rem] leading-snug">
          <span className="truncate weight-medium transition-colors duration-150 group-hover:text-muted-foreground">{shortTitle(item.title)}</span>
          <span className="truncate text-muted-foreground">{hostOf(item.sourceUrl)}</span>
        </span>
      )}
      {caption === 'none' && <span className="sr-only">{shortTitle(item.title)}</span>}
    </Link>
  )
}
