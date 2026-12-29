import { test, expect } from './fixtures'
import { pickChoice } from './helpers/pickers'

test.describe('Admin field templates', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/custom-field-templates', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1, name: 'Field templates' })).toBeVisible()
  })

  test.describe('as an admin', () => {
    test.use({ storageState: 'tests/.auth/admin.json' })

    test('shows templates and their settings, but no way to change them', async ({ page }) => {
      const templates = page.getByRole('list', { name: 'Field templates' }).getByRole('listitem')
      await expect(templates.first()).toContainText(/\d+ settings?$/)

      await expect(page.getByRole('button', { name: 'Add template' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Save changes' })).toHaveCount(0)
    })
  })

  test.describe('as a super admin', () => {
    test.use({ storageState: 'tests/.auth/super_admin.json' })

    test('adds a setting to a new template', async ({ page }) => {
      await page.getByRole('button', { name: 'Add template' }).click()
      const form = page.getByRole('form', { name: 'Add template' })
      await form.getByRole('textbox', { name: 'Name', exact: true }).fill('Test Template')
      await form.getByRole('button', { name: 'Add setting' }).click()

      await expect(form.getByRole('button', { name: /^Setting 1/ })).toHaveAttribute(
        'aria-expanded',
        'true',
      )
      await form.getByRole('textbox', { name: 'Label' }).fill('Resolution')
      await pickChoice(page, 'Type', 'Range')
      await expect(form.getByRole('spinbutton', { name: 'Lowest' })).toBeVisible()
      await expect(form.getByRole('button', { name: /^Resolution/ })).toBeVisible()
    })
  })
})
