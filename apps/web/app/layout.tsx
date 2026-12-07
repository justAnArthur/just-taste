import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: 'just-taste',
  description: 'A design reference library an agent keeps filling with good websites, sections and interactions, plus your own saves.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-background text-foreground font-sans antialiased">{children}</body>
    </html>
  )
}
