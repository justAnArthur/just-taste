import { expect, test } from '@playwright/test'

test('the library shows published items with style and section pills', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('item-card')).toHaveCount(4)
  await expect(page.getByRole('link', { name: /Pending Atelier/ })).toHaveCount(0)
  const styles = page.getByRole('navigation', { name: 'Styles' })
  await expect(styles.getByRole('link', { name: 'dark 2' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'pricing 1' })).toBeVisible()

  await styles.getByRole('link', { name: 'dark 2' }).click()
  await expect(page).toHaveURL(/style=dark/)
  await expect(page.getByTestId('item-card')).toHaveCount(2)

  await page.getByRole('navigation', { name: 'Kind' }).getByRole('link', { name: 'Sections' }).click()
  await expect(page).toHaveURL(/kind=section/)
  await expect(page.getByTestId('item-card')).toHaveCount(1)
})

test('search finds seeded items by their words', async ({ page }) => {
  await page.goto('/')
  const box = page.getByRole('searchbox', { name: 'Search' })
  await box.fill('gradients')
  await box.press('Enter')
  await expect(page).toHaveURL(/q=gradients/)
  await expect(page.getByTestId('item-card')).toHaveCount(1)
  await expect(page.getByTestId('item-card')).toHaveAttribute('href', '/i/e2e-bloom')

  await page.goto('/?q=no-such-thing')
  await expect(page.getByText('Nothing matches')).toBeVisible()
})

test('an item page shows its details and its sections', async ({ page }) => {
  await page.goto('/i/e2e-noir')
  await expect(page.getByRole('heading', { name: 'Noir Studio' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'noir.example.com ↗' })).toHaveAttribute('href', 'https://noir.example.com')
  await expect(page.getByText('#f5f5f0')).toBeVisible()
  await expect(page.getByText('GT Sectra')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sections' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Noir Studio hero/ })).toBeVisible()
  // Reacting needs an account.
  await expect(page.getByRole('button', { name: 'Like' })).toHaveCount(0)
})
