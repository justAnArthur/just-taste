// The front door. Every picture is the library's own and wears the Judge's score; every figure is read from the
// database at render. Direction and references: .just-taste/ in the repository.
import { appUrl, env } from '@just-taste/core'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { cutSite, judgedCounts, libraryPage, libraryScores, toQuery } from '@/library'
import { mcpResource } from '@/mcp/handler'
import { Command } from './_landing/command.tsx'
import { Entry } from './_landing/entry.tsx'
import { ScoreScale } from './_landing/scale.tsx'
import { Shot, shortTitle } from './_landing/shot.tsx'
import { SectionStrip } from './_landing/strip.tsx'

const SKILL = 'npx skills add justAnArthur/just-taste'
const NEWEST = 8
// Filters, not words: they answer the same with or without the embedding gateway, so the demo never shows a miss.
const QUERIES = [
  { styles: ['brutalist' as const], label: "styles: ['brutalist']" },
  { styles: ['photographic' as const], label: "styles: ['photographic']" },
  { styles: ['typographic' as const, 'light' as const], label: "styles: ['typographic', 'light']" },
]
const TOOLS = [
  ['search_designs', 'words, a style or a section in; pictures and ids out'],
  ['view_design', 'the capture itself, desktop or phone, so it judges with its own eyes'],
  ['get_design', 'exact hex values, font names, motion and the list of sections'],
  ['page_sections', 'one site’s sections in page order, to study its rhythm'],
] as const

const heading = 'text-[clamp(2rem,1rem+2.8vw,3.5rem)] leading-[1.02] tracking-[-0.03em] weight-semibold text-balance'
const text = 'max-w-[62ch] text-[1.125rem] leading-[1.55]'
const button =
  'inline-flex min-h-12 items-center justify-center rounded-lg px-5 text-[1rem] weight-medium outline-none transition-opacity duration-150 hover:opacity-85 focus-visible:ring-2 focus-visible:ring-focus-ring'
const link = 'underline decoration-current/30 underline-offset-4 hover:decoration-current'

/** A claim's section on the page's spine: its name in the left quarter, its proof in the rest (Work & Co). */
function Claim({ id, name, title, children }: { id: string; name: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid grid-cols-1 gap-x-6 gap-y-3 px-[var(--margin)] lg:grid-cols-12">
      <p className="text-[1.125rem] leading-[1.2] lg:col-span-3 lg:pt-3">{name}</p>
      <div className="flex min-w-0 flex-col gap-8 lg:col-span-9">
        <h2 id={id} className={heading}>
          {title}
        </h2>
        {children}
      </div>
    </section>
  )
}

const median = (sorted: number[]) => sorted[Math.floor(sorted.length / 2)] ?? 0

export default async function Landing() {
  const e = env()
  const mcp = mcpResource(appUrl(e))
  const [{ items }, scores, judged, cut, ...answers] = await Promise.all([
    libraryPage(toQuery({ kind: 'site', styles: [] }, 'library')),
    libraryScores(),
    judgedCounts(),
    cutSite(),
    ...QUERIES.map(({ styles }) => libraryPage(toQuery({ kind: 'site', styles }, 'library'))),
  ])
  const newest = items.filter(item => item.imageUrl).slice(0, NEWEST)
  // The record shown in full: a recent site the Curator read the most from, other than the one cut into parts.
  const featured = items.find(item => item.tags.palette.length >= 3 && item.tags.fonts.length > 0 && item.id !== cut?.site.id) ?? newest[0]
  const count = scores.length

  return (
    <main className="flex flex-col gap-[6.5rem] pb-24 [--margin:clamp(1.25rem,3vw,2.5rem)] lg:gap-44 lg:pb-32">
      <section aria-labelledby="hero" className="flex flex-col gap-10 pt-10 lg:gap-14 lg:pt-16">
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 px-[var(--margin)] lg:grid-cols-12">
          <h1
            id="hero"
            className="-ml-[0.05em] text-[clamp(2.75rem,1rem+7.2vw,8.5rem)] leading-[0.92] tracking-[-0.04em] weight-semibold text-balance lg:col-span-12"
          >
            Taste your agent can look up.
          </h1>
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-8 lg:col-start-4">
            <div className={`${text} flex flex-col gap-3`}>
              <p>just-taste is</p>
              <ol className="flex flex-col gap-3 pl-7 marker:text-muted-foreground" style={{ listStyleType: 'lower-alpha' }}>
                <li>
                  a library of real websites a vision model scored against a written rubric. Only {e.JUDGE_PUBLISH_AT} out of 10 and up gets in:{' '}
                  <strong className="weight-semibold">{count.toLocaleString('en')} sites</strong> so far, each cut into its hero, pricing, footer and other
                  parts.
                </li>
                <li>a skill and an MCP server, so your coding agent searches it, looks at the pictures and cites what it took before it writes any CSS.</li>
              </ol>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <Command text={SKILL} label="the install command" />
              </div>
              <Link href="/library" className={`${button} bg-foreground text-background`}>
                Browse the library
              </Link>
            </div>
          </div>
        </div>
        {newest.length > 0 && (
          <ul aria-label="Newest in the library" className="grid grid-cols-2 gap-x-3 gap-y-6 px-[var(--margin)] sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-4">
            {newest.map((item, index) => (
              <li key={item.id} className={index >= 6 ? 'hidden lg:block' : undefined}>
                <Shot item={item} eager sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" ratio="4 / 3" />
              </li>
            ))}
          </ul>
        )}
      </section>

      {count > 0 && (
        <Claim id="judged" name="Judged" title="Most of what it finds never shows.">
          <p className={text}>
            Every capture goes to the Judge with the rubric in force and the sites the admins liked. It scores what a thoughtful senior designer would bookmark
            to learn from. Under {e.JUDGE_REVIEW_AT} is dropped, {e.JUDGE_REVIEW_AT} to {e.JUDGE_PUBLISH_AT} waits for a person, and only {e.JUDGE_PUBLISH_AT}{' '}
            and up is published: {count.toLocaleString('en')} sites, from {scores[0]} to {scores.at(-1)}, half of them at {median(scores)} or above.
          </p>
          {judged.rejected + judged.review > 0 && (
            <dl className="grid grid-cols-3 gap-x-6 tabular-nums">
              {(
                [
                  ['dropped', judged.rejected],
                  ['waiting for an admin', judged.review],
                  ['published', judged.published],
                ] as const
              ).map(([verdict, n]) => (
                <div key={verdict} className="flex flex-col-reverse gap-1">
                  <dt className="text-[1rem] text-muted-foreground">{verdict}</dt>
                  <dd className="text-[clamp(2rem,1rem+2.8vw,3.5rem)] leading-none tracking-[-0.03em] weight-semibold">{n.toLocaleString('en')}</dd>
                </div>
              ))}
            </dl>
          )}
          <ScoreScale scores={scores} reviewAt={e.JUDGE_REVIEW_AT} publishAt={e.JUDGE_PUBLISH_AT} />
          {featured && (
            <div className="pt-10">
              <Entry item={featured} />
            </div>
          )}
        </Claim>
      )}

      {cut && (
        <div className="flex flex-col gap-10">
          <Claim id="cut" name="Cut into parts" title="Every site, cut where you’d build it.">
            <p className={text}>
              Each site is captured whole, at 1440 and 390 pixels wide, then cut into its sections, so your agent can ask for a pricing table instead of a whole
              page. This is{' '}
              <Link href={`/i/${cut.site.id}`} className={link}>
                {shortTitle(cut.site.title)}
              </Link>
              , in its own order.
            </p>
          </Claim>
          <SectionStrip site={cut.site} sections={cut.sections} />
        </div>
      )}

      <div className="landing-field py-24 lg:py-36">
        <Claim id="agent" name="Read by your agent" title="It searches before it designs.">
          <ul className="grid gap-x-6 gap-y-5 text-[1.125rem] leading-[1.45] sm:grid-cols-2">
            {TOOLS.map(([name, does]) => (
              <li key={name} className="flex flex-col gap-0.5">
                <code className="bg-transparent p-0 font-mono text-[1rem] weight-semibold [color:inherit]">{name}</code>
                <span className="opacity-80">{does}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-6 pt-6">
            <h3 className="text-[1.125rem] weight-semibold">Three searches, answered live</h3>
            {QUERIES.map((query, index) => {
              const results = answers[index]?.items.filter(item => item.imageUrl).slice(0, 4) ?? []
              if (results.length === 0) return null
              return (
                <div key={query.label} className="grid gap-3 lg:grid-cols-9 lg:gap-6">
                  <code className="bg-transparent p-0 font-mono text-[1rem] leading-snug [color:inherit] lg:col-span-3">{query.label}</code>
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-6">
                    {results.map(item => (
                      <li key={item.id}>
                        <Shot item={item} sizes="(min-width: 1024px) 12vw, (min-width: 640px) 25vw, 50vw" ratio="4 / 3" caption="none" />
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
          <div className="flex flex-col gap-3 pt-6">
            <p className={text}>
              Connect it to Claude Code with this line, or add the address below it to any client that speaks remote MCP. It signs in with OAuth the first time.
            </p>
            <div className="flex max-w-[44rem] flex-col gap-2">
              <Command text={`claude mcp add --transport http just-taste ${mcp}`} label="the Claude Code command" />
              <Command text={mcp} prompt="" label="the MCP server address" />
            </div>
          </div>
        </Claim>
      </div>

      <Claim id="yours" name="Yours" title="Your own picks rank first.">
        <p className={text}>
          Sign in and save any URL or screenshot you like. Saves stay private, are never judged, live in your collections, and your agent searches them ahead of
          the library.
        </p>
        <div>
          <Link href="/sign-in?next=/saves" className={`${button} bg-foreground text-background`}>
            Sign in with GitHub
          </Link>
        </div>
      </Claim>

      <div className="px-[var(--margin)]">
        <Link
          href="/library"
          className="group inline-block rounded-md text-[clamp(2.25rem,1rem+4.6vw,6rem)] leading-[0.98] tracking-[-0.035em] weight-semibold text-balance outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          All {count.toLocaleString('en')} sites in the library{' '}
          <span className="inline-block transition-transform duration-150 group-hover:translate-x-2">→</span>
        </Link>
      </div>
    </main>
  )
}
