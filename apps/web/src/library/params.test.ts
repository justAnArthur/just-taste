import { expect, test } from 'bun:test'
import { hrefFor, isCanonical, parseFilters, type RawParams, toggleStyle } from './params.ts'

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
  expect(hrefFor('/', filters, { styles: toggleStyle(filters, 'minimal') })).toBe('/?style=minimal&style=dark')
  expect(hrefFor('/', filters, { styles: toggleStyle(filters, 'dark') })).toBe('/')
})

test("keeps at most two styles, once each, in taxonomy order, and a third takes the first one's place", () => {
  expect(parseFilters({ style: ['retro', 'dark', 'dark', 'minimal'] }).styles).toEqual(['minimal', 'dark'])
  expect(toggleStyle(parseFilters({ style: ['minimal', 'dark'] }), 'retro')).toEqual(['dark', 'retro'])
  expect(toggleStyle(parseFilters({ style: 'retro' }), 'minimal')).toEqual(['minimal', 'retro'])
})

test('only the URL hrefFor writes is canonical', () => {
  const canonical = (params: RawParams) => isCanonical(params, parseFilters(params))
  expect(canonical({})).toBe(true)
  expect(canonical({ kind: 'site', style: ['minimal', 'dark'], section: 'hero' })).toBe(true)
  expect(canonical({ section: 'hero', kind: 'site' })).toBe(false)
  expect(canonical({ style: ['dark', 'minimal'] })).toBe(false)
  expect(canonical({ style: ['dark', 'minimal', 'retro'] })).toBe(false)
  expect(canonical({ style: 'nope' })).toBe(false)
  expect(canonical({ q: ' bento ' })).toBe(false)
})
