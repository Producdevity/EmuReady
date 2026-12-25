import { test, expect } from './fixtures'
import { getPicker } from './helpers/pickers'

test.describe('IGDB Search', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  test('should display IGDB search page with header', async ({ page }) => {
    await page.goto('/games/new/search/v2')
    await page.waitForLoadState('domcontentloaded')

    await expect(page.getByRole('heading', { name: 'Add game', exact: true })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'IGDB' })).toHaveAttribute('aria-selected', 'true')
  })

  test('should show system selection and search input', async ({ page }) => {
    await page.goto('/games/new/search/v2')
    await page.waitForLoadState('domcontentloaded')

    await expect(getPicker(page, 'System')).toBeVisible()
    await expect(page.getByRole('searchbox', { name: 'Game title' })).toBeVisible()
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Search', exact: true }),
    ).toBeVisible()
  })

  test('should require system selection before search', async ({ page }) => {
    await page.goto('/games/new/search/v2')
    await page.waitForLoadState('domcontentloaded')

    await page.getByRole('searchbox', { name: 'Game title' }).fill('Mario')
    await page.getByRole('main').getByRole('button', { name: 'Search', exact: true }).click()

    await expect(page.getByText('Choose a system first')).toBeVisible()
  })

  test('should have search button disabled for empty query', async ({ page }) => {
    await page.goto('/games/new/search/v2')
    await page.waitForLoadState('domcontentloaded')

    await expect(
      page.getByRole('main').getByRole('button', { name: 'Search', exact: true }),
    ).toBeDisabled()
  })

  test('should enable search button when query has 2+ characters', async ({ page }) => {
    await page.goto('/games/new/search/v2')
    await page.waitForLoadState('domcontentloaded')

    await page.getByRole('searchbox', { name: 'Game title' }).fill('Ma')

    await expect(
      page.getByRole('main').getByRole('button', { name: 'Search', exact: true }),
    ).toBeEnabled()
  })
})
