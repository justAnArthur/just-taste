// Serves local media (apps/web/.blob) in development, when there is no Vercel Blob. Keys can't leave the folder.
import { readFile } from 'node:fs/promises'
import { env } from '@just-taste/core'
import { localMediaRoot, mediaPath } from '@just-taste/pipeline'

const TYPES: Record<string, string> = {
  webp: 'image/webp',
  avif: 'image/avif',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webm: 'video/webm',
  mp4: 'video/mp4',
}

export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  if (env().BLOB_READ_WRITE_TOKEN) return new Response('Not found', { status: 404 })
  const { key } = await params
  const path = mediaPath(localMediaRoot(), key.join('/'))
  if (!path) return new Response('Bad key', { status: 400 })
  try {
    const bytes = await readFile(path)
    const type = TYPES[path.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream'
    return new Response(bytes, {
      headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' },
    })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Response('Not found', { status: 404 })
    throw error
  }
}
