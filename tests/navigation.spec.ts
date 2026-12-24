import { test, expect } from './fixtures'
import { GamesPage } from './pages/GamesPage'
import { HomePage } from './pages/HomePage'
import { ListingsPage } from './pages/ListingsPage'

test.describe('Navigation Tests', () => {
  test('should navigate between main pages', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.verifyHeroSectionVisible()
    await homePage.verifyNavigationVisible()
    await homePage.verifyAuthButtonsVisible()

    await homePage.waitForOverlaysToDisappear()
    await homePage.navigateToGames()

    const gamesPage = new GamesPage(page)
    await gamesPage.verifyPageLoaded()

    await gamesPage.waitForOverlaysToDisappear()
    await gamesPage.navigateToHandheld()

    const listingsPage = new ListingsPage(page)
    await listingsPage.verifyPageLoaded()

    await listingsPage.waitForOverlaysToDisappear()
    await listingsPage.navigateToHome()

    await homePage.verifyHeroSectionVisible()
  })

  test('should navigate home via logo click', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.navigateToGames()
    await expect(page).toHaveURL('/games')

    const gamesPage = new GamesPage(page)
    await gamesPage.waitForOverlaysToDisappear()
    await gamesPage.clickLogo()
    await expect(page).toHaveURL('/')

    await homePage.verifyHeroSectionVisible()
  })

  test('should handle browser back and forward navigation', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()
    await homePage.navigateToGames()
    await homePage.navigateToHandheld()

    await expect(page).toHaveURL('/listings')

    await page.goBack()
    await expect(page).toHaveURL('/games')

    await page.goBack()
    await expect(page).toHaveURL('/')

    await page.goForward()
    await expect(page).toHaveURL('/games')

    await page.goForward()
    await expect(page).toHaveURL('/listings')
  })
})

test.describe('Page Content Tests', () => {
  test('should search games from the games page', async ({ page }) => {
    const gamesPage = new GamesPage(page)
    await gamesPage.goto()

    await gamesPage.searchGames('mario')

    await expect(page).toHaveURL(/[?&]search=/)
  })

  test('should support keyboard tab navigation through main menu', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.handheldLink.focus()
    await expect(homePage.handheldLink).toBeFocused()

    await page.keyboard.press('Tab')
    await expect(homePage.pcLink).toBeFocused()

    await page.keyboard.press('Tab')
    await expect(homePage.navigation.getByRole('link', { name: 'Devices' })).toBeFocused()
  })
})

test.describe('Mobile Navigation', () => {
  test.use({ viewport: { width: 375, height: 667 } })

  test('should open and close the menu', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.openMobileMenu()
    await homePage.mobileMenu.getByRole('button', { name: 'Close' }).click()

    await expect(homePage.mobileMenu).toBeHidden()
    await expect(homePage.mobileMenuButton).toBeFocused()
  })

  test('should go to a page from the menu', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.openMobileMenu()
    await expect(homePage.pcLink).toBeVisible()
    await homePage.handheldLink.click()

    await expect(page).toHaveURL('/listings')
    await expect(homePage.mobileMenu).toBeHidden()
  })
})
