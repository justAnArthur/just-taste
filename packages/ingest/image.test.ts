import { expect, test } from 'bun:test'
import sharp from 'sharp'
import { crop, dhash, distinctColours, hamming, normalise, palette } from './image.ts'

const solid = (width: number, height: number, background: string) =>
  sharp({ create: { width, height, channels: 3, background } })
    .png()
    .toBuffer()
/** Two colour blocks side by side: a picture with structure for the hash to see. */
const split = (width: number, height: number, left: string, right: string) =>
  sharp({ create: { width, height, channels: 3, background: right } })
    .composite([{ input: { create: { width: Math.round(width / 2), height, channels: 3, background: left } }, left: 0, top: 0 }])
    .png()
    .toBuffer()

test('normalise caps the width at 2880, keeps the aspect ratio and writes WebP', async () => {
  const image = await normalise(await solid(4800, 1200, '#336699'))
  expect([image.width, image.height, image.contentType]).toEqual([2880, 720, 'image/webp'])
  expect((await sharp(image.bytes).metadata()).format).toBe('webp')
  const small = await normalise(await solid(300, 200, '#000000'))
  expect([small.width, small.height]).toEqual([300, 200])
})

test('dhash is stable across sizes and tells different pictures apart', async () => {
  const a = await dhash(await split(800, 600, '#000000', '#ffffff'))
  const resized = await dhash(await split(400, 300, '#000000', '#ffffff'))
  const flipped = await dhash(await split(800, 600, '#ffffff', '#000000'))
  expect(a).toMatch(/^[0-9a-f]{16}$/)
  expect(hamming(a, resized)).toBeLessThanOrEqual(2)
  expect(hamming(a, flipped)).toBeGreaterThan(4)
  expect(hamming('ffffffffffffffff', '0000000000000000')).toBe(64)
  expect(hamming('00000000000000f0', '0000000000000000')).toBe(4)
})

test('palette finds the dominant colours, most used first', async () => {
  const image = await sharp({ create: { width: 100, height: 100, channels: 3, background: '#ff0000' } })
    .composite([{ input: { create: { width: 100, height: 30, channels: 3, background: '#0000ff' } }, left: 0, top: 0 }])
    .png()
    .toBuffer()
  const colours = await palette(image)
  expect(colours.slice(0, 2)).toEqual(['#ff0000', '#0000ff'])
  expect(distinctColours(['#000000', '#050505', '#ffffff'])).toEqual(['#000000', '#ffffff'])
})

test('crop cuts a rectangle and refuses one outside the image', async () => {
  const page = await solid(1440, 3000, '#eeeeee')
  const cut = await crop(page, { x: 0, y: 900, width: 1440, height: 600 })
  expect([cut.width, cut.height]).toEqual([1440, 600])
  const clipped = await crop(page, { x: 0, y: 2800, width: 1440, height: 600 })
  expect(clipped.height).toBe(200)
  await expect(crop(page, { x: 0, y: 2995, width: 1440, height: 600 })).rejects.toThrow()
})
