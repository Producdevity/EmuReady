import { test, expect } from './fixtures'
import { GamesPage } from './pages/GamesPage'
import { HomePage } from './pages/HomePage'
import { ListingsPage } from './pages/ListingsPage'

test.describe('Browsing Tests', () => {
  test('should display home page with hero and latest reports', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.verifyHeroSectionVisible()
    await homePage.verifyLatestListingsVisible()
  })

  test('should show matching games while typing on the home page', async ({ page }) => {
    await page.goto('/games')
    await new GamesPage(page).gameItems.first().click()
    await page.waitForURL(/\/games\/[\w-]+$/)
    const title = await page.getByRole('heading', { level: 1 }).innerText()

    await page.goto('/')
    const search = page.getByRole('main').getByRole('combobox', { name: /^Search games/ })
    await search.fill(title)

    const result = page
      .getByRole('group', { name: /^Games/ })
      .getByRole('option')
      .first()
    await expect(result).toContainText(title)
    await result.click()
    await expect(page).toHaveURL(/\/games\/[\w-]+$/)
    await expect(page.getByRole('heading', { name: title }).first()).toBeVisible()
  })

  test('should display games library with game items', async ({ page }) => {
    const gamesPage = new GamesPage(page)
    await gamesPage.goto()

    await gamesPage.verifyPageLoaded()

    await expect(gamesPage.gameItems.first()).toBeVisible()
  })

  test('should display compatibility listings with content', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()

    await listingsPage.verifyPageLoaded()
    await expect(listingsPage.filters).toBeVisible()

    await expect(listingsPage.listingItems.first()).toBeVisible()
  })

  test('should load PC listings page', async ({ page }) => {
    await page.goto('/pc-listings')
    await page.waitForLoadState('domcontentloaded')

    await expect(page).toHaveURL('/pc-listings')
    await expect(page.getByRole('heading', { name: /pc/i }).first()).toBeVisible()
  })

  test('should navigate to a game detail page', async ({ page }) => {
    const gamesPage = new GamesPage(page)
    await gamesPage.goto()

    await gamesPage.verifyPageLoaded()

    await expect(gamesPage.gameItems.first()).toBeVisible()

    await gamesPage.clickFirstGame()

    await expect(page.locator('h1').first()).toBeVisible()
  })

  test('should navigate to a listing detail page', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()

    await listingsPage.verifyPageLoaded()

    await expect(listingsPage.listingItems.first()).toBeVisible()

    await listingsPage.clickFirstListing()

    await expect(page.locator('h1').first()).toBeVisible()
  })
})

test.describe('Content Display Tests', () => {
  test('should display EmuReady branding on home page', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await expect(homePage.logo).toBeVisible()
  })

  test('should display footer on home page', async ({ page }) => {
    await page.goto('/')

    const footer = page.locator('footer').first()
    await expect(footer).toBeVisible()
    await expect(footer.getByText(/emuready/i).first()).toBeVisible()
  })

  test('should show empty state when search returns no games', async ({ page }) => {
    const noMatchSearchTerm = 'zzqqxxnotarealgame42'

    await page.goto(`/games?search=${noMatchSearchTerm}`)

    await expect(page.getByText(`No title contains “${noMatchSearchTerm}”.`)).toBeVisible()
  })

  test('should display correct page titles', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/runs on your device/i)

    await page.goto('/games')
    await expect(page).toHaveTitle(/games.*emuready/i)

    await page.goto('/listings')
    await expect(page).toHaveTitle(/compatibility.*reports.*emuready/i)
  })

  test('returns to the opened report with the back button', async ({ page }) => {
    await page.goto('/listings')
    const report = page.locator('tbody tr').nth(3).getByRole('link').first()
    const href = await report.getAttribute('href')
    await report.click()
    await expect(page).toHaveURL(new RegExp(`${href}$`))

    await page.goBack()

    await expect(page.locator(`tbody a[data-report-link][href="${href}"]`)).toBeFocused()
  })

  test('moves between games with the arrow keys', async ({ page }) => {
    await page.goto('/games')
    const games = new GamesPage(page).gameItems
    await games.first().focus()

    await page.keyboard.press('ArrowRight')
    await expect(games.nth(1)).toBeFocused()
    await page.keyboard.press('End')
    await expect(games.last()).toBeFocused()
  })

  test('opens the search with Ctrl K and gives the focus back on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/listings')
    const search = page.getByRole('banner').getByRole('combobox', { name: /^Search games/ })
    const columns = page.getByRole('button', { name: 'Columns' })
    await columns.focus()

    await expect(async () => {
      await page.keyboard.press('Control+k')
      await expect(search).toBeFocused({ timeout: 500 })
    }).toPass()
    await page.keyboard.press('Escape')
    await expect(columns).toBeFocused()
  })
})

test.describe('Responsive Design - Tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 } })

  test('should load and navigate on tablet viewport', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.verifyHeroSectionVisible()
    await expect(homePage.mobileMenuButton).toBeVisible()

    await homePage.navigateToGames()
    await expect(page).toHaveURL('/games')

    const gamesPage = new GamesPage(page)
    await gamesPage.verifyPageLoaded()
  })
})

test.describe('Responsive Design - Mobile', () => {
  test.use({ viewport: { width: 375, height: 667 } })

  test('should display desktop nav after resizing from mobile to desktop', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await expect(homePage.mobileMenuButton).toBeVisible()

    await page.setViewportSize({ width: 1200, height: 800 })
    await homePage.verifyNavigationVisible()

    await expect(page.getByText(/emuready/i).first()).toBeVisible()
  })
})
