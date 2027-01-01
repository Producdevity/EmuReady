import { test, expect } from './fixtures'
import { GamesPage } from './pages/GamesPage'

test.describe('Browsing Tests', () => {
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
})

test.describe('Content Display Tests', () => {
  test('should show empty state when search returns no games', async ({ page }) => {
    const noMatchSearchTerm = 'zzqqxxnotarealgame42'

    await page.goto(`/games?search=${noMatchSearchTerm}`)

    await expect(page.getByText(`No title contains “${noMatchSearchTerm}”.`)).toBeVisible()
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
