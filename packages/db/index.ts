export * as schema from './schema/index.ts'
export { type Db, connect, db, memoryDb, migrate } from './client.ts'
export { type EmbedText, createSearch, itemColumns, toItem, visibleTo } from './search.ts'
