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

/** A filter word: plain text with its count; the chosen ones in full ink, underlined (DESIGN.md: no pills, no boxes). */
const word = (on: boolean) =>
  `inline-flex shrink-0 items-baseline gap-1 rounded py-1 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus-ring ${
    on ? 'text-foreground weight-medium underline decoration-current/40 underline-offset-[5px]' : 'text-muted-foreground hover:text-foreground'
  }`

/** A row of filter words under its name, on the page's spine. */
function Row({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 lg:grid-cols-12 lg:gap-6">
      <p className="text-muted-foreground lg:col-span-2">{name}</p>
      <div className="min-w-0 lg:col-span-10">{children}</div>
    </div>
  )
}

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
    <div className="jt-label flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Form action={base} role="search" className="min-w-64 flex-1 lg:max-w-[40rem]">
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
            className="h-12 w-full rounded-[var(--jt-radius-control)] bg-muted px-4 text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-focus-ring"
          />
        </Form>
        <nav aria-label="Kind" className="flex gap-5">
          {tabs.map(tab => {
            const on = filters.kind === tab.kind
            return (
              <Link key={tab.label} href={hrefFor(base, filters, { kind: tab.kind })} aria-current={on ? 'page' : undefined} className={word(on)}>
                {tab.label}
              </Link>
            )
          })}
        </nav>
      </div>
      {styles.length > 0 && (
        <Row name="Styles">
          <nav aria-label="Styles" className="-mx-[var(--jt-margin)] flex gap-x-4 overflow-x-auto px-[var(--jt-margin)] lg:mx-0 lg:flex-wrap lg:px-0">
            {styles.map(style => {
              const on = filters.styles.includes(style)
              return (
                <Link
                  key={style}
                  href={hrefFor(base, filters, { styles: toggleStyle(filters, style) })}
                  aria-current={on ? 'true' : undefined}
                  className={word(on)}
                >
                  {style}
                  <span className="jt-small tabular-nums text-muted-foreground">{facets.styles[style] ?? 0}</span>
                </Link>
              )
            })}
          </nav>
        </Row>
      )}
      {sections.length > 0 && (
        <Row name="Sections">
          <nav aria-label="Sections" className="-mx-[var(--jt-margin)] flex gap-x-4 overflow-x-auto px-[var(--jt-margin)] lg:mx-0 lg:flex-wrap lg:px-0">
            {sections.map(section => {
              const on = filters.section === section
              return (
                <Link
                  key={section}
                  href={hrefFor(base, filters, { section: on ? undefined : section })}
                  aria-current={on ? 'true' : undefined}
                  className={word(on)}
                >
                  {section}
                  <span className="jt-small tabular-nums text-muted-foreground">{facets.sections[section] ?? 0}</span>
                </Link>
              )
            })}
          </nav>
        </Row>
      )}
    </div>
  )
}
