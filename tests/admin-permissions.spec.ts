import { test, expect } from './fixtures'

test.describe('Admin permissions', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/permissions', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1, name: 'Permissions' })).toBeVisible()
    await expect(page.getByRole('table').first()).toBeVisible()
  })

  test('shows which role has which permission', async ({ page }) => {
    const table = page.getByRole('table').first()

    for (const name of ['Permission', 'User', 'Moderator', 'Super Admin']) {
      await expect(table.getByRole('columnheader', { name, exact: true })).toBeVisible()
    }
    await expect(table.getByRole('checkbox').first()).toBeVisible()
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

  test('opens the form of a permission', async ({ page }) => {
    await page.getByRole('tab', { name: 'List' }).click()
    await page
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click()
    await page.getByRole('button', { name: 'Edit', exact: true }).click()

    const dialog = page.getByRole('dialog', { name: /^Edit / })
    await expect(dialog.getByRole('textbox', { name: 'Name' })).not.toHaveValue('')
    await expect(dialog.getByRole('textbox', { name: 'Key' })).toBeDisabled()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()
  })

  test('says what is missing in a new permission', async ({ page }) => {
    await page.getByRole('button', { name: 'Add permission' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add permission' })

    await dialog.getByRole('button', { name: 'Add permission' }).click()
    await expect(dialog.getByText('Enter a name.')).toBeVisible()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()
  })
})
