import { test, expect } from './fixtures'

test.describe('Admin User Management Tests - Requires Admin Role', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/users', { waitUntil: 'domcontentloaded' })
    await expect(page).toHaveURL(/\/admin\/users/)

    await expect(page.locator('tbody tr').first()).toBeVisible()
  })

  test('should display users list with required columns', async ({ page }) => {
    const usersTable = page.locator('table').first()
    await expect(usersTable).toBeVisible()

    const headers = usersTable.locator('thead th')
    const headerTexts = await headers.allTextContents()

    const expectedHeaders = ['Name', 'Email', 'Role', 'Actions']
    for (const header of expectedHeaders) {
      const hasHeader = headerTexts.some((text) =>
        text.toLowerCase().includes(header.toLowerCase()),
      )
      expect(hasHeader).toBe(true)
    }

    const userRows = usersTable.locator('tbody tr')
    const rowCount = await userRows.count()
    expect(rowCount).toBeGreaterThan(0)

    const firstRow = userRows.first()
    const email = await firstRow.locator('td').filter({ hasText: /@/ }).textContent()
    expect(email).toMatch(/^.+@.+\..+$/)
  })

  test('should support user search', async ({ page }) => {
    const searchInput = page.getByPlaceholder(/search/i)
    await expect(searchInput).toBeVisible()

    await searchInput.fill('author@emuready.com')

    const rows = page.locator('tbody tr')
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText('author@emuready.com')
  })

  test('keeps the search and sort through a dialog and a reload', async ({ page }) => {
    const searchInput = page.getByPlaceholder(/search/i)
    const nameHeader = page.getByRole('columnheader', { name: 'Name', exact: true })
    await searchInput.fill('author@emuready.com')
    await expect(page).toHaveURL(/search=author%40emuready\.com/)
    await nameHeader.getByRole('button').click()
    await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending')
    await nameHeader.getByRole('button').click()
    await expect(nameHeader).toHaveAttribute('aria-sort', 'descending')

    await page.locator('button[title="View User Details"]').first().click()
    const dialog = page.locator('[role="dialog"]')
    await expect(dialog).toBeVisible()
    await expect(page).toHaveURL(/userId=/)
    await dialog.locator('button').filter({ hasText: /close/i }).first().click()
    await expect(dialog).toBeHidden()
    await expect(page).not.toHaveURL(/userId=/)
    await expect(searchInput).toHaveValue('author@emuready.com')

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(searchInput).toHaveValue('author@emuready.com')
    await expect(nameHeader).toHaveAttribute('aria-sort', 'descending')
    await expect(page.locator('tbody tr')).toHaveCount(1)
  })

  test('should handle user role changes', async ({ page }) => {
    const roleButtons = page.locator('button[title="Change Role"]')
    await expect(roleButtons.first()).toBeVisible()
    expect(await roleButtons.count()).toBeGreaterThan(0)

    await roleButtons.first().click()

    const dialog = page.locator('[role="dialog"]')
    await expect(dialog).toBeVisible()

    const cancelButton = dialog.locator('button').filter({ hasText: /cancel/i })
    await expect(cancelButton).toBeVisible()
    await cancelButton.click()
  })

  test('should handle user banning navigation', async ({ page }) => {
    const banButtons = page.locator('button[title="Ban User"]')
    await expect(banButtons.first()).toBeVisible()
    expect(await banButtons.count()).toBeGreaterThan(0)

    await banButtons.first().click()

    await expect(page).toHaveURL(/\/admin\/user-bans/)

    await page.goBack()
    await expect(page).toHaveURL(/\/admin\/users/)
  })

  test('should display user activity history', async ({ page }) => {
    const viewButton = page.locator('button[title="View User Details"]').first()
    await expect(viewButton).toBeVisible()

    await viewButton.click()

    const modal = page.locator('[role="dialog"]')
    await expect(modal).toBeVisible()
    await expect(modal.getByText(/loading/i)).toBeHidden()

    await expect(modal.getByPlaceholder('Search reports...')).toBeVisible()

    await modal.getByRole('button', { name: /^Votes/ }).click()

    await expect(modal.getByPlaceholder(/search votes/i)).toBeVisible()
    await expect(modal.getByPlaceholder('Search reports...')).toBeHidden()

    const closeButton = modal.locator('button').filter({ hasText: /close/i }).first()
    await expect(closeButton).toBeVisible()
    await closeButton.click()
  })

  test('should display user statistics', async ({ page }) => {
    for (const label of ['Total Users', 'Authors']) {
      const stat = page.getByText(label, { exact: true }).locator('..')
      await expect(stat).toHaveText(new RegExp(`^[1-9][\\d,.]*\\s*${label}$`))
    }
  })
})
