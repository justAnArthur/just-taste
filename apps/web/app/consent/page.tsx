// The OAuth consent page: an MCP client asks for access to your library; allow or deny.
import { Button } from '@justanarthur/modo-ui'
import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth, viewer } from '@/auth'
import { describeScope, signedOAuthQuery } from '@/mcp/consent'

export const metadata: Metadata = { title: 'Allow access' }

type Params = Record<string, string | string[] | undefined>

async function decide(formData: FormData) {
  'use server'
  const result = await (
    await auth()
  ).api.oauth2Consent({
    body: { accept: formData.get('decision') === 'allow', oauth_query: String(formData.get('oauth_query') ?? '') },
    headers: await headers(),
  })
  redirect(result.url)
}

async function clientName(clientId: string): Promise<string | null> {
  try {
    const client = await (await auth()).api.getOAuthClientPublic({ query: { client_id: clientId }, headers: await headers() })
    return client.client_name ?? null
  } catch (error) {
    console.warn(`consent: unknown client ${clientId}`, error)
    return null
  }
}

export default async function Consent({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  const oauthQuery = signedOAuthQuery(params)
  const clientId = typeof params.client_id === 'string' ? params.client_id : null
  const user = await viewer(await headers())
  if (!oauthQuery || !clientId) {
    return (
      <main className="flex w-full max-w-[28rem] flex-col gap-3 px-[var(--jt-margin)] pt-16 lg:pt-24">
        <h1 className="jt-title">Nothing to allow</h1>
        <p className="jt-label text-muted-foreground">This page opens when an app asks for access to your just-taste library. Start again from that app.</p>
        <p className="jt-label flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/#agent" className="jt-link">
            Connect your agent
          </Link>
          <Link href="/library" className="jt-link">
            Back to the library
          </Link>
        </p>
      </main>
    )
  }
  if (!user) redirect(`/sign-in?${oauthQuery}`)

  const name = (await clientName(clientId)) ?? 'An app'
  const scopes = (typeof params.scope === 'string' ? params.scope : '').split(' ').filter(Boolean)
  return (
    <main className="flex w-full max-w-[28rem] flex-col gap-8 px-[var(--jt-margin)] pt-16 lg:pt-24">
      <div className="flex flex-col gap-1">
        <h1 className="jt-title">Allow {name}?</h1>
        <p className="jt-label text-muted-foreground">
          {name} wants to use your just-taste library as {user.email}. It will be able to:
        </p>
      </div>
      <ul className="flex flex-col gap-2 jt-label">
        {scopes.map(scope => (
          <li key={scope} className="flex gap-2">
            <span aria-hidden className="text-muted-foreground">
              –
            </span>
            {describeScope(scope)}
          </li>
        ))}
      </ul>
      <form action={decide} className="flex gap-2">
        <input type="hidden" name="oauth_query" value={oauthQuery} />
        <Button type="submit" name="decision" value="allow" className="jt-control px-5">
          Allow
        </Button>
        <Button type="submit" name="decision" value="deny" variant="outline" className="jt-control px-5">
          Deny
        </Button>
      </form>
      <p className="jt-small text-muted-foreground">Client id: {clientId}</p>
    </main>
  )
}
