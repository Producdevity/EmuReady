import { test, expect } from './fixtures'
import { GamesPage } from './pages/GamesPage'
import { HomePage } from './pages/HomePage'
import { ListingsPage } from './pages/ListingsPage'

test.describe('Error Handling Tests', () => {
  test('should display 404 page for non-existent routes', async ({ page }) => {
    await page.goto('/non-existent-page-12345')

    await expect(page.getByRole('heading', { name: /not found/i })).toBeVisible()
  })

  test('should display error for invalid game ID', async ({ page }) => {
    await page.goto('/games/invalid-game-id-xyz')

    await expect(page.getByRole('heading', { name: /not found/i })).toBeVisible()
  })

  test('should keep the games page shell usable when API requests fail', async ({ page }) => {
    await page.route('**/api/trpc/**', (route) => route.abort('failed'))
    const failedRequest = page.waitForEvent('requestfailed', (request) =>
      request.url().includes('reportBrowse.summary'),
    )

    await page.goto('/games', { waitUntil: 'domcontentloaded' })
    await failedRequest

    const gamesPage = new GamesPage(page)
    await expect(gamesPage.pageHeading).toBeVisible()
    await expect(gamesPage.searchInput).toBeEnabled()
  })

  test('should render page shell even when API is slow', async ({ page }) => {
    const releaseRequests = Promise.withResolvers<void>()
    await page.route('**/api/trpc/**', async (route) => {
      await releaseRequests.promise
      await route.continue()
    })
    const pendingRequest = page.waitForRequest((request) =>
      request.url().includes('reportBrowse.summary'),
    )
    try {
      await page.goto('/listings', { waitUntil: 'domcontentloaded' })
      await pendingRequest
      const listingsPage = new ListingsPage(page)
      await expect(listingsPage.pageHeading).toBeVisible()
      await expect(listingsPage.searchInput).toBeEnabled()
    } finally {
      releaseRequests.resolve()
      await page.unrouteAll({ behavior: 'wait' })
    }
  })

  test('should keep search input functional after failed search API call', async ({ page }) => {
    const gamesPage = new GamesPage(page)
    await gamesPage.goto()

    await page.route('**/api/trpc/**', (route) => route.abort('failed'))
    const failedSearch = page.waitForEvent('requestfailed', (request) =>
      request.url().includes('reportBrowse.games'),
    )
    await gamesPage.searchGames('Zelda')
    await failedSearch
    await page.unroute('**/api/trpc/**')

    await gamesPage.searchGames('Mario')
    await expect(gamesPage.gameItems.filter({ hasText: /mario/i }).first()).toBeVisible()
  })

  test('should not crash with invalid filter query parameters', async ({ page }) => {
    await page.goto(
      `/listings?${new URLSearchParams({
        deviceIds: '["invalid-device-123"]',
        emulatorIds: 'not-json',
        performanceIds: '["super-invalid"]',
      })}`,
    )

    const listingsPage = new ListingsPage(page)
    await expect(listingsPage.pageHeading).toBeVisible()
  })
})

test.describe('Moving between pages', () => {
  test('causes no script errors and no error responses from the API', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('response', (response) => {
      if (response.url().includes('/api/trpc/') && response.status() >= 400)
        errors.push(`${response.status()} ${response.url()}`)
    })

    const gamesPage = new GamesPage(page)
    await gamesPage.goto()

    await gamesPage.verifyPageLoaded()

    await gamesPage.logo.click()
    await expect(page).toHaveURL('/')
    await expect(new HomePage(page).heroHeading).toBeVisible()
    expect(errors).toEqual([])
  })
})
