// An item's picture, through next/image: Vercel Blob (images.remotePatterns) or the app's own /media route.
import type { Item } from '@just-taste/core'
import Image from 'next/image'

/** Height over width, kept between a wide banner and a tall phone shot so the grid stays even. */
export const ratioOf = (item: Pick<Item, 'width' | 'height'>, min = 0.56, max = 1.4) =>
  item.width && item.height ? Math.min(max, Math.max(min, item.height / item.width)) : 0.75

/** Wider than the tile can hold: covering would zoom a strip into a blur, so it is shown whole instead. */
const isStrip = (item: Pick<Item, 'width' | 'height'>) => !!item.width && !!item.height && item.height / item.width < 0.3

/** A grid tile's share of the viewport, by the masonry's column count. */
export const TILE_SIZES = '(min-width: 1536px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw'

interface ItemImageProps {
  item: Item
  className?: string
  /** Above the fold: load it first. */
  eager?: boolean
  /** Where the title is written beside the picture (a card), so it isn't read twice. */
  decorative?: boolean
  /** The rendered width (`sizes`). With it the image fills its positioned parent; without it, it keeps its own size. */
  sizes?: string
}

export function ItemImage({ item, className, eager, decorative, sizes }: ItemImageProps) {
  if (!item.imageUrl)
    return <div className={`grid h-full w-full place-items-center bg-muted text-caption text-muted-foreground ${className ?? ''}`}>No image</div>
  const alt = decorative ? '' : item.title
  const common = {
    src: item.imageUrl,
    // Screenshots are mostly type and hairlines, which the default 75 smears (next.config.ts allows 90).
    quality: 90,
    // The page's own picture is its largest paint, so it is preloaded; grid tiles above the fold only load early.
    ...(eager && !sizes ? { preload: true } : { loading: eager ? ('eager' as const) : ('lazy' as const) }),
    className: `block ${isStrip(item) ? 'object-contain object-center' : 'object-cover object-top'} ${className ?? ''}`,
  }
  if (sizes || !item.width || !item.height) return <Image {...common} alt={alt} fill sizes={sizes ?? '100vw'} />
  return (
    <Image
      {...common}
      alt={alt}
      width={item.width}
      height={item.height}
      sizes="(min-width: 1024px) 70vw, 100vw"
      className={`${common.className} h-auto w-full`}
    />
  )
}

/** The Judge's score flush in a picture's top-right corner, on a square tab of the ground (DESIGN.md: the score
 *  caption). Its parent must be positioned. Saves are never judged and pass no score. */
export function ScoreTab({ score }: { score: number | null }) {
  if (score === null) return null
  return (
    <span className="jt-small absolute right-0 top-0 bg-background px-2 pb-1.5 pt-1 leading-none tabular-nums weight-medium text-foreground">
      <span className="sr-only">Score </span>
      {score.toFixed(1)}
    </span>
  )
}
