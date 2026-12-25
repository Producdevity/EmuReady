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

      await expect(page.getByRole('tab')).toHaveText(['IGDB', 'TheGamesDB', 'Fill in yourself'])
    })

    test('should open the IGDB search', async ({ page }) => {
      const gameForm = new GameFormPage(page)
      await gameForm.goto()

      await page.getByRole('tab', { name: 'IGDB' }).click()

      await expect(page).toHaveURL(/\/games\/new\/search\/v2/)
    })
  })

  test.describe('Admin Games Management', () => {
    test.use({ storageState: 'tests/.auth/admin.json' })

    test.beforeEach(async ({ page }) => {
      await page.goto('/admin/games', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { level: 1, name: 'Games' })).toBeVisible()
    })

    test('lists the games with their status', async ({ page }) => {
      await expect(page.getByRole('table', { name: 'Games' })).toBeVisible()
      for (const label of ['games?', 'approved', 'waiting', 'rejected']) {
        await expect(
          page.getByRole('listitem').filter({ hasText: new RegExp(`^[\\d,]+ ${label}$`) }),
        ).toBeVisible()
      }
    })

    test('finds games by title', async ({ page }) => {
      await page.getByRole('main').getByRole('searchbox', { name: 'Search games' }).fill('mario')

      const rows = page.getByRole('table', { name: 'Games' }).locator('tbody').getByRole('row')
      await expectEveryRowToMatch(rows, /mario/i)
    })
  })
})
