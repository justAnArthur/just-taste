// What the specs share: the test sign-in.
import { expect, type Page, type TestInfo } from '@playwright/test'

export const ADMIN_EMAIL = 'admin@e2e.test'

export async function signIn(page: Page, info: TestInfo, email: string, name?: string) {
  const baseURL = String(info.project.use.baseURL)
  const response = await page.request.post('/api/auth/test/sign-in', {
    headers: { origin: baseURL, 'x-test-sign-in-secret': String(info.config.metadata.testSignInSecret) },
    data: { email, name },
  })
  expect(response.status()).toBe(200)
}
