import { test, expect } from './fixtures'

test.describe('IGDB Search', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  test('should display IGDB search page with header', async ({ page }) => {
    await page.goto('/games/new/search/v2')
    await page.waitForLoadState('domcontentloaded')

    await expect(page.getByRole('heading', { name: 'Add game', exact: true })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'IGDB' })).toHaveAttribute('aria-selected', 'true')
  })

  test('should require system selection before search', async ({ page }) => {
    await page.goto('/games/new/search/v2')
    await page.waitForLoadState('domcontentloaded')

    await page.getByRole('searchbox', { name: 'Game title' }).fill('Mario')
    await page.getByRole('main').getByRole('button', { name: 'Search', exact: true }).click()

    await expect(page.getByText('Choose a system first')).toBeVisible()
  })
})
