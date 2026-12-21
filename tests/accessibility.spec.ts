import { test, expect } from './fixtures'
import { GamesPage } from './pages/GamesPage'
import { HomePage } from './pages/HomePage'
import { ListingsPage } from './pages/ListingsPage'

test.describe('Accessibility Tests', () => {
  test('should have proper heading hierarchy', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    const h1Count = await page.locator('h1').count()
    expect(h1Count).toBeGreaterThanOrEqual(1)
    expect(h1Count).toBeLessThanOrEqual(1)

    const headingLevels = await page
      .locator('h1, h2, h3, h4, h5, h6')
      .evaluateAll((elements) => elements.map((el) => parseInt(el.tagName.substring(1))))

    for (let i = 1; i < headingLevels.length; i++) {
      expect(headingLevels[i] - headingLevels[i - 1]).toBeLessThanOrEqual(2)
    }
  })

  test('should give every button and link an accessible name', async ({ page }) => {
    const gamesPage = new GamesPage(page)
    await gamesPage.goto()
    await expect(gamesPage.gameItems.first()).toBeVisible()

    for (const role of ['button', 'link'] as const) {
      const controls = await page.getByRole(role).all()
      expect(controls.length).toBeGreaterThan(0)
      for (const control of controls) await expect(control).toHaveAccessibleName(/\S/)
    }
  })

  test('should have alt text for all images', async ({ page }) => {
    const gamesPage = new GamesPage(page)
    await gamesPage.goto()
    await expect(gamesPage.gameItems.first().locator('img')).toBeAttached()

    const altTexts = await page
      .locator('img')
      .evaluateAll((elements) => elements.map((el) => el.getAttribute('alt')))

    expect(altTexts).not.toContain(null)
  })

  test('should be navigable with keyboard only', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()
    await homePage.verifyHeroSectionVisible()
    await homePage.verifyNavigationVisible()

    const focusedControl = page.locator(
      'a:focus, button:focus, input:focus, select:focus, textarea:focus',
    )
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab')
      await expect(focusedControl).toHaveCount(1)
    }
  })

  test('should have focus indicators', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()
    await homePage.verifyNavigationVisible()

    const readStyle = (element: Element) => {
      const { outline, boxShadow, borderColor, backgroundColor } = getComputedStyle(element)
      return { outline, boxShadow, borderColor, backgroundColor }
    }

    const unfocused = await homePage.logo.evaluate(readStyle)
    await expect(async () => {
      await page.keyboard.press('Tab')
      await expect(homePage.logo).toBeFocused({ timeout: 100 })
    }).toPass()

    expect(await homePage.logo.evaluate(readStyle)).not.toEqual(unfocused)
  })

  test('should have proper form labels', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()

    const inputAccessibility = await page
      .locator('input, select, textarea')
      .evaluateAll((elements) =>
        elements.map((el) => {
          const id = el.getAttribute('id')
          const hasLabel = id ? !!document.querySelector(`label[for="${CSS.escape(id)}"]`) : false
          return {
            hasLabel,
            ariaLabel: el.getAttribute('aria-label'),
            ariaLabelledBy: el.getAttribute('aria-labelledby'),
            placeholder: el.getAttribute('placeholder'),
          }
        }),
      )

    for (const input of inputAccessibility) {
      const hasAccessibleName =
        input.hasLabel || Boolean(input.ariaLabel || input.ariaLabelledBy || input.placeholder)
      expect(hasAccessibleName).toBe(true)
    }
  })

  test('should update the document title after navigation', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.navigateToGames()

    await expect(page).toHaveTitle(/games/i)
  })

  test('should have proper language attributes', async ({ page }) => {
    const gamesPage = new GamesPage(page)
    await gamesPage.goto()

    const htmlLang = await page.locator('html').getAttribute('lang')
    expect(htmlLang).toBeTruthy()
    expect(htmlLang).toMatch(/^[a-z]{2}(-[A-Z]{2})?$/)
  })

  test('should have proper table accessibility', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()

    const table = page.getByRole('table').first()
    await expect(table).toBeVisible()
    await expect(table.getByRole('columnheader', { name: 'Game' })).toBeVisible()
  })
})

test.describe('Screen Reader Tests', () => {
  test('should have meaningful page structure', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    const nav = page.locator('nav, [role="navigation"]')
    const main = page.locator('main, [role="main"]')

    await expect(nav.first()).toBeVisible()
    await expect(main.first()).toBeVisible()
  })
})
