import path from 'path'
import { fileURLToPath } from 'url'
import { test, expect } from './fixtures'

const currentDir = path.dirname(fileURLToPath(import.meta.url))

test.describe('PC Listings', () => {
  test.describe('PC Listings Page', () => {
    test('shows the reports in a table with the PC hardware', async ({ page }) => {
      await page.goto('/pc-listings')

      await expect(page.getByRole('heading', { level: 1, name: /PC Reports?$/ })).toBeVisible()
      const table = page.getByRole('table', { name: 'PC Reports' })
      for (const name of ['Game', 'Graphics card', 'Emulator', 'Rating', 'Date']) {
        await expect(table.getByRole('columnheader', { name, exact: true })).toBeVisible()
      }
    })

    for (const { column, field } of [
      { column: 'Emulator', field: 'emulator' },
      { column: 'Graphics card', field: 'gpu' },
    ]) {
      test(`sorts by ${column} in both directions`, async ({ page }) => {
        await page.goto('/pc-listings')
        const header = page.getByRole('columnheader', { name: column, exact: true })
        await expect(page.locator('tbody tr').first()).toBeVisible()

        await header.getByRole('button').click()
        await expect(page).toHaveURL(new RegExp(`[?&]sort=${field}`))
        await expect(header).toHaveAttribute('aria-sort', 'ascending')

        await header.getByRole('button').click()
        await expect(header).toHaveAttribute('aria-sort', 'descending')
      })
    }
  })

  test.describe('PC Listings Navigation', () => {
    test('should navigate to PC listing detail on row click', async ({ page }) => {
      await page.goto('/pc-listings')
      await page.waitForLoadState('domcontentloaded')

      const rows = page.locator('tbody tr')
      await expect(rows.first()).toBeVisible()

      const link = rows.first().locator('a[href*="/pc-listings/"]').first()
      await link.click()
      await expect(page).toHaveURL(/\/pc-listings\/[a-z0-9]/)
    })

    test('should show Add PC Report button', async ({ page }) => {
      await page.goto('/pc-listings')
      await page.waitForLoadState('domcontentloaded')

      const addButton = page.getByRole('link', { name: 'Add a PC Report' })
      await expect(addButton).toBeVisible()
      await expect(addButton).toHaveAttribute('href', '/pc-listings/new')
    })
  })

  test.describe('PC Listings with Authentication', () => {
    test.use({ storageState: path.join(currentDir, '.auth/user.json') })

    test('shows only my own reports', async ({ page }) => {
      await page.goto('/pc-listings')

      await page.getByRole('switch', { name: 'Only my reports' }).click()
      await expect(page).toHaveURL(/myListings=true/)
    })
  })
})
