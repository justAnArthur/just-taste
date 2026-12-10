// One item as an agent receives it from get_design: the picture beside its verdict and what the Curator read from the
// page, set as a plain record rather than a card.
import type { Item } from '@just-taste/core'
import type { ReactNode } from 'react'
import { hostOf } from '../_ui/item-card.tsx'
import { scoreOf, Shot, shortTitle } from './shot.tsx'

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-4 py-3 sm:grid-cols-[9rem_1fr]">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}

export function Entry({ item }: { item: Item }) {
  const { styles, palette, fonts, motion } = item.tags
  return (
    <div className="grid gap-8 lg:grid-cols-9 lg:gap-6">
      <div className="lg:col-span-4">
        <Shot item={item} sizes="(min-width: 1024px) 30vw, 100vw" ratio="4 / 3" caption="none" eager />
      </div>
      <div className="flex flex-col gap-4 lg:col-span-5">
        <h3 className="text-[1.125rem] leading-snug weight-semibold">What your agent gets for {shortTitle(item.title)}</h3>
        <dl className="flex flex-col text-[1rem] leading-snug">
          <Row term="Score">
            <span className="tabular-nums">{scoreOf(item.score)}</span> out of 10
          </Row>
          {styles.length > 0 && <Row term="Styles">{styles.join(', ')}</Row>}
          {palette.length > 0 && (
            <Row term="Palette">
              <ul className="flex flex-wrap gap-x-4 gap-y-2">
                {palette.slice(0, 6).map(hex => (
                  <li key={hex} className="flex items-center gap-2 tabular-nums">
                    <span aria-hidden className="size-4 rounded-sm ring-1 ring-inset ring-foreground/15" style={{ background: hex }} />
                    {hex}
                  </li>
                ))}
              </ul>
            </Row>
          )}
          {fonts.length > 0 && <Row term="Fonts">{fonts.slice(0, 4).join(', ')}</Row>}
          {motion.length > 0 && <Row term="Motion">{motion.join(', ')}</Row>}
          {item.sourceUrl && (
            <Row term="Source">
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
              >
                {hostOf(item.sourceUrl)}
              </a>
            </Row>
          )}
        </dl>
      </div>
    </div>
  )
}
