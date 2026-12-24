import { test, expect } from './fixtures'
import { ListingsPage } from './pages/ListingsPage'

test.describe('Voting Functionality Tests', () => {
  test.beforeEach(async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()
    await expect(listingsPage.listingItems.first()).toBeVisible()
    await listingsPage.clickFirstListing()
    await expect(page.getByRole('heading', { name: 'Was this report helpful?' })).toBeVisible()
  })

  test('should say how many users found the report helpful', async ({ page }) => {
    await expect(page.getByText(/^(\d+ of \d+ users? found it helpful|No votes)\.$/)).toBeVisible()
  })

  test('should explain how votes work', async ({ page }) => {
    await page.getByRole('button', { name: 'How votes work' }).click()
    await expect(page.getByRole('dialog', { name: 'How Votes Work' })).toBeVisible()
  })

  test('should ask signed-out visitors to sign in before voting', async ({ page }) => {
    await expect(page.getByText('Sign in to vote', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Yes', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'No', exact: true })).toBeDisabled()
  })
})
