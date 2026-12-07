// The one SearchService for this process, over this process's database.
import { env, type SearchService } from '@just-taste/core'
import { createSearch, db, type EmbedText } from '@just-taste/db'

import { embedText as pipelineEmbedText } from '@just-taste/pipeline'

/** Words find a look through the gateway when one is reachable (a key locally, OIDC on Vercel); else they match text. */
const embedText: EmbedText | undefined = env().AI_GATEWAY_API_KEY || env().VERCEL_ENV ? pipelineEmbedText : undefined

const shared = globalThis as { justTasteSearch?: Promise<SearchService> }

export const search = (): Promise<SearchService> => (shared.justTasteSearch ??= db().then(database => createSearch(database, embedText)))
