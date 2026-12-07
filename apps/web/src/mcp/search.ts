// The search the MCP tools use. Same embedder as the library UI.
import { env, type SearchService } from '@just-taste/core'
import { createSearch, type Db, type EmbedText } from '@just-taste/db'

import { embedText as pipelineEmbedText } from '@just-taste/pipeline'

/** Words find a look through the gateway when one is reachable (a key locally, OIDC on Vercel); else they match text. */
const embedText: EmbedText | undefined = env().AI_GATEWAY_API_KEY || env().VERCEL_ENV ? pipelineEmbedText : undefined

export function searchOver(database: Db): SearchService {
  return createSearch(database, embedText)
}
