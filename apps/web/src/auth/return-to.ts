// Where sign-in goes afterwards. An MCP client's OAuth flow sends its signed authorisation query to /sign-in; once
// signed in, the authorize endpoint takes that query again and goes on to consent. Anyone else goes back to the page
// they came from (`?next=/saves`), never off this site.
type Params = Record<string, string | string[] | undefined>

/** The signature's own parameters, which the authorize endpoint doesn't take. */
const SIGNATURE_PARAMS = ['sig', 'exp', 'ba_iat', 'ba_pl', 'ba_param']

export const isOAuthRequest = (params: Params) => typeof params.sig === 'string' && typeof params.client_id === 'string'

export function returnTo(params: Params): string {
  if (isOAuthRequest(params)) {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (SIGNATURE_PARAMS.includes(key) || value === undefined) continue
      // `prompt=login` asked for this sign-in; it has happened.
      if (key === 'prompt' && value === 'login') continue
      for (const one of Array.isArray(value) ? value : [value]) query.append(key, one)
    }
    return `/api/auth/oauth2/authorize?${query}`
  }
  const next = typeof params.next === 'string' ? params.next : typeof params.callbackURL === 'string' ? params.callbackURL : '/'
  return next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/'
}

/** The URL a magic link lands on: this sign-in page with the same query, which then sends the user on. */
export function signInPageWith(params: Params): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) for (const one of value === undefined ? [] : Array.isArray(value) ? value : [value]) query.append(key, one)
  const search = query.toString()
  return search ? `/sign-in?${search}` : '/sign-in'
}
