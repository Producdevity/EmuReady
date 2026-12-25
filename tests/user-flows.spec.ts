import { test, expect } from './fixtures'
import { GamesPage } from './pages/GamesPage'
import { HomePage } from './pages/HomePage'

test.describe('User Flow Tests', () => {
  test('should complete flow: browse games → search → view game detail', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.navigateToGames()
    const gamesPage = new GamesPage(page)
    await gamesPage.verifyPageLoaded()

    await gamesPage.searchGames('Mario')

    const marioGame = gamesPage.gameItems.filter({ hasText: /mario/i }).first()
    await expect(marioGame).toBeVisible()

    await marioGame.click()
    await expect(page).toHaveURL(/\/games\/[^/]+/)

    const detailHeading = page.locator('h1').first()
    await expect(detailHeading).toContainText(/mario/i)
  })

  test('should complete mobile user journey: home → games → search → detail', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })

    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.navigateToGames()
    await expect(page).toHaveURL(/\/games/)

    const gamesPage = new GamesPage(page)
    await gamesPage.verifyPageLoaded()

    await gamesPage.openPhoneFilters()
    await gamesPage.searchGames('Mario')
    await gamesPage.closePhoneFilters()

    const marioGame = gamesPage.gameItems.filter({ hasText: /mario/i }).first()
    await expect(marioGame).toBeVisible()

    await gamesPage.clickFirstGame()
    await expect(page).toHaveURL(/\/games\/[^/]+/)

    await page.goBack()
    await expect(page).toHaveURL(/\/games/)
  })
})
