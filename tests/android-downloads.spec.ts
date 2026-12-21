import { test, expect } from './fixtures'

test('Patreon callback without params shows error message', async ({ page }) => {
  await page.goto('/auth/patreon/callback')
  await expect(page.getByText(/Missing code or state/i)).toBeVisible()
})
