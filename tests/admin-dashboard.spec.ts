import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

async function openOverview(page: Page) {
  await page.goto('/admin', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible()
}

test.describe('Admin overview', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })

  test('opens a page from the menu', async ({ page }) => {
    await openOverview(page)
    const menu = page.getByRole('navigation', { name: 'Admin', exact: true })

    await menu.getByRole('button', { name: 'Catalog' }).click()
    await menu.getByRole('link', { name: 'Games', exact: true }).click()
    await expect(page).toHaveURL(/\/admin\/games/)
    await expect(page.getByRole('heading', { level: 1, name: 'Games' })).toBeVisible()
  })

  test('finds a page by its name', async ({ page }) => {
    await openOverview(page)
    const menu = page.getByRole('navigation', { name: 'Admin', exact: true })

    await menu.getByRole('searchbox', { name: 'Find a page or a user' }).fill('trust')
    await expect(menu.getByRole('link', { name: 'Trust log' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Users', exact: true })).toHaveCount(0)
  })

  test('opens the menu from a button on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await openOverview(page)
    await expect(page.getByTestId('admin-nav')).toBeHidden()

    await page.getByRole('button', { name: 'Admin menu: Overview' }).click()
    const menu = page.getByRole('dialog', { name: 'Admin' })
    await menu.getByRole('link', { name: 'Users', exact: true }).click()

    await expect(page).toHaveURL(/\/admin\/users/)
    await expect(menu).toBeHidden()
  })
})
