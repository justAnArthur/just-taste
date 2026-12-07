// Polite, guarded HTTP for resolvers: our own user agent, timeouts, size caps, no private hosts, and a small <meta> reader.

export const USER_AGENT = 'just-taste-curator (+https://github.com/justAnArthur/just-taste)'

const MAX_BYTES = 40 * 1024 * 1024
const MAX_REDIRECTS = 5

/** Hosts a URL from a user may never point the server at: loopback, private ranges, link-local (cloud metadata). */
export function isPublicUrl(url: URL): boolean {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return false
  const v4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])]
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    )
  }
  if (host.includes(':')) return !(host === '::1' || host === '::' || /^f[cd]/.test(host) || /^fe[89ab]/.test(host) || host.startsWith('::ffff:'))
  return true
}

export class FetchError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
  }
}

/** GET with our user agent, following redirects by hand so every hop is checked against private hosts. */
export async function get(input: string | URL, init: { accept?: string; timeoutMs?: number } = {}): Promise<Response> {
  let url = new URL(input)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isPublicUrl(url)) throw new FetchError(`refusing to fetch ${url.origin}`)
    const response = await fetch(url, {
      headers: { 'user-agent': USER_AGENT, accept: init.accept ?? '*/*' },
      redirect: 'manual',
      signal: AbortSignal.timeout(init.timeoutMs ?? 20_000),
    })
    const location = response.headers.get('location')
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url)
      continue
    }
    if (!response.ok) throw new FetchError(`${url.href} answered ${response.status}`, response.status)
    // Remember where the redirects ended: resolvers need the final URL (pin.it → pinterest.com/pin/…).
    Object.defineProperty(response, 'finalUrl', { value: url.href })
    return response
  }
  throw new FetchError(`too many redirects from ${input}`)
}

/** Follows a short link's redirects until `arrived` says so (without fetching that page), or until they end. */
export async function followRedirects(input: string | URL, arrived: (url: URL) => boolean): Promise<URL> {
  let url = new URL(input)
  for (let hop = 0; hop <= MAX_REDIRECTS && !arrived(url); hop++) {
    if (!isPublicUrl(url)) throw new FetchError(`refusing to fetch ${url.origin}`)
    const response = await fetch(url, { method: 'HEAD', headers: { 'user-agent': USER_AGENT }, redirect: 'manual', signal: AbortSignal.timeout(15_000) })
    const location = response.headers.get('location')
    if (!(response.status >= 300 && response.status < 400 && location)) break
    url = new URL(location, url)
  }
  return url
}

export const finalUrl = (response: Response): string => (response as Response & { finalUrl?: string }).finalUrl ?? response.url

export async function getText(url: string | URL, accept = 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8'): Promise<{ text: string; url: string }> {
  const response = await get(url, { accept })
  return { text: await response.text(), url: finalUrl(response) }
}

export async function getJson<T>(url: string | URL): Promise<T> {
  return (await (await get(url, { accept: 'application/json' })).json()) as T
}

export async function getBytes(url: string | URL): Promise<{ bytes: Uint8Array; contentType: string }> {
  const response = await get(url, { accept: 'image/avif,image/webp,image/*,*/*;q=0.8', timeoutMs: 30_000 })
  if (Number(response.headers.get('content-length') ?? 0) > MAX_BYTES) throw new FetchError(`${url} is too large`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.byteLength > MAX_BYTES) throw new FetchError(`${url} is too large`)
  return { bytes, contentType: response.headers.get('content-type')?.split(';')[0]?.trim() ?? 'application/octet-stream' }
}

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }
export const decodeEntities = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') return String.fromCodePoint(code[1]?.toLowerCase() === 'x' ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1)))
    return ENTITIES[code.toLowerCase()] ?? whole
  })

/** The page's <meta> tags by `property` or `name` (first wins), plus its <title>. */
export function readMeta(html: string): Record<string, string> {
  const meta: Record<string, string> = {}
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attribute = (name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'))
    const content = attribute('content')
    if (!content) continue
    for (const key of ['property', 'name']) {
      const found = attribute(key)
      const name = (found?.[2] ?? found?.[3])?.toLowerCase()
      if (name && !(name in meta)) meta[name] = decodeEntities(content[2] ?? content[3] ?? '').trim()
    }
  }
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
  if (title && !meta.title) meta.title = decodeEntities(title).trim()
  return meta
}

/** The og:image (or twitter:image) of a page, absolute. */
export function ogImage(meta: Record<string, string>, base: string): string | null {
  const src = meta['og:image:secure_url'] ?? meta['og:image'] ?? meta['twitter:image'] ?? meta['twitter:image:src']
  return src ? new URL(src, base).href : null
}
