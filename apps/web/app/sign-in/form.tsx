'use client'
import Button from '@justanarthur/modo-ui/components/actions/button'
import Input from '@justanarthur/modo-ui/components/inputs/input'
import { type FormEvent, useState } from 'react'
import { authClient } from '@/auth/client'

interface SignInFormProps {
  google: boolean
  github: boolean
  /** Off on deployments without a mailer. */
  magicLink: boolean
  /** Where a social sign-in comes back to. */
  next: string
  /** Where the magic link lands: this page again, which sends the user on. */
  magicLinkCallback: string
  error?: string
}

export function SignInForm({ google, github, magicLink, next, magicLinkCallback, error: initialError }: SignInFormProps) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState(initialError ? 'That sign-in didn’t work. Try again.' : null)
  const [provider, setProvider] = useState<string | null>(null)

  async function sendLink(event: FormEvent) {
    event.preventDefault()
    setState('sending')
    setError(null)
    const { error } = await authClient.signIn.magicLink({ email, callbackURL: magicLinkCallback })
    if (error) {
      setState('idle')
      setError(error.message ?? 'Couldn’t send the link.')
    } else setState('sent')
  }

  async function social(name: 'google' | 'github') {
    setProvider(name)
    setError(null)
    const { error } = await authClient.signIn.social({ provider: name, callbackURL: next })
    if (error) {
      setProvider(null)
      setError(error.message ?? 'Couldn’t start that sign-in.')
    }
  }

  if (state === 'sent')
    return (
      <p role="status" className="rounded-lg bg-muted p-4 text-body">
        Check <strong>{email}</strong> for a sign-in link.
      </p>
    )

  return (
    <div className="flex flex-col gap-4">
      {(google || github) && (
        <div className="flex flex-col gap-2">
          {google && (
            <Button variant="outline" loading={provider === 'google'} onClick={() => social('google')}>
              Continue with Google
            </Button>
          )}
          {github && (
            <Button variant="outline" loading={provider === 'github'} onClick={() => social('github')}>
              Continue with GitHub
            </Button>
          )}
          {magicLink && <p className="text-center text-caption text-muted-foreground">or</p>}
        </div>
      )}
      {magicLink && (
        <form onSubmit={sendLink} className="flex flex-col gap-2">
          <label htmlFor="email" className="text-caption text-muted-foreground">
            Email
          </label>
          <Input
            id="email"
            name="email"
            type="email"
            variant="bordered"
            required
            autoComplete="email"
            value={email}
            onValueChange={setEmail}
            placeholder="you@example.com"
          />
          <Button type="submit" loading={state === 'sending'}>
            Email me a link
          </Button>
        </form>
      )}
      {!magicLink && !google && !github && <p className="text-body text-muted-foreground">Sign-in isn’t set up on this deployment yet.</p>}
      {error && (
        <p role="alert" className="text-caption text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
