// Sign in: a magic link, or Google / GitHub when they are configured. Also the MCP OAuth flow's login page.
import { env } from '@just-taste/core'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { magicLinksOn } from '@/auth/options'
import { isOAuthRequest, returnTo, signInPageWith } from '@/auth/return-to'
import { currentViewer } from '../_actions/session.ts'
import { SignInForm } from './form.tsx'

export const metadata: Metadata = { title: 'Sign in' }

type Params = Record<string, string | string[] | undefined>

export default async function SignIn({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  const next = returnTo(params)
  if (await currentViewer()) redirect(next)
  const e = env()
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-20">
      <div className="flex flex-col gap-1">
        <h1 className="text-title weight-semibold">Sign in</h1>
        <p className="text-body text-muted-foreground">
          {isOAuthRequest(params)
            ? 'Sign in to let your AI client use your just-taste library.'
            : 'Save references, keep collections, and react to the library.'}
        </p>
      </div>
      <SignInForm
        google={Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET)}
        github={Boolean(e.GITHUB_CLIENT_ID && e.GITHUB_CLIENT_SECRET)}
        magicLink={magicLinksOn(e)}
        next={next}
        magicLinkCallback={signInPageWith(params)}
        error={typeof params.error === 'string' ? params.error : undefined}
      />
    </main>
  )
}
