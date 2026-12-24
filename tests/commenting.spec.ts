import { test, expect } from './fixtures'
import { createCommentFixture } from './helpers/data-factory'
import { ListingsPage } from './pages/ListingsPage'

test.describe('Commenting System Tests', () => {
  test('should show comment count in heading', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()

    await expect(listingsPage.listingItems.first()).toBeVisible()

    await listingsPage.clickFirstListing()
    await page.waitForLoadState('domcontentloaded')

    const commentsHeading = page.getByRole('heading', { name: /^(\d+ comments?|Comments)$/ })
    await expect(commentsHeading).toBeVisible()
  })

  test('should let signed-out visitors read comments but not write any', async ({ page }) => {
    const comment = await createCommentFixture()
    await page.goto(comment.reportPath)

    await expect(page.getByText(comment.content)).toBeVisible()
    await expect(page.getByRole('button', { name: /reply/i })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Write a comment' })).toHaveCount(0)

    const signInPrompt = page
      .locator('p, div')
      .filter({ hasText: /sign in/i })
      .filter({ hasText: /to leave a comment/i })
      .first()
    await expect(signInPrompt).toBeVisible()
  })
})
