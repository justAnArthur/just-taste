import { expect, test } from '@playwright/test'
import { ADMIN_EMAIL, signIn } from './helpers.ts'

test('the test sign-in signs in, and sign-out signs out', async ({ page }, info) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible()
  await signIn(page, info, 'reader@e2e.test', 'Rita Reader')
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'My saves' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Review' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible()
})

test('signed out, /saves goes to sign-in and the form is there', async ({ page }) => {
  await page.goto('/saves')
  await expect(page).toHaveURL(/\/sign-in\?next=(%2F|\/)saves/)
  await expect(page.getByRole('button', { name: 'Email me a link' })).toBeVisible()
})

test('/saves shows the save forms and reports a save that fails', async ({ page }, info) => {
  await signIn(page, info, 'saver@e2e.test')
  await page.goto('/saves')
  await expect(page.getByRole('heading', { name: 'My saves' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save image' })).toBeDisabled()
  await page.getByLabel('Save a link').fill('https://example.com/a-site')
  await page.getByRole('button', { name: 'Save link' }).click()
  // Saving is the pipeline's; until it lands (or if it fails) the form says why instead of breaking.
  await expect(page.getByRole('alert').or(page.getByRole('status'))).toBeVisible()
})

test('like an item and put it in a new collection', async ({ page }, info) => {
  await signIn(page, info, 'collector@e2e.test')
  await page.goto('/i/e2e-bloom')
  const like = page.getByRole('button', { name: 'Like' })
  await like.click()
  await expect(like).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Like' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Add to collection' }).click()
  await page.getByLabel('New collection name').fill('Pricing pages')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Pricing pages' })).toBeChecked()

  await page.goto('/collections')
  await page.getByRole('link', { name: /Pricing pages/ }).click()
  await expect(page.getByRole('heading', { name: 'Pricing pages' })).toBeVisible()
  await expect(page.getByTestId('item-card')).toHaveCount(1)
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL(/\/collections$/)
  await expect(page.getByText('No collections yet')).toBeVisible()
})

test('an admin approves an item from the review queue into the library', async ({ page }, info) => {
  await signIn(page, info, ADMIN_EMAIL, 'Ada Admin')
  await page.goto('/review')
  const queued = page.getByTestId('review-item').filter({ hasText: 'Pending Atelier' })
  await expect(queued).toContainText('7.1')
  await expect(queued).toContainText('crops awkwardly')
  await queued.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByText('The queue is empty')).toBeVisible()
  await page.goto('/library')
  await expect(page.getByTestId('item-card')).toHaveCount(5)
})

test('/review is not there for anyone else', async ({ page }, info) => {
  await signIn(page, info, 'reader@e2e.test')
  const response = await page.goto('/review')
  expect(response?.status()).toBe(404)
})
