// Stub: the pipeline agent implements `ingest` (packages/core contracts.ts → Ingest) and the per-platform resolvers here.
import type { Captured, Ingest } from '@just-taste/core'

const notYet = (what: string): Promise<Captured> => Promise.reject(new Error(`ingest.${what} is not implemented yet`))

export const ingest: Ingest = {
  fromUrl: () => notYet('fromUrl'),
  fromUpload: () => notYet('fromUpload'),
}
