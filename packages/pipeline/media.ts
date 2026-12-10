// Where media goes: Vercel Blob when a token is set, else files under apps/web/.blob served by the app at /media/<key>.
import { existsSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { env, type MediaStore } from '@just-taste/core'

/** Keys are plain relative paths: letters, digits, `._-` and `/`, no empty, `.` or `..` segments. */
export function isSafeKey(key: string): boolean {
  if (!/^[\w.-]+(\/[\w.-]+)*$/.test(key)) return false
  return key.split('/').every(segment => segment !== '.' && segment !== '..')
}

/** The file for `key` under `root`, or null when the key would leave it. */
export function mediaPath(root: string, key: string): string | null {
  if (!isSafeKey(key)) return null
  const base = resolve(root)
  const path = resolve(base, key)
  return path.startsWith(base + sep) ? path : null
}

/** apps/web/.blob, whether we run from the repository root (the CLI) or from apps/web (next dev). */
export function localMediaRoot(cwd = process.cwd()): string {
  return existsSync(join(cwd, 'apps', 'web')) ? join(cwd, 'apps', 'web', '.blob') : join(cwd, '.blob')
}

export function localMediaStore(root = localMediaRoot()): MediaStore {
  return {
    async put(key, bytes) {
      const path = mediaPath(root, key)
      if (!path) throw new Error(`bad media key: ${key}`)
      // Keep local media out of git without touching the repository's .gitignore.
      if (!existsSync(join(root, '.gitignore'))) await mkdir(root, { recursive: true }).then(() => writeFile(join(root, '.gitignore'), '*\n'))
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, bytes)
      return `/media/${key}`
    },
    async remove(urls) {
      for (const url of urls) {
        const path = url.startsWith('/media/') ? mediaPath(root, url.slice('/media/'.length)) : null
        if (!path) throw new Error(`not local media: ${url}`)
        await rm(path, { force: true })
      }
    },
  }
}

export function blobMediaStore(token: string): MediaStore {
  return {
    async put(key, bytes, contentType, access) {
      if (!isSafeKey(key)) throw new Error(`bad media key: ${key}`)
      const { put } = await import('@vercel/blob')
      // A private save is stored public but under an unguessable name, so the browser can still load it from its URL.
      const blob = await put(key, Buffer.from(bytes), {
        access: 'public',
        contentType,
        token,
        addRandomSuffix: access === 'private',
        allowOverwrite: access === 'public',
      })
      return blob.url
    },
    async remove(urls) {
      if (!urls.length) return
      const { del } = await import('@vercel/blob')
      await del(urls, { token })
    },
  }
}

export function mediaStore(): MediaStore {
  const token = env().BLOB_READ_WRITE_TOKEN
  return token ? blobMediaStore(token) : localMediaStore()
}
