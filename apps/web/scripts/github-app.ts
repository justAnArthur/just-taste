// `bun scripts/github-app.ts --url https://<production host> [--org <org>] [--name just-taste]`
//
// Registers the GitHub App that signs people in, through GitHub's manifest flow: a page on localhost sends the
// manifest to GitHub, you press "Create GitHub App", GitHub sends you back here, and the App's client id and secret
// are written to apps/web/.env.local (gitignored), never printed. It asks for no permissions: sign-in only.
import { randomBytes } from 'node:crypto'
import { appendFile, chmod } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({ options: { url: { type: 'string' }, org: { type: 'string' }, name: { type: 'string', default: 'just-taste' } } })
if (!values.url) throw new Error('give --url, the production origin, e.g. --url https://just-taste-three.vercel.app')
const origin = new URL(values.url).origin
const port = 3999
const local = `http://127.0.0.1:${port}`
/** Ties GitHub's redirect to this run: a code arriving without it is refused. */
const state = randomBytes(16).toString('hex')

const manifest = {
  name: values.name,
  url: origin,
  description: 'Sign in to just-taste, a design reference library.',
  public: true,
  callback_urls: [`${origin}/api/auth/callback/github`, 'http://localhost:3000/api/auth/callback/github'],
  request_oauth_on_install: false,
  redirect_url: `${local}/done`,
  hook_attributes: { url: `${origin}/api/github/webhook`, active: false },
  default_permissions: {},
}

const target = values.org ? `https://github.com/organizations/${values.org}/settings/apps/new` : 'https://github.com/settings/apps/new'
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const page = `<!doctype html><meta charset="utf-8"><title>Register the GitHub App</title>
<form method="post" action="${target}?state=${state}"><input type="hidden" name="manifest" value="${escape(JSON.stringify(manifest))}">
<p>Registers <b>${escape(manifest.name)}</b> for ${escape(origin)}${values.org ? ` on ${escape(values.org)}` : ''}.</p><button>Continue to GitHub</button></form>`

const server = Bun.serve({
  port,
  hostname: '127.0.0.1',
  async fetch(request) {
    const url = new URL(request.url)
    if (url.pathname === '/') return new Response(page, { headers: { 'content-type': 'text/html' } })
    if (url.pathname !== '/done') return new Response('not found', { status: 404 })
    if (url.searchParams.get('state') !== state) return new Response('this redirect is not from this run', { status: 400 })
    const code = url.searchParams.get('code')
    if (!code) return new Response('GitHub sent no code', { status: 400 })
    const response = await fetch(`https://api.github.com/app-manifests/${code}/conversions`, {
      method: 'POST',
      headers: { accept: 'application/vnd.github+json' },
    })
    if (!response.ok) return new Response(`GitHub refused the code: ${response.status} ${await response.text()}`, { status: 502 })
    const app = (await response.json()) as { slug: string; html_url: string; client_id: string; client_secret: string }
    const file = join(import.meta.dir, '..', '.env.local')
    await appendFile(file, [`\n# The GitHub App ${app.slug} (${app.html_url})`, `GITHUB_CLIENT_ID=${app.client_id}`, `GITHUB_CLIENT_SECRET=${app.client_secret}`, ''].join('\n'), {
      mode: 0o600,
    })
    await chmod(file, 0o600)
    console.log(`Registered ${app.html_url}; its client id and secret are in ${file}.`)
    setTimeout(() => server.stop(), 500)
    return new Response(`Registered ${app.slug}. Its credentials are in apps/web/.env.local. You can close this tab.`)
  },
})
console.log(`Open ${local} and press "Continue to GitHub".`)
Bun.spawn(['open', local])
