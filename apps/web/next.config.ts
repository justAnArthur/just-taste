import type { NextConfig } from 'next'
import { withWorkflow } from 'workflow/next'

const config: NextConfig = {
  // AGENTS.md is ours; don't let next dev rewrite it.
  agentRules: false,
  // The workspace packages ship TypeScript source.
  transpilePackages: ['@just-taste/core', '@just-taste/db', '@just-taste/ingest', '@just-taste/pipeline'],
  // PGlite (local development and tests) loads its own WebAssembly; don't bundle it.
  serverExternalPackages: ['@electric-sql/pglite', '@electric-sql/pglite-pgvector', 'sharp'],
  // The curator reads its seed list, rubric and denylist from files next to its code, which tracing can't see.
  outputFileTracingIncludes: { '/*': ['../../packages/pipeline/data/*'] },
  // ItemImage asks for 90: screenshots are mostly type and hairlines.
  images: { remotePatterns: [{ protocol: 'https', hostname: '*.public.blob.vercel-storage.com' }], qualities: [90] },
  experimental: {
    agentUpgrade: false,
    // Saves upload screenshots through a server action.
    serverActions: { bodySizeLimit: '10mb' },
    // The Turbopack dev cache grows by gigabytes; keep it off.
    turbopackFileSystemCacheForDev: false,
  },
}

export default withWorkflow(config)
