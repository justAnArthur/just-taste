// The library: items (public or someone's saves), the pipeline's candidates, collections, reactions, the rubric.
import { EMBEDDING_DIMENSIONS, KINDS, ORIGINS, PLATFORMS, STATUSES, VISIBILITIES, type Tags } from '@just-taste/core'
import { type AnyPgColumn, index, integer, jsonb, pgTable, primaryKey, real, smallint, text, timestamp, uniqueIndex, vector } from 'drizzle-orm/pg-core'
import { user } from './auth.ts'

const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()

export const item = pgTable(
  'item',
  {
    id: id(),
    kind: text('kind', { enum: KINDS }).notNull(),
    origin: text('origin', { enum: ORIGINS }).notNull(),
    ownerId: text('owner_id').references(() => user.id, { onDelete: 'cascade' }),
    visibility: text('visibility', { enum: VISIBILITIES }).notNull().default('public'),
    status: text('status', { enum: STATUSES }).notNull().default('candidate'),
    sourceUrl: text('source_url'),
    platform: text('platform', { enum: PLATFORMS }).notNull(),
    authorHandle: text('author_handle'),
    title: text('title').notNull(),
    description: text('description'),
    note: text('note'),
    tags: jsonb('tags').$type<Tags>().notNull().default({ styles: [], motion: [], palette: [], fonts: [], keywords: [] }),
    parentId: text('parent_id').references((): AnyPgColumn => item.id, { onDelete: 'cascade' }),
    score: real('score'),
    judgeReasons: text('judge_reasons'),
    phash: text('phash'),
    imageUrl: text('image_url'),
    mobileImageUrl: text('mobile_image_url'),
    videoUrl: text('video_url'),
    width: integer('width'),
    height: integer('height'),
    embeddingImage: vector('embedding_image', { dimensions: EMBEDDING_DIMENSIONS }),
    embeddingText: vector('embedding_text', { dimensions: EMBEDDING_DIMENSIONS }),
    createdAt: createdAt(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
  },
  table => [
    index('item_library_idx').on(table.status, table.visibility, table.publishedAt),
    index('item_owner_idx').on(table.ownerId, table.createdAt),
    index('item_parent_idx').on(table.parentId),
    index('item_phash_idx').on(table.phash),
    index('item_tags_idx').using('gin', table.tags),
    index('item_embedding_image_idx').using('hnsw', table.embeddingImage.op('vector_cosine_ops')),
    index('item_embedding_text_idx').using('hnsw', table.embeddingText.op('vector_cosine_ops')),
  ],
)

/** A URL the discovery step found, waiting for capture. Unique by its normalised URL (host + path, no query). */
export const candidate = pgTable(
  'candidate',
  {
    id: id(),
    url: text('url').notNull(),
    normalized: text('normalized').notNull(),
    discoveredFrom: text('discovered_from').notNull(),
    status: text('status', { enum: ['pending', 'captured', 'failed', 'skipped'] })
      .notNull()
      .default('pending'),
    attempts: smallint('attempts').notNull().default(0),
    error: text('error'),
    itemId: text('item_id').references(() => item.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  table => [uniqueIndex('candidate_normalized_idx').on(table.normalized), index('candidate_status_idx').on(table.status, table.createdAt)],
)

export const collection = pgTable(
  'collection',
  {
    id: id(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    visibility: text('visibility', { enum: VISIBILITIES }).notNull().default('private'),
    createdAt: createdAt(),
  },
  table => [index('collection_owner_idx').on(table.ownerId)],
)

export const collectionItem = pgTable(
  'collection_item',
  {
    collectionId: text('collection_id')
      .notNull()
      .references(() => collection.id, { onDelete: 'cascade' }),
    itemId: text('item_id')
      .notNull()
      .references(() => item.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  table => [primaryKey({ columns: [table.collectionId, table.itemId] })],
)

/** A like (1) or a dislike (-1). An admin's reactions are the judge's taste examples. */
export const reaction = pgTable(
  'reaction',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    itemId: text('item_id')
      .notNull()
      .references(() => item.id, { onDelete: 'cascade' }),
    value: smallint('value').notNull(),
    createdAt: createdAt(),
  },
  table => [primaryKey({ columns: [table.userId, table.itemId] }), index('reaction_item_idx').on(table.itemId)],
)

/** The taste rubric the judge scores against; the newest version is in force. */
export const rubric = pgTable('rubric', {
  version: integer('version').primaryKey(),
  body: text('body').notNull(),
  createdAt: createdAt(),
})
