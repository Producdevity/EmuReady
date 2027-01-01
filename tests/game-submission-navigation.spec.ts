import { test, expect } from './fixtures'

test.use({ storageState: 'tests/.auth/user.json', viewport: { width: 375, height: 812 } })

test('a member reaches the game search from the games page on a phone', async ({ page }) => {
  await page.goto('/games', { waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: 'Add a game', exact: true }).click()

  await expect(page).toHaveURL(/\/games\/new\/search\/v2$/)
  await expect(page.getByRole('searchbox', { name: 'Game title' })).toBeVisible()
})
