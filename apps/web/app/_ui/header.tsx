// The site's one bar: the mark, the places, and who is signed in. Neutral, so the pictures carry the page.
import Link from 'next/link'
import type { Viewer } from '../_actions/session.ts'
import { NavLink } from './nav-link.tsx'
import { UserMenu } from './user-menu.tsx'

export function Header({ user }: { user: Viewer | null }) {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
      <div className="flex h-14 items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="text-body weight-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
          just-taste
        </Link>
        <nav aria-label="Main" className="flex flex-1 items-center gap-4 text-body">
          <NavLink href="/library">Library</NavLink>
          {user && <NavLink href="/saves">My saves</NavLink>}
          {user && <NavLink href="/collections">Collections</NavLink>}
          {user?.isAdmin && <NavLink href="/review">Review</NavLink>}
        </nav>
        {user ? (
          <UserMenu name={user.name} email={user.email} />
        ) : (
          <Link
            href="/sign-in"
            className="rounded-lg bg-foreground px-3 py-1.5 text-caption weight-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  )
}
