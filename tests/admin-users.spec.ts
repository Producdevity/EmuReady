import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

const AUTHOR_EMAIL = 'author@emuready.com'

function getRows(page: Page) {
  return page.getByRole('table', { name: 'Users' }).locator('tbody').getByRole('row')
}

test.describe('Admin users', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/users', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1, name: 'Users' })).toBeVisible()
    await expect(getRows(page).first()).toBeVisible()
  })

  test('keeps the search and sort through a record and a reload', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: /^Search/ }).last()
    const header = page.getByRole('columnheader', { name: 'User' })
    await search.fill(AUTHOR_EMAIL)
    await expect(page).toHaveURL(/search=author%40emuready\.com/)
    await header.getByRole('button').click()
    await expect(header).toHaveAttribute('aria-sort', 'ascending')
    await header.getByRole('button').click()
    await expect(header).toHaveAttribute('aria-sort', 'descending')

    await expect(getRows(page)).toHaveCount(1)
    await getRows(page).getByRole('link').click()
    await expect(page).toHaveURL(/\/admin\/users\/[^/?]+$/)
    await expect(page.getByText(AUTHOR_EMAIL)).toBeVisible()

    await page.goBack()
    await expect(search).toHaveValue(AUTHOR_EMAIL)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(search).toHaveValue(AUTHOR_EMAIL)
    await expect(header).toHaveAttribute('aria-sort', 'descending')
    await expect(getRows(page)).toHaveCount(1)
  })
})
