// The search the MCP tools use. The one place that will pick up the pipeline's text embedder.
import type { SearchService } from '@just-taste/core'
import { createSearch, type Db, type EmbedText } from '@just-taste/db'

// TODO: when @just-taste/pipeline exports `embedText`, import it here so words find a look:
//   import * as pipeline from '@just-taste/pipeline'
//   const embedText = 'embedText' in pipeline ? (pipeline.embedText as EmbedText) : undefined
// Until then words match titles, descriptions and tags.
const embedText: EmbedText | undefined = undefined

export function searchOver(database: Db): SearchService {
  return createSearch(database, embedText)
}
