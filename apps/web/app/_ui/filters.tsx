// The grid's controls: words, the kind switch, and style and section pills with their counts. Plain links and a GET
// form, so they work before any script and every filter is a shareable URL.
import { type Facets, SECTIONS, STYLES, type Kind } from '@just-taste/core'
import Form from 'next/form'
import Link from 'next/link'
import { type Filters, hrefFor, toggleStyle } from '@/library'

const KIND_TABS: { kind?: Kind; label: string }[] = [
  { label: 'All' },
  { kind: 'site', label: 'Sites' },
  { kind: 'section', label: 'Sections' },
  { kind: 'interaction', label: 'Interactions' },
]

const pill = (on: boolean) =>
  `inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-caption outline-none transition focus-visible:ring-2 focus-visible:ring-focus-ring ${
    on ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground hover:text-foreground'
  }`

interface FiltersProps {
  base: string
  filters: Filters
  facets: Facets
  /** Saves can be plain images too. */
  withImages?: boolean
}

export function FilterBar({ base, filters, facets, withImages }: FiltersProps) {
  // A kind with nothing in it (no interactions yet) gets no tab, unless it is the one chosen.
  const tabs = (withImages ? [...KIND_TABS, { kind: 'image' as const, label: 'Images' }] : KIND_TABS).filter(
    tab => !tab.kind || tab.kind === filters.kind || (facets.kinds[tab.kind] ?? 0) > 0,
  )
  const styles = STYLES.filter(style => facets.styles[style] || filters.styles.includes(style))
  const sections = SECTIONS.filter(section => facets.sections[section] || filters.section === section)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Form action={base} role="search" className="min-w-60 flex-1">
          {filters.kind && <input type="hidden" name="kind" value={filters.kind} />}
          {filters.styles.map(style => (
            <input key={style} type="hidden" name="style" value={style} />
          ))}
          {filters.section && <input type="hidden" name="section" value={filters.section} />}
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="Search: dark bento, serif headline, pricing…"
            aria-label="Search"
            className="h-9 w-full rounded-lg bg-muted px-3 text-body text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-focus-ring"
          />
        </Form>
        <nav aria-label="Kind" className="flex gap-1 rounded-lg bg-muted p-1">
          {tabs.map(tab => {
            const on = filters.kind === tab.kind
            return (
              <Link
                key={tab.label}
                href={hrefFor(base, filters, { kind: tab.kind })}
                aria-current={on ? 'page' : undefined}
                className={`rounded-md px-3 py-1 text-caption outline-none transition focus-visible:ring-2 focus-visible:ring-focus-ring ${
                  on ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </Link>
            )
          })}
        </nav>
      </div>
      {styles.length > 0 && (
        <nav aria-label="Styles" className="flex gap-1.5 overflow-x-auto pb-1">
          {styles.map(style => {
            const on = filters.styles.includes(style)
            return (
              <Link
                key={style}
                href={hrefFor(base, filters, { styles: toggleStyle(filters, style) })}
                aria-current={on ? 'true' : undefined}
                className={pill(on)}
              >
                {style}
                <span className="opacity-60">{facets.styles[style] ?? 0}</span>
              </Link>
            )
          })}
        </nav>
      )}
      {sections.length > 0 && (
        <nav aria-label="Sections" className="flex gap-1.5 overflow-x-auto pb-1">
          {sections.map(section => {
            const on = filters.section === section
            return (
              <Link
                key={section}
                href={hrefFor(base, filters, { section: on ? undefined : section })}
                aria-current={on ? 'true' : undefined}
                className={pill(on)}
              >
                {section}
                <span className="opacity-60">{facets.sections[section] ?? 0}</span>
              </Link>
            )
          })}
        </nav>
      )}
    </div>
  )
}
