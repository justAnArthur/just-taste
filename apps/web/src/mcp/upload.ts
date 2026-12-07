// Receives the bytes behind an upload link and hands them to Saves.
import type { Saves } from '@just-taste/core'
import type { Db } from '@just-taste/db'
import { readCapped } from '@just-taste/ingest'
import { consumeUploadToken, verifyUploadToken } from './upload-token.ts'

const MAX_BYTES = 25 * 1024 * 1024

export async function receiveUpload(request: Request, token: string, deps: { database: Db; saves: Saves; secret: string }): Promise<Response> {
  // Check the signature before reading a body, so a bad link costs nothing.
  if (!verifyUploadToken(token, deps.secret))
    return Response.json({ error: 'This upload link is invalid or expired. Ask upload_image for a new one.' }, { status: 401 })
  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > MAX_BYTES) return Response.json({ error: 'The file is over 25 MB.' }, { status: 413 })
  const claim = await consumeUploadToken(deps.database, token, deps.secret)
  if (!claim) return Response.json({ error: 'This upload link was already used. Ask upload_image for a new one.' }, { status: 401 })
  // Read up to the cap and no further: a chunked body has no Content-Length to refuse up front.
  const bytes = await readCapped(request, MAX_BYTES).catch(() => null)
  if (!bytes) return Response.json({ error: 'The file is over 25 MB.' }, { status: 413 })
  if (!bytes.byteLength) return Response.json({ error: 'The upload was empty. Send the file with curl --data-binary @<file>.' }, { status: 400 })
  try {
    const item = await deps.saves.saveUpload(claim.userId, bytes, claim.filename, claim.note)
    return Response.json({ saved: { id: item.id, title: item.title } }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (/not implemented/i.test(message)) return Response.json({ error: 'Saving is not available on this server yet.' }, { status: 501 })
    return Response.json({ error: `Could not save it: ${message}` }, { status: 500 })
  }
}
