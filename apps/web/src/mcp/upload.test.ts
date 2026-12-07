import { expect, test } from 'bun:test'
import type { Item } from '@just-taste/core'
import { fakeSaves, PNG, SECRET, seeded } from './test-kit.ts'
import { receiveUpload } from './upload.ts'
import { consumeUploadToken, issueUploadToken, UPLOAD_TTL_SECONDS, verifyUploadToken } from './upload-token.ts'

const input = { userId: 'bob', filename: 'hero.png', note: 'tall serif' }

test('a token verifies with its secret only, and not once tampered with', async () => {
  const { token, claim } = await issueUploadToken(await seeded(), SECRET, input)
  expect(verifyUploadToken(token, SECRET)).toEqual(claim)
  expect(verifyUploadToken(token, `${SECRET}x`)).toBeNull()
  const [body, signature] = token.split('.')
  const forged = Buffer.from(JSON.stringify({ ...claim, userId: 'alice' })).toString('base64url')
  expect(verifyUploadToken(`${forged}.${signature}`, SECRET)).toBeNull()
  expect(verifyUploadToken(`${body}.${signature}.x`, SECRET)).toBeNull()
  expect(verifyUploadToken('garbage', SECRET)).toBeNull()
})

test('a token expires after ten minutes', async () => {
  const now = Date.now()
  const database = await seeded()
  const { token } = await issueUploadToken(database, SECRET, input, now)
  expect(verifyUploadToken(token, SECRET, now + (UPLOAD_TTL_SECONDS - 1) * 1000)).not.toBeNull()
  expect(verifyUploadToken(token, SECRET, now + UPLOAD_TTL_SECONDS * 1000)).toBeNull()
  expect(await consumeUploadToken(database, token, SECRET, now + UPLOAD_TTL_SECONDS * 1000)).toBeNull()
})

test('a token works once', async () => {
  const database = await seeded()
  const { token } = await issueUploadToken(database, SECRET, input)
  const [first, second] = await Promise.all([consumeUploadToken(database, token, SECRET), consumeUploadToken(database, token, SECRET)])
  expect([first, second].filter(Boolean)).toHaveLength(1)
  expect(await consumeUploadToken(database, token, SECRET)).toBeNull()
})

test("the upload route saves the bytes for the token's user, once", async () => {
  const database = await seeded()
  const calls: unknown[] = []
  const saves = fakeSaves({
    saveUpload: async (userId, bytes, filename, note) => {
      calls.push({ userId, size: bytes.byteLength, filename, note })
      return { id: 'up', title: 'Uploaded' } as Item
    },
  })
  const { token } = await issueUploadToken(database, SECRET, input)
  const put = () => receiveUpload(new Request('http://localhost/api/mcp/upload/x', { method: 'PUT', body: PNG }), token, { database, saves, secret: SECRET })
  const first = await put()
  expect(first.status).toBe(201)
  expect(await first.json()).toEqual({ saved: { id: 'up', title: 'Uploaded' } })
  expect(calls).toEqual([{ userId: 'bob', size: PNG.byteLength, filename: 'hero.png', note: 'tall serif' }])
  expect((await put()).status).toBe(401)
})

test('the upload route answers 501 while Saves is not built, and 401 for a bad link', async () => {
  const database = await seeded()
  const { token } = await issueUploadToken(database, SECRET, input)
  const request = () => new Request('http://localhost/api/mcp/upload/x', { method: 'PUT', body: PNG })
  expect((await receiveUpload(request(), token, { database, saves: fakeSaves(), secret: SECRET })).status).toBe(501)
  expect((await receiveUpload(request(), 'nope.nope', { database, saves: fakeSaves(), secret: SECRET })).status).toBe(401)
})

test('a chunked body over 25 MB is refused while it streams, without saving', async () => {
  const database = await seeded()
  let saved = false
  const saves = fakeSaves({
    saveUpload: async () => {
      saved = true
      return { id: 'up', title: 'Uploaded' } as Item
    },
  })
  const { token } = await issueUploadToken(database, SECRET, input)
  let sent = 0
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent > 30 * 1024 * 1024) return controller.close()
      sent += 1024 * 1024
      controller.enqueue(new Uint8Array(1024 * 1024))
    },
  })
  const request = new Request('http://localhost/api/mcp/upload/x', { method: 'PUT', body, duplex: 'half' } as RequestInit)
  expect((await receiveUpload(request, token, { database, saves, secret: SECRET })).status).toBe(413)
  expect(saved).toBe(false)
  expect(sent).toBeLessThan(28 * 1024 * 1024)
})
