// The site's one bar: the mark, the places, and who is signed in. A plain solid bar in the page's own type, so the
// pictures carry the page (DESIGN.md: navigation).
import Link from 'next/link'
import type { Viewer } from '../_actions/session.ts'
import { NavLink } from './nav-link.tsx'
import { UserMenu } from './user-menu.tsx'

export function Header({ user }: { user: Viewer | null }) {
  return (
    <header className="sticky top-0 z-20 bg-background">
      <div className="jt-label flex h-16 items-center gap-6 px-[var(--jt-margin)]">
        <Link href="/" className="jt-link weight-semibold tracking-[-0.01em] no-underline">
          just-taste
        </Link>
        <nav aria-label="Main" className="flex flex-1 items-center gap-5 overflow-x-auto">
          <NavLink href="/library">Library</NavLink>
          {user && <NavLink href="/saves">My saves</NavLink>}
          {user && <NavLink href="/collections">Collections</NavLink>}
          {user?.isAdmin && <NavLink href="/review">Review</NavLink>}
        </nav>
        {user ? (
          <UserMenu name={user.name} email={user.email} />
        ) : (
          <Link href="/sign-in" className="jt-button jt-button-dense min-h-10 px-4">
            Sign in
          </Link>
        )}
      </div>
    </header>
  )
}
