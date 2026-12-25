import path from 'path'
import { fileURLToPath } from 'url'
import { errors, type Page } from '@playwright/test'
import { test, expect } from './fixtures'

const currentDir = path.dirname(fileURLToPath(import.meta.url))

async function dismissCommunitySupportBanner(page: Page) {
  const dismissBanner = page.getByRole('button', { name: /dismiss community support/i }).first()

  try {
    await dismissBanner.waitFor({ state: 'visible', timeout: 1000 })
  } catch (error) {
    if (error instanceof errors.TimeoutError) return
    throw error
  }

  await dismissBanner.click()
}

test.describe('Success Rate Sorting', () => {
  test.use({ storageState: path.join(currentDir, '.auth/user.json') })

  test.beforeEach(async ({ page }) => {
    await page.goto('/listings')
    await page.waitForLoadState('domcontentloaded')

    await dismissCommunitySupportBanner(page)
  })

  test('shows the most helpful reports first and turns the order around', async ({ page }) => {
    const header = page.getByRole('columnheader', { name: 'Helpful' })
    const rows = page.locator('tbody tr')

    await header.getByRole('button').click()
    await expect(page).toHaveURL(/[?&]sort=helpful/)
    await expect(header).toHaveAttribute('aria-sort', 'descending')
    await expect(rows.first()).toBeVisible()

    await header.getByRole('button').click()
    await expect(page).toHaveURL(/sortDirection=asc/)
    await expect(header).toHaveAttribute('aria-sort', 'ascending')
    await expect(rows.first()).toBeVisible()
  })

  test('keeps the order on the next page', async ({ page }) => {
    await page.getByRole('columnheader', { name: 'Helpful' }).getByRole('button').click()
    await expect(page).toHaveURL(/[?&]sort=helpful/)

    await page.getByRole('button', { name: 'Go to next page' }).click()

    await expect(page).toHaveURL(/page=2/)
    await expect(page).toHaveURL(/[?&]sort=helpful/)
    await expect(page.locator('tbody tr').first()).toBeVisible()
  })
})
