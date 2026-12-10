// Discovery: the seed list, links out of published sites (snowball), design galleries, and the Show HN and Product Hunt
// feeds → candidates. Each site is captured and judged by the curator itself; nothing of a gallery's is kept.
import { type Db, schema } from '@just-taste/db'
import { decodeEntities, followRedirects, getText, isPublicUrl, mayCapture } from '@just-taste/ingest'
import { and, desc, eq } from 'drizzle-orm'
import { DENYLIST, PLATFORM_HOSTS, seeds } from './data/index.ts'

export const FEEDS = ['https://hnrss.org/show?points=30', 'https://www.producthunt.com/feed']

/** Galleries whose featured sites are worth a look: their list page, and the item pages it links to. */
export const GALLERIES = [
  'https://www.awwwards.com/websites/',
  'https://godly.website/',
  'https://www.siteinspire.com/',
  'https://land-book.com/',
  'https://www.lapa.ninja/',
  'https://minimal.gallery/',
  'https://httpster.net/',
  'https://onepagelove.com/',
  'https://www.regards.design/',
]

const bareHost = (url: URL) => url.hostname.toLowerCase().replace(/^www\./, '')

/** The key candidates are unique by: host without www, plus the path without a trailing slash; no query, no hash. */
export function normalizeUrl(input: string): string {
  const url = new URL(input)
  return `${bareHost(url)}${url.pathname.replace(/\/+$/, '')}`
}

const matchesHost = (host: string, entry: string) => host === entry || host.endsWith(`.${entry}`)

/** Never from a curated design library (an entry with a path covers only that part of a site). */
export function isDenied(url: URL): boolean {
  const host = bareHost(url)
  const path = `${host}${url.pathname}`
  return DENYLIST.some(entry => (entry.includes('/') ? path.startsWith(entry) : matchesHost(host, entry)))
}

/** A site's homepage, if the URL could be a candidate at all: public, not denied, not a social or code platform. */
export function candidateHomepage(input: string): string | null {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    return null
  }
  if (!isPublicUrl(url) || isDenied(url) || /^\d+(\.\d+){3}$/.test(url.hostname)) return null
  const host = bareHost(url)
  if (PLATFORM_HOSTS.some(platform => matchesHost(host, platform))) return null
  return `https://${url.hostname.toLowerCase()}/`
}

/** Homepages of the other sites a page links to. */
export function outboundHomepages(html: string, base: string): string[] {
  const self = bareHost(new URL(base))
  const found = new Set<string>()
  for (const [, href] of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#]+)["']/gi)) {
    let url: URL
    try {
      url = new URL(decodeEntities(href!), base)
    } catch {
      continue
    }
    const host = bareHost(url)
    // Links within the same site (or its subdomains, or its parent) are not discoveries.
    if (host === self || host.endsWith(`.${self}`) || self.endsWith(`.${host}`)) continue
    const homepage = candidateHomepage(url.href)
    if (homepage) found.add(homepage)
  }
  return [...found]
}

/** The links of an RSS or Atom feed's entries (and, for Product Hunt, the outbound links in each entry's content). */
export function feedLinks(xml: string): string[] {
  const unwrap = (text: string) => decodeEntities(text.replace(/^<!\[CDATA\[|\]\]>$/g, '').trim())
  const links: string[] = []
  for (const [entry] of xml.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)) {
    const rss = entry.match(/<link>([\s\S]*?)<\/link>/i)?.[1]
    if (rss) links.push(unwrap(rss))
    for (const [, href] of entry.matchAll(/<link\b[^>]*href="([^"]+)"/gi)) links.push(unwrap(href!))
    const content = entry.match(/<(content|description)\b[^>]*>([\s\S]*?)<\/\1>/i)?.[2]
    if (content) for (const [, href] of unwrap(content).matchAll(/href="([^"]+)"/gi)) links.push(decodeEntities(href!))
  }
  return links
}

/** Adds candidates, skipping any already known (by normalised URL). Returns how many were new. */
export async function addCandidates(db: Db, urls: string[], discoveredFrom: string): Promise<number> {
  const rows = new Map<string, { url: string; normalized: string; discoveredFrom: string }>()
  for (const url of urls) rows.set(normalizeUrl(url), { url, normalized: normalizeUrl(url), discoveredFrom })
  if (!rows.size) return 0
  const added = await db
    .insert(schema.candidate)
    .values([...rows.values()])
    .onConflictDoNothing({ target: schema.candidate.normalized })
    .returning({ id: schema.candidate.id })
  return added.length
}

/** Product Hunt links go through its own redirect (/r/…): follow it to the product's site. */
async function resolveFeedLink(link: string): Promise<string | null> {
  const url = new URL(link)
  if (bareHost(url) === 'producthunt.com' && url.pathname.startsWith('/r/'))
    return candidateHomepage((await followRedirects(url, hop => bareHost(hop) !== 'producthunt.com').catch(() => url)).href)
  return candidateHomepage(link)
}

/**
 * A gallery's item pages: its own links grouped by first path segment, the largest group (the listing's cards) wins.
 * Item pages carry the "visit site" link the list page often does not.
 */
export function galleryItemPages(html: string, base: string, limit: number): string[] {
  const self = bareHost(new URL(base))
  const groups = new Map<string, Set<string>>()
  for (const [, href] of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#]+)["']/gi)) {
    let url: URL
    try {
      url = new URL(decodeEntities(href!), base)
    } catch {
      continue
    }
    const segments = url.pathname.split('/').filter(Boolean)
    if (bareHost(url) !== self || !segments.length || /\.(png|jpe?g|webp|gif|svg|css|js|xml)$/i.test(url.pathname)) continue
    const group = groups.get(segments[0]!) ?? new Set<string>()
    group.add(`${url.origin}${url.pathname}`)
    groups.set(segments[0]!, group)
  }
  const largest = [...groups.values()].sort((a, b) => b.size - a.size)[0]
  return largest && largest.size >= 5 ? [...largest].slice(0, limit) : []
}

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** The sites a gallery features: links out of its list page and of up to `perGallery` of its item pages. */
async function fromGallery(db: Db, start: string, perGallery: number): Promise<number> {
  if (!(await mayCapture(new URL(start)))) return 0
  const { text, url: landed } = await getText(start)
  const found = new Set(outboundHomepages(text, landed))
  for (const page of galleryItemPages(text, landed, perGallery)) {
    try {
      if (!(await mayCapture(new URL(page)))) continue
      await pause(400)
      const item = await getText(page)
      for (const homepage of outboundHomepages(item.text, item.url)) found.add(homepage)
    } catch (error) {
      console.warn(`gallery ${page}: ${(error as Error).message}`)
    }
  }
  return addCandidates(db, [...found], `gallery:${bareHost(new URL(start))}`)
}

export interface Discovered {
  seeds: number
  snowball: number
  galleries: number
  feeds: number
}

export async function discover(db: Db, { snowballFrom = 50, perGallery = 30 } = {}): Promise<Discovered> {
  const result: Discovered = {
    seeds: await addCandidates(
      db,
      (await seeds()).flatMap(url => candidateHomepage(url) ?? []),
      'seed',
    ),
    snowball: 0,
    galleries: 0,
    feeds: 0,
  }

  const published = await db
    .select({ url: schema.item.sourceUrl })
    .from(schema.item)
    .where(and(eq(schema.item.kind, 'site'), eq(schema.item.origin, 'agent'), eq(schema.item.status, 'published')))
    .orderBy(desc(schema.item.publishedAt))
    .limit(snowballFrom)
  for (const { url } of published) {
    if (!url) continue
    try {
      if (!(await mayCapture(new URL(url)))) continue
      const { text, url: landed } = await getText(url)
      result.snowball += await addCandidates(db, outboundHomepages(text, landed), url)
    } catch (error) {
      console.warn(`snowball: ${url}: ${(error as Error).message}`)
    }
  }

  for (const gallery of GALLERIES) {
    try {
      result.galleries += await fromGallery(db, gallery, perGallery)
    } catch (error) {
      console.warn(`gallery ${gallery}: ${(error as Error).message}`)
    }
  }

  for (const feed of FEEDS) {
    try {
      const { text } = await getText(feed, 'application/rss+xml,application/atom+xml,application/xml;q=0.9,*/*;q=0.5')
      const links = await Promise.all(feedLinks(text).map(link => resolveFeedLink(link).catch(() => null)))
      result.feeds += await addCandidates(
        db,
        links.filter((link): link is string => !!link),
        feed,
      )
    } catch (error) {
      console.warn(`feed ${feed}: ${(error as Error).message}`)
    }
  }
  return result
}
