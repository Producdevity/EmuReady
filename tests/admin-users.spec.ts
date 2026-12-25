import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

const AUTHOR_EMAIL = 'author@emuready.com'

function getRows(page: Page) {
  return page.getByRole('table', { name: 'Users' }).locator('tbody').getByRole('row')
}

async function openMenu(page: Page) {
  await getRows(page)
    .first()
    .getByRole('button', { name: /^Actions for / })
    .click()
}

test.describe('Admin users', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/users', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1, name: 'Users' })).toBeVisible()
    await expect(getRows(page).first()).toBeVisible()
  })

  test('lists users with role and trust', async ({ page }) => {
    const table = page.getByRole('table', { name: 'Users' })
    for (const name of ['User', 'Role', 'Trust']) {
      await expect(table.getByRole('columnheader', { name })).toBeVisible()
    }
    await expect(
      page.getByRole('listitem').filter({ hasText: /^[1-9][\d,]* users?$/ }),
    ).toBeVisible()
  })

  test('finds a user by email', async ({ page }) => {
    await page
      .getByRole('searchbox', { name: /^Search/ })
      .last()
      .fill(AUTHOR_EMAIL)

    await expect(getRows(page)).toHaveCount(1)
    await getRows(page).getByRole('link').click()
    await expect(page.getByText(AUTHOR_EMAIL)).toBeVisible()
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

  test('changes a role only after a choice', async ({ page }) => {
    await openMenu(page)
    await page.getByRole('button', { name: 'Change role' }).click()

    const dialog = page.getByRole('dialog', { name: /^Role of / })
    await expect(dialog.getByRole('radio', { checked: true })).toHaveCount(1)
    await expect(dialog.getByRole('button', { name: 'Save role' })).toBeDisabled()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()
  })

  test('opens the ban form for the user of the row', async ({ page }) => {
    await page
      .getByRole('searchbox', { name: /^Search/ })
      .last()
      .fill(AUTHOR_EMAIL)
    await expect(getRows(page)).toHaveCount(1)
    await openMenu(page)
    await page.getByRole('button', { name: 'Ban user' }).click()

    const dialog = page.getByRole('dialog', { name: 'Ban user' })
    await expect(dialog).toContainText(AUTHOR_EMAIL)
    await expect(dialog.getByRole('button', { name: 'Ban user' })).toBeDisabled()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
  })

  test('shows the reports and votes of a user', async ({ page }) => {
    await getRows(page).first().getByRole('link').click()

    await expect(page.getByRole('tab', { name: 'Reports' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(page.getByRole('searchbox', { name: /^Search game, device/ })).toBeVisible()

    await page.getByRole('tab', { name: 'Votes' }).click()
    await expect(page).toHaveURL(/tab=votes/)
    await expect(page.getByRole('combobox', { name: 'Vote' })).toBeVisible()
  })
})
