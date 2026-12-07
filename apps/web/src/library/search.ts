// The one SearchService for this process, over this process's database.
import type { SearchService } from '@just-taste/core'
import { createSearch, db, type EmbedText } from '@just-taste/db'

// TODO(pipeline): pass the pipeline's text embedder here once it exists, so words find a look:
//   import { embedText } from '@just-taste/pipeline'
const embedText: EmbedText | undefined = undefined

const shared = globalThis as { justTasteSearch?: Promise<SearchService> }

export const search = (): Promise<SearchService> => (shared.justTasteSearch ??= db().then(database => createSearch(database, embedText)))
