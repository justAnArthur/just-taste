// The library's filters as they live in the URL (`?q=…&kind=site&style=dark&style=minimal&section=hero`), and back.
import { KINDS, SECTIONS, STYLES, type Kind, type SearchQuery, type Section, type Style } from '@just-taste/core'

export interface Filters {
  q?: string
  kind?: Kind
  styles: Style[]
  section?: Section
}

export type RawParams = Record<string, string | string[] | undefined>

/** At most this many styles at once: each more multiplies the filter URLs a crawler can make and the cache must hold. */
const MAX_STYLES = 2

/** Styles in taxonomy order, each once, so one choice of styles has one URL. */
const canonicalStyles = (styles: readonly string[]): Style[] => STYLES.filter(style => styles.includes(style)).slice(0, MAX_STYLES)

const all = (value: string | string[] | undefined) => (value === undefined ? [] : Array.isArray(value) ? value : [value])
const one = (value: string | string[] | undefined) => all(value)[0]
const pick = <T extends string>(list: readonly T[], value: string | undefined) => ((list as readonly string[]).includes(value ?? '') ? (value as T) : undefined)

export function parseFilters(params: RawParams): Filters {
  const q = one(params.q)?.trim()
  return {
    q: q || undefined,
    kind: pick(KINDS, one(params.kind)),
    styles: canonicalStyles(all(params.style)),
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

/** Whether the URL's query is exactly the one `hrefFor` writes for its filters (no unknown, repeated or reordered values). */
export function isCanonical(params: RawParams, filters: Filters): boolean {
  const given = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) for (const one of all(value)) given.append(key, one)
  return given.toString() === hrefFor('', filters).replace(/^\?/, '')
}

/** A style pill flips its style in or out; past `MAX_STYLES` the new choice takes the first one's place. */
export const toggleStyle = (filters: Filters, style: Style): Style[] =>
  filters.styles.includes(style) ? filters.styles.filter(s => s !== style) : canonicalStyles([...filters.styles.slice(1 - MAX_STYLES), style])
