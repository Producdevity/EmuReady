import { test, expect } from './fixtures'

test.describe('Admin permissions', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/permissions', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1, name: 'Permissions' })).toBeVisible()
    await expect(page.getByRole('table').first()).toBeVisible()
  })

  test('collects changes and asks before it saves them', async ({ page }) => {
    const box = page.getByRole('checkbox', { name: /^Moderator: / }).first()
    const wasAllowed = await box.isChecked()
    await box.click()
    await expect(box).toBeChecked({ checked: !wasAllowed })

    await page.getByRole('button', { name: 'Save changes' }).click()
    const dialog = page.getByRole('dialog', { name: 'Save 1 change?' })
    await expect(dialog).toContainText('Moderator')
    await dialog.getByRole('button', { name: 'Keep editing' }).click()

    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(box).toBeChecked({ checked: wasAllowed })
  })
})
