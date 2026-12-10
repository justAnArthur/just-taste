// The site's close: what it is in a line, the ways in, the source. Quiet, at text size (rsms's closing links).
import Link from 'next/link'

export function Footer() {
  return (
    <footer className="jt-label mt-auto flex flex-col gap-4 px-[var(--jt-margin)] pb-10 pt-[var(--jt-section-gap)] text-muted-foreground sm:flex-row sm:items-baseline sm:justify-between">
      <p>
        <span className="weight-semibold text-foreground">just-taste</span> · a design library an agent keeps judging
      </p>
      <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
        <Link href="/library" className="jt-link">
          Library
        </Link>
        <Link href="/#agent" className="jt-link">
          Connect your agent
        </Link>
        <a href="https://github.com/justAnArthur/just-taste" className="jt-link">
          Source on GitHub
        </a>
      </nav>
    </footer>
  )
}
