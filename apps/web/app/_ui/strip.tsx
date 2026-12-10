// One site cut into its sections, in page order: the whole page first, tall and narrow, then each section at one height
// keeping its own proportions, every picture under its name and nothing else (Pentagram's labelled strip). On narrow
// screens the run scrolls sideways inside itself.
import type { Item } from '@just-taste/core'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ItemImage, ratioOf } from '../_ui/media.tsx'

const NAMES: Partial<Record<string, string>> = { faq: 'FAQ', cta: 'Call to action', stats: 'Numbers' }
const nameOf = (item: Item) => {
  const section = item.tags.section ?? 'section'
  return NAMES[section] ?? section.charAt(0).toUpperCase() + section.slice(1)
}

function Frame({ item, name, width, sizes }: { item: Item; name: ReactNode; width: string; sizes: string }) {
  // The link reads as the item's own title too, so it is found by what it is, not only by its section name.
  return (
    <li className="shrink-0 snap-start" style={{ width }}>
      <Link href={`/i/${item.id}`} className="group flex flex-col gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
        <span className="jt-label weight-medium transition-colors duration-150 group-hover:text-muted-foreground">
          {name}
          <span className="sr-only"> · {item.title}</span>
        </span>
        <span className="relative block h-[var(--strip-h)] overflow-hidden rounded-md bg-muted">
          <ItemImage item={item} decorative eager sizes={sizes} />
        </span>
      </Link>
    </li>
  )
}

export function SectionStrip({ site, sections }: { site?: Item; sections: Item[] }) {
  return (
    <ol
      className="relative flex snap-x scroll-px-[var(--jt-margin)] gap-4 overflow-x-auto px-[var(--jt-margin)] pb-4 [--strip-h:12rem] [scrollbar-width:thin] sm:[--strip-h:22rem]"
      aria-label={site ? 'The whole page, then its sections in page order' : 'Sections in page order'}
    >
      {site && <Frame item={site} name="Page" width="calc(var(--strip-h) * 0.42)" sizes="10rem" />}
      {sections.map(section => (
        <Frame
          key={section.id}
          item={section}
          name={nameOf(section)}
          width={`calc(var(--strip-h) / ${ratioOf(section)})`}
          sizes="(min-width: 640px) 36rem, 80vw"
        />
      ))}
    </ol>
  )
}
