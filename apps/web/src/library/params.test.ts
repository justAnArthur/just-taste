import { expect, test } from 'bun:test'
import { hrefFor, parseFilters, toggleStyle } from './params.ts'

test('reads filters from the URL, dropping values outside the taxonomy', () => {
  expect(parseFilters({ q: ' bento ', kind: 'site', style: ['dark', 'nope'], section: 'hero' })).toEqual({
    q: 'bento',
    kind: 'site',
    styles: ['dark'],
    section: 'hero',
  })
  expect(parseFilters({ kind: 'planet' })).toEqual({ q: undefined, kind: undefined, styles: [], section: undefined })
})

test('writes filters back, and a style pill toggles', () => {
  const filters = parseFilters({ style: 'dark' })
  expect(hrefFor('/', filters, { styles: toggleStyle(filters, 'minimal') })).toBe('/?style=dark&style=minimal')
  expect(hrefFor('/', filters, { styles: toggleStyle(filters, 'dark') })).toBe('/')
})
