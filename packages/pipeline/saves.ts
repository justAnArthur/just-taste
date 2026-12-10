// Saves: a user's own references, from a URL or an upload. Tagged and embedded like the library, never judged, private.
import type { Captured, Ingest, MediaStore, Saves, Tagger } from '@just-taste/core'
import { type Db, db as openDb } from '@just-taste/db'
import { ingest } from '@just-taste/ingest'
import { tagger } from './ai.ts'
import { mediaStore } from './media.ts'
import { type Embedding, modelEmbedding, persist } from './store.ts'

export interface SavesDeps {
  db: () => Promise<Db>
  ingest: Ingest
  tagger: Tagger
  media: MediaStore
  embedding: Embedding
}

export function createSaves(deps: SavesDeps): Saves {
  const save = async (userId: string, captured: Captured, note?: string) =>
    persist(
      await deps.db(),
      deps.media,
      captured,
      await deps.tagger.tag(captured),
      {
        origin: 'user',
        ownerId: userId,
        visibility: 'private',
        status: 'published',
        note: note?.trim() || null,
      },
      deps.embedding,
    )
  return {
    saveUrl: async (userId, url, note) => save(userId, await deps.ingest.fromUrl(url), note),
    saveUpload: async (userId, bytes, filename, note) => save(userId, await deps.ingest.fromUpload(bytes, filename), note),
  }
}

/** Saves with the real models, media store and database; the media store is chosen on first use. */
export const saves: Saves = createSaves({
  db: openDb,
  ingest,
  tagger,
  media: { put: (...args) => mediaStore().put(...args), remove: urls => mediaStore().remove(urls) },
  embedding: modelEmbedding,
})
