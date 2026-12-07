// What the consent page needs: the scopes in plain words, and the signed OAuth query the provider handed it.

const SCOPES: Record<string, string> = {
  openid: 'Know that it is you',
  profile: 'See your name and picture',
  email: 'See your email address',
  offline_access: 'Stay connected until you sign it out',
  'designs:read': 'Search the library, your saves and your collections',
  'designs:write': 'Save new designs and screenshots to your saves',
}

export const describeScope = (scope: string): string => SCOPES[scope] ?? scope

/**
 * The query the provider signed when it sent the user here (`sig`, `ba_param` and the parameters `ba_param` names),
 * passed back as `oauth_query`. Mirrors the oauth-provider client plugin's `buildSignedOAuthQuery`.
 */
export function signedOAuthQuery(params: Record<string, string | string[] | undefined>): string | null {
  const all = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) for (const one of [value ?? []].flat()) all.append(key, one)
  const signed = new Set(all.getAll('ba_param'))
  if (!all.has('sig') || !signed.size) return null
  const query = new URLSearchParams()
  for (const [key, value] of all) if (key === 'sig' || key === 'ba_param' || signed.has(key)) query.append(key, value)
  return query.toString()
}
