// Seeds the end-to-end database: a fresh PGlite directory with a few published items, a site with a section, and one
// item waiting for review. Images are inline SVG placeholders, so nothing needs the media store.
// Usage: bun e2e/seed.ts <pglite dir>
import { rmSync } from 'node:fs'
import { type Tags } from '@just-taste/core'
import { connect, migrate, schema } from '@just-taste/db'

const placeholder = (label: string, background: string, width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${background}"/><text x="50%" y="50%" fill="#fff" font-family="sans-serif" font-size="48" text-anchor="middle">${label}</text></svg>`,
  )}`

const tags = (patch: Partial<Tags>): Tags => ({ styles: [], motion: [], palette: [], fonts: [], keywords: [], ...patch })

const base = { origin: 'agent' as const, platform: 'web' as const, status: 'published' as const, score: 8.1, width: 1200, height: 900, publishedAt: new Date() }

export const SEEDED = [
  {
    ...base,
    id: 'e2e-noir',
    kind: 'site' as const,
    title: 'Noir Studio',
    description: 'A dark portfolio with a giant serif headline.',
    sourceUrl: 'https://noir.example.com',
    imageUrl: placeholder('Noir', '#111111', 1200, 900),
    tags: tags({ styles: ['dark', 'editorial'], palette: ['#111111', '#f5f5f0'], fonts: ['GT Sectra'], keywords: ['serif headline'] }),
  },
  {
    ...base,
    id: 'e2e-noir-hero',
    kind: 'section' as const,
    parentId: 'e2e-noir',
    title: 'Noir Studio hero',
    imageUrl: placeholder('Hero', '#222222', 1200, 600),
    height: 600,
    tags: tags({ styles: ['dark'], section: 'hero' }),
  },
  {
    ...base,
    id: 'e2e-bloom',
    kind: 'site' as const,
    title: 'Bloom Pricing',
    description: 'Soft gradients and a three-tier pricing table.',
    sourceUrl: 'https://bloom.example.com/pricing',
    imageUrl: placeholder('Bloom', '#c06cf0', 1200, 1400),
    height: 1400,
    tags: tags({ styles: ['gradient', 'playful'], section: 'pricing', palette: ['#c06cf0', '#ffd6e0'] }),
  },
  {
    ...base,
    id: 'e2e-grid',
    kind: 'interaction' as const,
    platform: 'x' as const,
    authorHandle: 'motionfolk',
    title: 'Marquee grid hover',
    sourceUrl: 'https://x.com/motionfolk/status/1',
    imageUrl: placeholder('Grid', '#2b6cb0', 1200, 900),
    tags: tags({ styles: ['minimal', 'grid'], motion: ['hover', 'marquee'] }),
  },
  {
    ...base,
    id: 'e2e-pending',
    kind: 'site' as const,
    status: 'review' as const,
    publishedAt: null,
    title: 'Pending Atelier',
    score: 7.1,
    judgeReasons: 'Confident type, but the hero crops awkwardly on mobile.',
    sourceUrl: 'https://atelier.example.com',
    imageUrl: placeholder('Pending', '#8a6d3b', 1200, 900),
    tags: tags({ styles: ['luxury'] }),
  },
]

if (import.meta.main) {
  const dir = process.argv[2]
  if (!dir) throw new Error('usage: bun e2e/seed.ts <pglite dir>')
  rmSync(dir, { recursive: true, force: true })
  // Next's data cache outlives the dev server; a fresh database needs it gone too, or pages show the last run's items.
  rmSync('.next/dev/cache/fetch-cache', { recursive: true, force: true })
  const url = `pglite://${dir}`
  const db = await connect(url)
  await migrate(db, url)
  await db.insert(schema.item).values(SEEDED)
  // PGlite keeps the directory locked while open; the dev server opens it next.
  await (db as unknown as { $client: { close(): Promise<void> } }).$client.close()
  console.log(`seeded ${SEEDED.length} items into ${dir}`)
}
