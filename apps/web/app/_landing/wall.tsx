// A wall of what the curator published last: the landing page shows the library instead of describing it.
import type { Item } from '@just-taste/core'
import Link from 'next/link'
import { hostOf } from '../_ui/item-card.tsx'
import { ItemImage } from '../_ui/media.tsx'

const SIZES = '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw'

export function Wall({ items }: { items: Item[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((item, index) => (
        // Phones get three rows of two; wider screens the whole wall.
        <li key={item.id} className={index >= 6 ? 'hidden sm:block' : undefined}>
          <Link href={`/i/${item.id}`} className="group flex flex-col gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
            <span className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-muted ring-1 ring-border transition group-hover:ring-foreground/30">
              <ItemImage item={item} decorative eager={index < 4} sizes={SIZES} />
            </span>
            <span className="flex items-baseline justify-between gap-2 px-0.5 text-caption">
              <span className="truncate weight-medium">{item.title.split(/\s[—|·-]\s/)[0]}</span>
              <span className="hidden shrink-0 text-muted-foreground sm:inline">{hostOf(item.sourceUrl)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
