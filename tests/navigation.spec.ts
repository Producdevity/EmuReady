import { test, expect } from './fixtures'
import { HomePage } from './pages/HomePage'

test.describe('Header on a desktop', () => {
  test('leads to the reports and back to the home page', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.reportsLink.click()
    await expect(page).toHaveURL('/listings')
    await expect(homePage.reportsLink).toHaveAttribute('aria-current', 'page')

    await homePage.logo.click()
    await expect(page).toHaveURL('/')
    await expect(homePage.heroHeading).toBeVisible()
  })

  test('shows a menu button instead of the links on a narrower screen', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()
    await expect(homePage.reportsLink).toBeVisible()
    await expect(homePage.mobileMenuButton).toBeHidden()

    await page.setViewportSize({ width: 768, height: 1024 })
    await expect(homePage.reportsLink).toBeHidden()
    await expect(homePage.mobileMenuButton).toBeVisible()
  })
})

test.describe('Menu on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 } })

  test('gives the focus back when it is closed', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.openMobileMenu()
    await homePage.mobileMenu.getByRole('button', { name: 'Close' }).click()

    await expect(homePage.mobileMenu).toBeHidden()
    await expect(homePage.mobileMenuButton).toBeFocused()
  })

  test('closes when it opens a page', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.openMobileMenu()
    await homePage.reportsLink.click()

    await expect(page).toHaveURL('/listings')
    await expect(homePage.mobileMenu).toBeHidden()
  })
})
