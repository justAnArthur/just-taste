import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { currentViewer } from './_actions/session.ts'
import { Footer } from './_ui/footer.tsx'
import { Header } from './_ui/header.tsx'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'just-taste', template: '%s · just-taste' },
  description: 'A design reference library an agent keeps filling with good websites, sections and interactions, plus your own saves.',
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await currentViewer()
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col bg-background text-foreground font-sans antialiased">
        <Header user={user} />
        {children}
        <Footer />
      </body>
    </html>
  )
}
