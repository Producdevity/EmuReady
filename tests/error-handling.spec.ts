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
    const failedGamesRequest = page.waitForEvent(
      'requestfailed',
      (request) =>
        request.url().includes('/api/trpc/') && request.url().includes('reportBrowse.games'),
    )

    await page.goto('/games', { waitUntil: 'domcontentloaded' })
    await failedGamesRequest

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
    const pendingReports = page.waitForRequest((request) =>
      request.url().includes('reportBrowse.reports'),
    )
    try {
      await page.goto('/listings', { waitUntil: 'domcontentloaded' })
      await pendingReports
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

  test('should not expose technical error details on 404 page', async ({ page }) => {
    await page.goto('/this-page-does-not-exist-at-all')

    await expect(page.getByRole('heading', { name: /not found/i })).toBeVisible()

    await expect(page.getByText(/stack trace/i)).not.toBeVisible()
    await expect(page.getByText(/database.*error/i)).not.toBeVisible()
  })

  test('should still render page when images fail to load', async ({ page }) => {
    await page.route('**/*.{png,jpg,jpeg,gif,webp}', (route) => route.abort('failed'))

    const gamesPage = new GamesPage(page)
    await gamesPage.goto()

    await gamesPage.verifyPageLoaded()

    await page.unroute('**/*.{png,jpg,jpeg,gif,webp}')
  })
})

test.describe('Browser Navigation Error Tests', () => {
  test('should recover via back button after hitting a 404', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await page.goto('/invalid-page-404')

    await expect(page.getByRole('heading', { name: /not found/i })).toBeVisible()

    await page.goBack()
    await expect(page).toHaveURL('/')

    await homePage.verifyHeroSectionVisible()
  })

  test('should navigate between pages without uncaught errors', async ({ page }) => {
    const jsErrors: string[] = []
    page.on('pageerror', (error) => {
      jsErrors.push(error.message)
    })

    const gamesPage = new GamesPage(page)
    await gamesPage.goto()

    await gamesPage.verifyPageLoaded()

    await gamesPage.navigateToHome()
    await expect(page).toHaveURL('/')
    expect(jsErrors).toEqual([])
  })
})
