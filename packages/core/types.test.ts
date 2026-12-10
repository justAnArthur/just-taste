import { expect, test } from 'bun:test'
import { fontName, tidyTags } from './types.ts'

test('font names lose their build hashes', () => {
  expect(['Waldenburg-75357948a2b6a39b', '__Inter_d65c78', '__Inter_Fallback_d65c78', 'IBM Plex Mono', 'Söhne'].map(fontName)).toEqual([
    'Waldenburg',
    'Inter',
    'Inter',
    'IBM Plex Mono',
    'Söhne',
  ])
})

test('tags lose their repeats', () => {
  const tags = tidyTags({
    styles: ['brutalist', 'brutalist', 'brutalist'],
    motion: [],
    palette: [],
    fonts: ['__Inter_d65c78', 'Inter'],
    keywords: ['grid', 'grid'],
  })
  expect(tags).toMatchObject({ styles: ['brutalist'], fonts: ['Inter'], keywords: ['grid'] })
})
