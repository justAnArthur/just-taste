'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const path = usePathname()
  // An item page belongs to the library.
  const on = path.startsWith(href) || (href === '/library' && path.startsWith('/i/'))
  return (
    <Link
      href={href}
      aria-current={on ? 'page' : undefined}
      className={`shrink-0 rounded outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus-ring ${on ? 'text-foreground underline decoration-current/40 underline-offset-[6px]' : 'text-muted-foreground hover:text-foreground'}`}
    >
      {children}
    </Link>
  )
}
