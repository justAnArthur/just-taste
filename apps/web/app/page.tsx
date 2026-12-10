// The front door: what just-taste is, the newest of the library as proof, and the three ways in (the skill, the MCP
// server, the library with private saves).
import { appUrl } from '@just-taste/core'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { libraryPage, toQuery } from '@/library'
import { mcpResource } from '@/mcp/handler'
import { Command } from './_landing/command.tsx'
import { Wall } from './_landing/wall.tsx'

const SKILL = 'npx skills add justAnArthur/just-taste'
const WALL_SIZE = 12

export default async function Landing() {
  const mcp = mcpResource(appUrl())
  // The library's own cached first page of whole sites, so the landing costs no extra query.
  const { items } = await libraryPage(toQuery({ kind: 'site', styles: [] }, 'library'))
  const wall = items.filter(item => item.imageUrl).slice(0, WALL_SIZE)

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col px-4 sm:px-6">
      <section className="grid gap-8 pb-10 pt-12 sm:pt-16 lg:grid-cols-12 lg:items-end lg:gap-12 lg:pb-14 lg:pt-20">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          <p className="font-mono text-micro uppercase tracking-[0.14em] text-muted-foreground">A design library your agent reads</p>
          <h1 className="max-w-[14ch] text-[clamp(2.75rem,6.4vw,5.5rem)] leading-[0.95] tracking-[-0.035em] weight-semibold">
            Design from references, not defaults.
          </h1>
        </div>
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
          <div className="flex flex-col gap-3 text-body text-muted-foreground">
            <p>
              Ask a model to make it look good and you get the average of everything it has seen. just-taste is a library of good websites, cut into heroes,
              pricing tables and footers, that a curator agent keeps filling and judging.
            </p>
            <p>Your coding agent searches it before it designs, so every choice traces back to real work.</p>
          </div>
          <Command text={SKILL} label="the install command" />
          <Link
            href="/library"
            className="inline-flex items-center justify-center gap-1.5 self-start rounded-lg bg-foreground px-4 py-2.5 text-caption weight-medium text-background outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            Browse the library <span aria-hidden>→</span>
          </Link>
        </div>
      </section>

      {wall.length > 0 && (
        <section aria-labelledby="newest" className="flex flex-col gap-4 border-t border-border pt-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="newest" className="font-mono text-micro uppercase tracking-[0.14em] text-muted-foreground">
              Newest in the library
            </h2>
            <Link
              href="/library"
              className="rounded text-caption text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              See all <span aria-hidden>→</span>
            </Link>
          </div>
          <Wall items={wall} />
        </section>
      )}

      <section aria-labelledby="ways-in" className="flex flex-col gap-8 py-20 sm:py-24">
        <h2 id="ways-in" className="text-[clamp(1.75rem,3.5vw,2.75rem)] leading-[1.05] tracking-[-0.025em] weight-semibold">
          Three ways in. Use one, or all of them.
        </h2>
        <ol className="flex flex-col">
          <Step n="01" title="Give your agent the skill">
            <p>It searches the library, looks at the best matches and writes an art direction, citing what it saw, before it builds.</p>
            <Command text={SKILL} label="the install command" />
          </Step>
          <Step n="02" title="Connect the library over MCP">
            <p>For Claude Code, Cursor or any client that speaks remote MCP. It signs in with OAuth the first time, so your saves come along.</p>
            <Command text={`claude mcp add --transport http just-taste ${mcp}`} label="the Claude Code command" />
            <Command text={mcp} prompt="" label="the MCP server URL" />
          </Step>
          <Step n="03" title="Browse, and keep your own">
            <p>
              Filter the library by style and section. Sign in to save any URL or screenshot privately, group saves into collections, and let your agent search
              them too.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/library"
                className="rounded-lg bg-foreground px-3.5 py-2 text-caption weight-medium text-background outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                Open the library
              </Link>
              <Link
                href="/sign-in?next=/saves"
                className="rounded-lg border border-border px-3.5 py-2 text-caption weight-medium outline-none transition hover:bg-muted focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                Sign in with GitHub
              </Link>
            </div>
          </Step>
        </ol>
      </section>
    </main>
  )
}

/** One row: the number and title on the left, what to read and paste on the right. */
function Step({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <li className="grid gap-4 border-t border-border py-8 text-body text-muted-foreground lg:grid-cols-12 lg:gap-12">
      <div className="flex items-baseline gap-4 lg:col-span-5">
        <span className="font-mono text-micro tracking-[0.14em]">{n}</span>
        <h3 className="text-subtitle weight-semibold tracking-tight text-foreground">{title}</h3>
      </div>
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">{children}</div>
    </li>
  )
}
