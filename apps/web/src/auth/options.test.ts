import { expect, test } from 'bun:test'
import { env } from '@just-taste/core'
import { authSecret } from './options.ts'

test('a deployment or a production build never falls back to the local secret', () => {
  expect(() => authSecret(env({ VERCEL_ENV: 'preview' }))).toThrow('BETTER_AUTH_SECRET')
  expect(() => authSecret(env({ VERCEL_ENV: 'production' }))).toThrow('BETTER_AUTH_SECRET')
  expect(() => authSecret(env({ NODE_ENV: 'production' }))).toThrow('BETTER_AUTH_SECRET')
  const secret = 'a-real-secret-a-real-secret-a-real-secret'
  expect(authSecret(env({ VERCEL_ENV: 'production', BETTER_AUTH_SECRET: secret }))).toBe(secret)
  expect(authSecret(env({}))).toContain('local-development')
})
