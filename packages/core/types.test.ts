import { expect, test } from 'bun:test'
import { brandName, fontName, tidyTags } from './types.ts'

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

test("site titles become the site's name", () => {
  expect(
    [
      ['Home \\ Anthropic', 'https://www.anthropic.com/'],
      ['Homepage - Monument', 'https://monument.tv/'],
      ['Descript: AI Video & Audio Text-based Editor — Try Free', 'https://www.descript.com/'],
      ["Agence d'architecture à Paris : rénovation, réhabilitation — PDA", 'https://pda.archi/'],
      ['Render | The cloud for builders', 'https://render.com/'],
      ['Woodbase', 'https://wood-base.nl/'],
      ['Linear', 'https://linear.app/'],
      ['Coal Supper', 'https://coalsupper.com/'],
      ['baton — keep working when a Claude account runs out', 'https://baton.kurnaz.dev/'],
      ['Build faster — with AI', 'https://example.com/'],
    ].map(([title, url]) => brandName(title!, url)),
  ).toEqual(['Anthropic', 'Monument', 'Descript', 'PDA', 'Render', 'Woodbase', 'Linear', 'Coal Supper', 'baton', 'Build faster — with AI'])
})
