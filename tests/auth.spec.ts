import { setupClerkTestingToken } from '@clerk/testing/playwright'
import { test, expect } from './fixtures'
import { AuthPage } from './pages/AuthPage'
import { GamesPage } from './pages/GamesPage'
import { HomePage } from './pages/HomePage'
import { ListingsPage } from './pages/ListingsPage'

test.describe('Unauthenticated User - Auth Buttons', () => {
  test('should show auth buttons consistently across pages', async ({ page }) => {
    const homePage = new HomePage(page)
    const gamesPage = new GamesPage(page)
    const listingsPage = new ListingsPage(page)
    const authPage = new AuthPage(page)

    await homePage.goto()
    await expect(authPage.signInButton).toBeVisible()
    await expect(authPage.signUpButton).toBeVisible()

    await gamesPage.goto()
    await expect(authPage.signInButton).toBeVisible()
    await expect(authPage.signUpButton).toBeVisible()

    await listingsPage.goto()
    await expect(authPage.signInButton).toBeVisible()
    await expect(authPage.signUpButton).toBeVisible()
  })
})

test.describe('Unauthenticated User - Clerk Redirects', () => {
  // The Navbar's SignInButton/SignUpButton omit `mode`, so Clerk's default
  // redirect mode applies — clicking navigates to the Clerk-hosted Account
  // Portal. setupClerkTestingToken bypasses Clerk's bot protection.
  test('should redirect to Clerk sign-in page when sign in button is clicked', async ({ page }) => {
    await setupClerkTestingToken({ page })
    const homePage = new HomePage(page)
    await homePage.goto()

    await page
      .getByRole('button', { name: /^sign in$/i })
      .first()
      .click()
    await expect(page).toHaveURL(/clerk\.accounts\.dev.*sign-in|\/sign-in/)
  })

  test('should redirect to Clerk sign-up page when sign up button is clicked', async ({ page }) => {
    await setupClerkTestingToken({ page })
    const homePage = new HomePage(page)
    await homePage.goto()

    await page
      .getByRole('button', { name: /^sign up$/i })
      .first()
      .click()
    await expect(page).toHaveURL(/clerk\.accounts\.dev.*sign-up|\/sign-up/)
  })
})

test.describe('Unauthenticated User - Mobile', () => {
  test.use({ viewport: { width: 375, height: 667 } })

  test('should show auth buttons in mobile menu', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    await homePage.openMobileMenu()

    const authPage = new AuthPage(page)
    await expect(authPage.signInButton).toBeVisible()
    await expect(authPage.signUpButton).toBeVisible()
  })
})

test.describe('Protected Routes', () => {
  test('should require authentication for add game page', async ({ page }) => {
    await page.goto('/games/new')
    await expect(page.getByRole('heading', { name: /please sign in to add a game/i })).toBeVisible()
    await expect(page.locator('main form')).toHaveCount(0)
  })

  test('should require authentication for add listing page', async ({ page }) => {
    await page.goto('/listings/new')
    await expect(
      page.getByText('Please sign in to create a new compatibility report.'),
    ).toBeVisible()
    await expect(page.locator('main form')).toHaveCount(0)
  })

  test('should require authentication for profile page', async ({ page }) => {
    await page.goto('/profile')
    await expect(page.getByText('Sign in to access your profile')).toBeVisible()
    await expect(page.getByRole('tab')).toHaveCount(0)
  })
})

test.describe('Authenticated User', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  test('should show user button instead of sign in/up buttons', async ({ page }) => {
    const homePage = new HomePage(page)
    await homePage.goto()

    const authPage = new AuthPage(page)
    await expect(authPage.userButton).toBeVisible()
    await expect(authPage.signInButton).toHaveCount(0)
    await expect(authPage.signUpButton).toHaveCount(0)
  })
})

test.describe('Auth Error Handling', () => {
  test('should show error feedback for invalid credentials', async ({ page }) => {
    await setupClerkTestingToken({ page })
    const homePage = new HomePage(page)
    await homePage.goto()

    await page
      .getByRole('button', { name: /^sign in$/i })
      .first()
      .click()
    await expect(page).toHaveURL(/sign-in/)

    // Clerk's hosted form uses input name="identifier" then "password" — these
    // input names are part of Clerk's public API.
    const identifier = page.locator('input[name="identifier"]')
    await identifier.fill('invalid-e2e-test@example.com')
    await page.getByRole('button', { name: /^continue$/i }).click()

    // Clerk marks the field invalid and links its error text; its markup and classes change.
    await expect(identifier).toHaveAttribute('aria-invalid', 'true')
    await expect(identifier).toHaveAccessibleDescription(/\S/)
  })
})
