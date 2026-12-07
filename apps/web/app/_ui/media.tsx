// An item's picture. Plain <img>: images come from Vercel Blob or the app's own /media route, already sized as AVIF.
import type { Item } from '@just-taste/core'

/** Height over width, kept between a wide banner and a tall phone shot so the grid stays even. */
export const ratioOf = (item: Pick<Item, 'width' | 'height'>, min = 0.56, max = 1.4) =>
  item.width && item.height ? Math.min(max, Math.max(min, item.height / item.width)) : 0.75

/** `decorative` where the title is written beside the picture (a card), so it isn't read twice. */
export function ItemImage({ item, className, eager, decorative }: { item: Item; className?: string; eager?: boolean; decorative?: boolean }) {
  if (!item.imageUrl)
    return <div className={`grid h-full w-full place-items-center bg-muted text-caption text-muted-foreground ${className ?? ''}`}>No image</div>
  return (
    <img
      src={item.imageUrl}
      alt={decorative ? '' : item.title}
      width={item.width ?? undefined}
      height={item.height ?? undefined}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={`block h-full w-full object-cover object-top ${className ?? ''}`}
    />
  )
}
