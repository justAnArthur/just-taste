// Images: normalise to WebP (vision models read WebP, not AVIF), a perceptual hash for duplicates, the dominant palette, and JPEG crops the models can read.
import type { Captured } from '@just-taste/core'
import sharp from 'sharp'

export type Image = Captured['image']

// A 1440 px desktop captured at 2x.
const MAX_WIDTH = 2880
// Full-page screenshots are tall; sharp's default pixel limit is for untrusted photos, so raise it but keep a ceiling.
const PIXEL_LIMIT = 2400 * 20_000
const open = (bytes: Uint8Array) => sharp(bytes, { limitInputPixels: PIXEL_LIMIT, failOn: 'error' })

/** WebP, at most 2400 wide, aspect ratio kept, EXIF orientation applied. */
export async function normalise(bytes: Uint8Array): Promise<Image> {
  const { data, info } = await open(bytes)
    .rotate()
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true })
  return { bytes: new Uint8Array(data), width: info.width, height: info.height, contentType: 'image/webp' }
}

/** A 64-bit difference hash (dHash) as 16 hex characters: near-identical images differ in few bits. */
export async function dhash(bytes: Uint8Array): Promise<string> {
  const pixels = await open(bytes).rotate().grayscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer()
  let hash = 0n
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) hash = (hash << 1n) | (pixels[y * 9 + x]! > pixels[y * 9 + x + 1]! ? 1n : 0n)
  return hash.toString(16).padStart(16, '0')
}

/** How many of the 64 bits two hashes differ in. */
export function hamming(a: string, b: string): number {
  let diff = BigInt(`0x${a}`) ^ BigInt(`0x${b}`)
  let count = 0
  for (; diff; diff >>= 1n) count += Number(diff & 1n)
  return count
}

const hex = (r: number, g: number, b: number) => `#${[r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`

/** The dominant colours, most used first: a 4-bit-per-channel histogram over a thumbnail, near colours merged. */
export async function palette(bytes: Uint8Array, count = 6): Promise<string[]> {
  const pixels = await open(bytes).rotate().resize(64, 64, { fit: 'inside' }).removeAlpha().raw().toBuffer()
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>()
  for (let i = 0; i < pixels.length; i += 3) {
    const [r, g, b] = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!]
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 }
    buckets.set(key, { n: bucket.n + 1, r: bucket.r + r, g: bucket.g + g, b: bucket.b + b })
  }
  const ranked = [...buckets.values()].sort((x, y) => y.n - x.n).map(({ n, r, g, b }) => hex(r / n, g / n, b / n))
  return distinctColours(ranked).slice(0, count)
}

const rgb = (colour: string) => [1, 3, 5].map(i => Number.parseInt(colour.slice(i, i + 2), 16)) as [number, number, number]

/** Keeps the order, dropping shades a viewer would call the same colour as an earlier one. */
export function distinctColours(colours: string[]): string[] {
  const kept: string[] = []
  for (const colour of colours) {
    const [r, g, b] = rgb(colour)
    if (kept.some(other => Math.hypot(...rgb(other).map((v, i) => v - [r, g, b][i]!)) < 40)) continue
    kept.push(colour)
  }
  return kept
}

/** A JPEG for a vision model: the top of the image (where a page's design is), at most `width` wide. */
export async function forModel(bytes: Uint8Array, { width = 1024, maxHeight = 2048 } = {}): Promise<Uint8Array> {
  const resized = await open(bytes).rotate().resize({ width, withoutEnlargement: true }).png().toBuffer({ resolveWithObject: true })
  const height = Math.min(resized.info.height, maxHeight)
  const top = sharp(resized.data).extract({ left: 0, top: 0, width: resized.info.width, height })
  return new Uint8Array(await top.jpeg({ quality: 80 }).toBuffer())
}

/** A rectangle cut from a (PNG) screenshot, normalised. */
export async function crop(bytes: Uint8Array, rect: { x: number; y: number; width: number; height: number }): Promise<Image> {
  const meta = await open(bytes).metadata()
  const left = Math.max(0, Math.round(rect.x))
  const top = Math.max(0, Math.round(rect.y))
  const width = Math.min((meta.width ?? 0) - left, Math.round(rect.width))
  const height = Math.min((meta.height ?? 0) - top, Math.round(rect.height))
  if (width < 16 || height < 16) throw new Error('crop is outside the image')
  return normalise(new Uint8Array(await open(bytes).extract({ left, top, width, height }).png().toBuffer()))
}

export async function widthOf(bytes: Uint8Array): Promise<number> {
  const { width } = await open(bytes).metadata()
  if (!width) throw new Error('an image without a width')
  return width
}

/** Nearly one flat colour: an empty area, or a section that hadn't rendered when the screenshot was taken. */
export async function isBlank(bytes: Uint8Array): Promise<boolean> {
  const { channels } = await open(bytes).stats()
  return Math.max(...channels.slice(0, 3).map(channel => channel.stdev)) < 6
}

/** A capture of a single image (a post's media, an upload, a direct image URL). */
export async function imageCapture(bytes: Uint8Array, source: Pick<Captured, 'sourceUrl' | 'platform' | 'authorHandle' | 'title'>): Promise<Captured> {
  const [image, phash, colours] = await Promise.all([normalise(bytes), dhash(bytes), palette(bytes)])
  return { ...source, image, phash, hints: { palette: colours } }
}
