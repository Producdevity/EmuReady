import { test, expect } from './fixtures'

test.use({ storageState: 'tests/.auth/user.json' })

test('the bell opens the newest notifications, which can be closed again', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /open notifications/i }).click()

  const dropdown = page.getByRole('dialog', { name: 'Notifications' })
  await expect(
    dropdown
      .getByTestId('notification-empty-state')
      .or(dropdown.getByTestId('notification-item').first()),
  ).toBeVisible()

  await dropdown.getByRole('button', { name: /close notifications/i }).click()
  await expect(dropdown).toBeHidden()
})
