import { test, expect } from './fixtures'
import { expectEveryRowToMatch } from './helpers/rows'
import { GameFormPage } from './pages/GameFormPage'

test.describe('Game Management', () => {
  test.describe('Game Creation Page', () => {
    test.use({ storageState: 'tests/.auth/admin.json' })

    test('should display add new game page with method selection', async ({ page }) => {
      const gameForm = new GameFormPage(page)
      await gameForm.goto()

      await expect(gameForm.pageHeading).toBeVisible()

      await expect(page.getByRole('heading', { name: /igdb search/i, level: 3 })).toBeVisible()
      await expect(page.getByRole('heading', { name: /thegamesdb/i, level: 3 })).toBeVisible()
      await expect(page.getByRole('heading', { name: /^manual entry$/i, level: 3 })).toBeVisible()

      await expect(page.getByText(/recommended/i)).toBeVisible()
    })

    test('should navigate to IGDB search from method card', async ({ page }) => {
      const gameForm = new GameFormPage(page)
      await gameForm.goto()

      const igdbLink = page.getByRole('link', { name: /use this method/i }).first()
      await igdbLink.click()

      await expect(page).toHaveURL(/\/games\/new\/search\/v2/)
    })
  })

  test.describe('Admin Games Management', () => {
    test.use({ storageState: 'tests/.auth/admin.json' })

    test('should access admin games management page', async ({ page }) => {
      await page.goto('/admin/games')
      await page.waitForLoadState('domcontentloaded')

      await expect(page.getByRole('heading', { name: /games management/i })).toBeVisible()

      const stats = page.locator('text=/total games|used in reports|rejected/i')
      await expect(stats.first()).toBeVisible()

      await expect(page.getByPlaceholder(/search games by title/i)).toBeVisible()
      await expect(page.locator('table')).toBeVisible()
    })

    test('should search games in admin panel', async ({ page }) => {
      await page.goto('/admin/games')
      await page.waitForLoadState('domcontentloaded')

      const searchInput = page.getByPlaceholder(/search games by title/i)
      await searchInput.fill('mario')

      const rows = page.locator('table tbody tr')
      await expectEveryRowToMatch(rows, /mario/i)
    })
  })
})
