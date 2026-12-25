import { test, expect } from './fixtures'

test.describe('Trust System', () => {
  test.describe('Trust Score Display', () => {
    test.use({ storageState: 'tests/.auth/user.json' })

    test('should display trust info in profile stats', async ({ page }) => {
      await page.goto('/profile', { waitUntil: 'domcontentloaded' })

      await expect(page.getByText(/trust level/i)).toBeVisible()
      await expect(page.getByText(/newcomer/i)).toBeVisible()
    })
  })

  test.describe('Admin trust log', () => {
    test.use({ storageState: 'tests/.auth/super_admin.json' })
    test.beforeEach(async ({ page }) => {
      await page.goto('/admin/trust-logs', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { level: 1, name: 'Trust log' })).toBeVisible()
    })

    test('lists the entries with a search and filters', async ({ page }) => {
      await expect(page.getByRole('searchbox', { name: 'Search user' })).toBeVisible()
      await expect(page.getByRole('combobox', { name: 'Action' })).toBeVisible()
      await expect(
        page.getByRole('list', { name: 'Trust log' }).getByRole('listitem').first(),
      ).toBeVisible()
    })

    test('asks before it runs the monthly bonus', async ({ page }) => {
      await page.getByRole('button', { name: 'Run monthly bonus' }).click()

      const question = page.getByRole('alertdialog', { name: /^Run the monthly bonus for / })
      await expect(question.getByRole('button', { name: 'Run bonus' })).toBeVisible()
      await question.getByRole('button', { name: 'Cancel' }).click()
      await expect(question).toBeHidden()
    })
  })
})
