'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const path = usePathname()
  const on = href === '/' ? path === '/' || path.startsWith('/i/') : path.startsWith(href)
  return (
    <Link
      href={href}
      aria-current={on ? 'page' : undefined}
      className={`rounded outline-none transition focus-visible:ring-2 focus-visible:ring-focus-ring ${on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
    >
      {children}
    </Link>
  )
}
