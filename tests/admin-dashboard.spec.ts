import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

async function openOverview(page: Page) {
  await page.goto('/admin', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible()
}

test.describe('Admin overview', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })

  test('groups the pages in the menu', async ({ page }) => {
    await openOverview(page)
    const menu = page.getByRole('navigation', { name: 'Admin', exact: true })

    await expect(menu.getByRole('link', { name: /^Handheld approvals/ })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Devices', exact: true })).toBeHidden()

    await menu.getByRole('button', { name: 'Catalog' }).click()
    for (const name of ['Games', 'Systems', 'Devices', 'Emulators']) {
      await expect(menu.getByRole('link', { name, exact: true })).toBeVisible()
    }
  })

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

  test('shows what waits for review and the totals', async ({ page }) => {
    await openOverview(page)

    await expect(page.getByRole('heading', { name: 'Waiting for review' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Reports per day' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Totals' })).toBeVisible()
    for (const label of ['Users', 'Handheld Reports', 'PC Reports', 'Games', 'Active bans']) {
      await expect(page.getByRole('term').filter({ hasText: label })).toBeVisible()
    }
  })

  test('switches the period of the recent activity', async ({ page }) => {
    await openOverview(page)
    await expect(page.getByRole('heading', { name: /^New users, [\d,]+$/ })).toBeVisible()
    const period = page.getByRole('radiogroup', { name: 'Period' })
    await expect(period.getByRole('radio', { name: '24 hours' })).toBeChecked()

    for (const name of ['48 hours', '7 days']) {
      const response = page.waitForResponse(
        (candidate) => candidate.url().includes('activity.dashboard') && candidate.ok(),
      )
      await period.getByText(name, { exact: true }).click()
      await response
      await expect(period.getByRole('radio', { name })).toBeChecked()
      await expect(page.getByRole('heading', { name: /^New users, [\d,]+$/ })).toBeVisible()
    }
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

  test('shows the user menu button', async ({ page }) => {
    await openOverview(page)
    await expect(page.getByRole('button', { name: /open user menu/i })).toBeVisible()
  })
})
