import { expect, test } from 'bun:test'
import { appUrl, env } from './env.ts'

test('defaults: a local PGlite database and the 5.5 models', () => {
  const e = env({})
  expect(e.DATABASE_URL).toBe('pglite://.pglite')
  expect(e.MODEL_JUDGE).toBe('anthropic/claude-sonnet-5.5')
  expect(e.PIPELINE_DAILY_LIMIT).toBe(50)
})

test('the origin: configured, else production host, else branch host, else localhost', () => {
  expect(appUrl(env({ BETTER_AUTH_URL: 'https://taste.example.com' }))).toBe('https://taste.example.com')
  expect(appUrl(env({ VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'prod.app', VERCEL_URL: 'x.app' }))).toBe('https://prod.app')
  expect(appUrl(env({ VERCEL_ENV: 'preview', VERCEL_BRANCH_URL: 'branch.app' }))).toBe('https://branch.app')
  expect(appUrl(env({}))).toBe('http://localhost:3000')
})

test('a short secret fails with its name', () => {
  expect(() => env({ BETTER_AUTH_SECRET: 'short' })).toThrow('BETTER_AUTH_SECRET')
})
