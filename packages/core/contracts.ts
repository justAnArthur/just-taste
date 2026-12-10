// The seams between packages. Step owners implement these; callers depend only on them.
import type { Captured, Item, SearchQuery, Tags, Verdict } from './types.ts'

/** Turns something a user pasted (a URL) or an agent found into a capture. One per platform; the first that `matches` wins. */
export interface Resolver {
  name: string
  matches(url: URL): boolean
  resolve(url: URL): Promise<Captured>
}

/** Ingest: the entry point for saves and for the pipeline's capture step (packages/ingest implements it). */
export interface Ingest {
  fromUrl(url: string): Promise<Captured>
  fromUpload(bytes: Uint8Array, filename: string): Promise<Captured>
}

/** The judge and the tagger, both vision models (packages/pipeline implements them). */
export interface Judge {
  judge(captured: Captured, context: { rubric: string; liked: Item[]; disliked: Item[] }): Promise<Verdict>
}
export interface Tagger {
  tag(captured: Captured): Promise<{ title: string; description: string; tags: Tags }>
}

/** Vectors in one multimodal space (EMBEDDING_DIMENSIONS). */
export interface Embedder {
  image(bytes: Uint8Array, contentType: string): Promise<number[]>
  text(text: string): Promise<number[]>
}

/** Where media goes: Vercel Blob, or `.blob/` locally. Returns a URL the browser can load. */
export interface MediaStore {
  put(key: string, bytes: Uint8Array, contentType: string, access: 'public' | 'private'): Promise<string>
  /** Deletes stored media by the URLs `put` returned. */
  remove(urls: string[]): Promise<void>
}

export interface Facets {
  styles: Record<string, number>
  sections: Record<string, number>
  kinds: Record<string, number>
}

/** One page of results. */
export interface Page<T> {
  items: T[]
  nextCursor: string | null
  /** Words matched nothing, so these are only the closest looks (one page, no more). */
  approximate?: boolean
}

/** Search over items, by words, by look and by filters (packages/db implements it; the web UI and the MCP server call it). */
export interface SearchService {
  search(query: SearchQuery, viewerId: string | null): Promise<Page<Item>>
  similar(itemId: string, viewerId: string | null, limit?: number): Promise<Item[]>
  get(itemId: string, viewerId: string | null): Promise<Item | null>
  /** The sections cut from a site. */
  sectionsOf(siteId: string, viewerId: string | null): Promise<Item[]>
  /**
   * Counts for the filter pills, under the query's other filters: a style's count is how many items the grid would show
   * with that style chosen, a section's how many sections of that kind match the chosen styles, a kind's how many items
   * of that kind match them.
   */
  facets(query: SearchQuery, viewerId: string | null): Promise<Facets>
}

/** Saving an item for a user: ingest, tag, embed, store; private, no judging. Shared by the web UI and the MCP server. */
export interface Saves {
  saveUrl(userId: string, url: string, note?: string): Promise<Item>
  saveUpload(userId: string, bytes: Uint8Array, filename: string, note?: string): Promise<Item>
}
