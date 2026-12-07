// The library's filters as they live in the URL (`?q=…&kind=site&style=dark&style=minimal&section=hero`), and back.
import { KINDS, SECTIONS, STYLES, type Kind, type SearchQuery, type Section, type Style } from '@just-taste/core'

export interface Filters {
  q?: string
  kind?: Kind
  styles: Style[]
  section?: Section
}

export type RawParams = Record<string, string | string[] | undefined>

const all = (value: string | string[] | undefined) => (value === undefined ? [] : Array.isArray(value) ? value : [value])
const one = (value: string | string[] | undefined) => all(value)[0]
const pick = <T extends string>(list: readonly T[], value: string | undefined) => ((list as readonly string[]).includes(value ?? '') ? (value as T) : undefined)

export function parseFilters(params: RawParams): Filters {
  const q = one(params.q)?.trim()
  return {
    q: q || undefined,
    kind: pick(KINDS, one(params.kind)),
    styles: all(params.style).flatMap(style => pick(STYLES, style) ?? []),
    section: pick(SECTIONS, one(params.section)),
  }
}

export const toQuery = (filters: Filters, scope: SearchQuery['scope']): SearchQuery => ({
  text: filters.q,
  kind: filters.kind,
  // Sections repeat their site's card, so the default view leaves them to the Sections tab and the section pills.
  kinds: filters.kind || filters.section ? undefined : ['site', 'interaction', 'image'],
  styles: filters.styles.length ? filters.styles : undefined,
  section: filters.section,
  scope,
  limit: 30,
})

/** The URL for `base` with these filters, changed by `patch`. */
export function hrefFor(base: string, filters: Filters, patch: Partial<Filters> = {}): string {
  const next = { ...filters, ...patch }
  const params = new URLSearchParams()
  if (next.q) params.set('q', next.q)
  if (next.kind) params.set('kind', next.kind)
  for (const style of next.styles) params.append('style', style)
  if (next.section) params.set('section', next.section)
  const query = params.toString()
  return query ? `${base}?${query}` : base
}

/** A style pill flips its style in or out. */
export const toggleStyle = (filters: Filters, style: Style): Style[] =>
  filters.styles.includes(style) ? filters.styles.filter(s => s !== style) : [...filters.styles, style]
