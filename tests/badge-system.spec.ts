import { randomUUID } from 'node:crypto'
import { test, expect } from './fixtures'

test.describe('Admin badges', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/badges', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1, name: 'Badges' })).toBeVisible()
  })

  test('shows how many badges there are', async ({ page }) => {
    await expect(page.getByRole('listitem').filter({ hasText: /^[\d,]+ badges?$/ })).toBeVisible()
  })

  test('says what is missing in a new badge', async ({ page }) => {
    await page.getByRole('button', { name: 'Add badge' }).click()

    const form = page.getByRole('form', { name: 'Add badge' })
    await expect(form.getByLabel('Pick a color')).toBeVisible()
    await form.getByRole('button', { name: 'Add badge' }).click()
    await expect(form.getByText('Enter a name')).toBeVisible()
  })

  test('adds a badge and finds it in the list', async ({ page }) => {
    const name = `E2E Badge ${randomUUID()}`.slice(0, 50)

    await page.getByRole('button', { name: 'Add badge' }).click()
    const form = page.getByRole('form', { name: 'Add badge' })
    await form.getByRole('textbox', { name: 'Name' }).fill(name)
    await form.getByRole('textbox', { name: /^Meaning/ }).fill('Created by e2e')
    await form.getByRole('button', { name: 'Add badge' }).click()
    await expect(form).toBeHidden()

    await page.getByRole('searchbox', { name: 'Search badges' }).fill(name)
    const rows = page.getByRole('list', { name: 'Badges' }).getByRole('listitem')
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText(name)
    await expect(rows).toContainText('0 users')
  })
})
