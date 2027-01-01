import { test, expect } from './fixtures'
import { ListingsPage } from './pages/ListingsPage'
import type { Page } from '@playwright/test'

function paginationControls(page: Page) {
  return page.getByRole('navigation', { name: 'Pagination' })
}

test.describe('Pagination Tests', () => {
  test('should navigate to next page and back with pagination buttons', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()
    await expect(listingsPage.listingItems.first()).toBeVisible()

    const pagination = paginationControls(page)
    const currentPage = pagination.locator('button[aria-current="page"]')
    const nextButton = pagination.getByRole('button', { name: 'Go to next page' })
    const prevButton = pagination.getByRole('button', { name: 'Go to previous page' })

    await expect(currentPage).toHaveText('1')

    await nextButton.click()
    await expect(currentPage).toHaveText('2')
    await expect(page).toHaveURL(/[?&]page=2/)
    await expect(listingsPage.listingItems.first()).toBeVisible()

    await expect(prevButton).toBeEnabled()
    await prevButton.click()
    await expect(currentPage).toHaveText('1')
    await expect(page).not.toHaveURL(/[?&]page=2/)
    await expect(listingsPage.listingItems.first()).toBeVisible()
  })
})
