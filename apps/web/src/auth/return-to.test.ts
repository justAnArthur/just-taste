import { expect, test } from 'bun:test'
import { returnTo, signInPageWith } from './return-to.ts'

test('an MCP authorisation goes back to the authorize endpoint without its signature', () => {
  const params = {
    client_id: 'c1',
    redirect_uri: 'http://127.0.0.1/cb',
    scope: 'openid',
    prompt: 'login',
    sig: 's',
    exp: '1',
    ba_iat: '2',
    ba_param: ['a', 'b'],
  }
  expect(returnTo(params)).toBe('/api/auth/oauth2/authorize?client_id=c1&redirect_uri=http%3A%2F%2F127.0.0.1%2Fcb&scope=openid')
})

test('anyone else goes back where they came from, never off-site', () => {
  expect(returnTo({ next: '/saves' })).toBe('/saves')
  expect(returnTo({ callbackURL: '/c/1' })).toBe('/c/1')
  expect(returnTo({ next: '//evil.test' })).toBe('/')
  expect(returnTo({ next: 'https://evil.test' })).toBe('/')
  expect(returnTo({})).toBe('/')
})

test('a magic link lands back on sign-in with the same query', () => {
  expect(signInPageWith({ next: '/saves' })).toBe('/sign-in?next=%2Fsaves')
  expect(signInPageWith({})).toBe('/sign-in')
})
