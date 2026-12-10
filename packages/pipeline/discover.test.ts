import { expect, test } from 'bun:test'
import { memoryDb, schema } from '@just-taste/db'
import { addCandidates, candidateHomepage, feedLinks, galleryItemPages, isDenied, normalizeUrl, outboundHomepages } from './discover.ts'
import { fixture } from './fixtures/index.ts'

test('URLs normalise to host without www plus path, no query or trailing slash', () => {
  expect(normalizeUrl('https://www.Linear.app/?ref=x#top')).toBe('linear.app')
  expect(normalizeUrl('http://linear.app/features/')).toBe('linear.app/features')
})

test('curated design libraries and platforms are never candidates', () => {
  expect(isDenied(new URL('https://www.awwwards.com/sites/x'))).toBe(true)
  expect(isDenied(new URL('https://godly.website/'))).toBe(true)
  expect(isDenied(new URL('https://www.framer.com/gallery/x'))).toBe(true)
  expect(isDenied(new URL('https://www.framer.com/'))).toBe(false)
  expect(candidateHomepage('https://github.com/someone/repo')).toBeNull()
  expect(candidateHomepage('http://192.168.1.1/')).toBeNull()
  expect(candidateHomepage('https://Rauno.me/craft')).toBe('https://rauno.me/')
})

test('snowball keeps only other sites, as homepages', () => {
  expect(outboundHomepages(fixture('site.html'), 'https://example.studio/')).toEqual(['https://linear.app/', 'https://rauno.me/'])
})

test('feed links from RSS (Show HN) and Atom content (Product Hunt)', () => {
  expect(feedLinks(fixture('showhn.xml'))).toEqual(['https://typetool.example.com/', 'https://github.com/someone/repo', 'https://grain.example.org/?ref=hn'])
  expect(feedLinks(fixture('producthunt.xml'))).toEqual(['https://www.producthunt.com/products/glow', 'https://www.producthunt.com/r/p/123'])
})

test('candidates are de-duplicated by normalised URL', async () => {
  const db = await memoryDb()
  expect(await addCandidates(db, ['https://linear.app/', 'https://www.linear.app', 'https://rauno.me/'], 'seed')).toBe(2)
  expect(await addCandidates(db, ['https://linear.app/?utm=1', 'https://family.co/'], 'https://rauno.me/')).toBe(1)
  expect((await db.select().from(schema.candidate)).map(row => row.normalized).sort()).toEqual(['family.co', 'linear.app', 'rauno.me'])
})

test("a gallery's item pages are its largest group of own links", () => {
  const cards = Array.from({ length: 6 }, (_, i) => `<a href="/websites/${i}-site">Site ${i}</a>`).join('')
  const html = `<a href="/about">About</a><a href="/blog/a">A</a><a href="/blog/b">B</a>${cards}<a href="https://elsewhere.com/">x</a><a href="/logo.png">l</a>`
  expect(galleryItemPages(html, 'https://gallery.test/', 4)).toEqual([0, 1, 2, 3].map(i => `https://gallery.test/websites/${i}-site`))
  // Too few cards is not a listing.
  expect(galleryItemPages('<a href="/a/1">1</a><a href="/a/2">2</a>', 'https://gallery.test/', 4)).toEqual([])
})
