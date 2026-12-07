// Applies the committed migrations to DATABASE_URL (Vercel builds run this before `next build`).
import { env } from '@just-taste/core'
import { connect, migrate } from './client.ts'

const url = env().DATABASE_URL
await migrate(await connect(url), url)
console.log('migrated')
process.exit(0)
