# just-taste

A design reference library that an agent (the **Curator**) keeps filling, plus private **Saves** for every user, an MCP server and an installable skill. Terms: [GLOSSARY.md](GLOSSARY.md).

## Commands (Bun 1.4.5, `bun.lock`)

- Install: `bun install`
- Run locally: `bun dev` (Next on http://localhost:3000, PGlite database in `apps/web/.pglite`)
- Type-check: `bun run check`
- Test: `bun run test`
- Lint: `bun run lint`
- Format: `bun run format` (check only: `bun run format:check`)
- Database migrations: edit `packages/db/schema/library.ts`, then `bun run db:generate`; apply with `bun --cwd packages/db migrate`
- Auth schema: `cd apps/web && bunx auth@1.7.30 generate --config scripts/auth-schema.ts --output ../../packages/db/schema/auth.ts` (never hand-edit `auth.ts`)
- Curator on the seed list: `bun run pipeline:seed`
- Curator into production from this machine (local Chrome, Z.ai models, production database and Blob): `bun run curate:prod daily`. Needs `ZAI_API_KEY` in `.env.local` and a gitignored `.env.curator.local` with production's `DATABASE_URL` and `BLOB_READ_WRITE_TOKEN`; see `.env.example`.
- End-to-end: `bun --cwd apps/web e2e`

## Layout

- `packages/core`: domain types (zod), the tag taxonomy, `env()`, and the contracts in `contracts.ts` that other packages implement.
- `packages/db`: Drizzle schema (Postgres + pgvector), migrations, the client, search.
- `packages/ingest`: resolvers (web, X, Pinterest, Dribbble, upload) that produce a Capture.
- `packages/pipeline`: the Curator (discover → capture → judge → tag/embed → publish) and Saves.
- `apps/web`: Next.js 16 app: library UI, saves, sign-in, `/api/mcp`, workflow routes.
- `skills/just-taste`: the agent skill (`npx skills add justAnArthur/just-taste`).

## Rules

- Read the environment only through `env()` from `@just-taste/core`.
- Import other packages by name (`@just-taste/db`), never by relative path, and only through their `index.ts`.
- No folder holds more than 12 files of its own.
- `no-explicit-any` is an error. No empty catch blocks.
- Commits: Conventional Commits with a scope from a package's `properties.gitCommitScopeRelatedNames` (`core`, `db`, `ingest`, `pipeline`, `web`, `mcp`, `skill`). No AI co-author trailers.
- Keep `experimental.turbopackFileSystemCacheForDev: false` in `next.config.ts`.
- Worktrees live in `.worktrees/`.
