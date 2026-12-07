// The database: Postgres with pgvector through Drizzle. Neon in deployments; PGlite (in-process Postgres) locally and in tests.
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { env } from '@just-taste/core'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import * as schema from './schema/index.ts'

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>

/** The committed migrations, next to this file. */
const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), 'drizzle')

/** A database at `url`: `pglite://<dir>` (or `pglite://memory`) runs Postgres with pgvector in this process. */
export async function connect(url: string): Promise<Db> {
  if (url.startsWith('pglite://')) {
    const { PGlite } = await import('@electric-sql/pglite')
    const { vector } = await import('@electric-sql/pglite-pgvector')
    const { drizzle } = await import('drizzle-orm/pglite')
    const dir = url.slice('pglite://'.length)
    const client = new PGlite({ dataDir: dir === 'memory' ? undefined : dir, extensions: { vector } })
    return drizzle(client, { schema }) as unknown as Db
  }
  const { default: postgres } = await import('postgres')
  const { drizzle } = await import('drizzle-orm/postgres-js')
  return drizzle(postgres(url, { prepare: false }), { schema }) as unknown as Db
}

/** Applies the committed migrations. */
export async function migrate(db: Db, url: string, folder = MIGRATIONS): Promise<void> {
  const { migrate: run } = await (url.startsWith('pglite://') ? import('drizzle-orm/pglite/migrator') : import('drizzle-orm/postgres-js/migrator'))
  await run(db as never, { migrationsFolder: folder })
}

/** Kept on globalThis: Next bundles route handlers and pages apart, and they must share one (PGlite) database. */
const shared = globalThis as { justTasteDb?: Promise<Db> }

/** This process's database, opened once. A local PGlite one is migrated on open. */
export const db = (): Promise<Db> =>
  (shared.justTasteDb ??= open(env().DATABASE_URL).catch(error => {
    shared.justTasteDb = undefined
    throw error
  }))

async function open(url: string): Promise<Db> {
  const database = await connect(url)
  if (url.startsWith('pglite://')) await migrate(database, url)
  return database
}

/** A fresh, migrated, in-memory database, for tests. */
export async function memoryDb(): Promise<Db> {
  const memory = await connect('pglite://memory')
  await migrate(memory, 'pglite://memory')
  return memory
}
