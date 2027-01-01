import { test, expect } from './fixtures'

test.use({ storageState: 'tests/.auth/user.json' })

test('the profile shows the trust level and score', async ({ page }) => {
  await page.goto('/profile?tab=profile', { waitUntil: 'domcontentloaded' })

  await expect(page.getByText(/^newcomer, trust -?\d/i)).toBeVisible()
})
