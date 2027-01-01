import { setupClerkTestingToken } from '@clerk/testing/playwright'
import { test, expect } from './fixtures'
import { AuthPage } from './pages/AuthPage'
import { HomePage } from './pages/HomePage'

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

test.describe('Protected Routes', () => {
  test('should require authentication for add game page', async ({ page }) => {
    await page.goto('/games/new')
    await expect(page.getByText('Sign in to add a game')).toBeVisible()
    await expect(page.locator('main form')).toHaveCount(0)
  })

  test('should require authentication for profile page', async ({ page }) => {
    await page.goto('/profile')
    await expect(page.getByText('Sign in to see your profile')).toBeVisible()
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
