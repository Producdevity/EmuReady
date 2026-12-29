import { test, expect } from './fixtures'
import { openReportToVoteOn, sendVote } from './helpers/votes'
import type { Page } from '@playwright/test'

async function navigateToFirstPcListing(page: Page) {
  await page.goto('/pc-listings')
  await page.waitForLoadState('domcontentloaded')

  const rows = page.locator('tbody tr')
  await expect(rows.first()).toBeVisible()

  await rows.first().locator('a').first().click()
  await page.waitForLoadState('domcontentloaded')
}

test.describe('PC Listing Voting Functionality Tests', () => {
  test.beforeEach(async ({ page }) => {
    await navigateToFirstPcListing(page)
    await expect(page.getByRole('heading', { name: 'Was this report helpful?' })).toBeVisible()
  })

  test('should say how many users found the report helpful', async ({ page }) => {
    await expect(page.getByText(/^(\d+ of \d+ users? found it helpful|No votes)\.$/)).toBeVisible()
  })

  test('should explain how votes work', async ({ page }) => {
    await page.getByRole('button', { name: 'How votes work' }).click()
    await expect(page.getByRole('dialog', { name: 'How Votes Work' })).toBeVisible()
  })

  test('should ask signed-out visitors to sign in before voting', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Sign in to vote' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Yes', exact: true })).toHaveCount(0)
  })
})

test.describe('PC Listing Vote — Toggle and Change Flows (Authenticated)', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  test('toggling the same vote twice returns the button to its unpressed state', async ({
    page,
  }) => {
    await openReportToVoteOn(page, '/pc-listings')

    const yesButton = page.getByRole('button', { name: 'Yes', exact: true })
    await expect(yesButton).toBeVisible()

    const initial = await yesButton.getAttribute('aria-pressed')

    await sendVote(yesButton)
    await expect(yesButton).toHaveAttribute('aria-pressed', initial === 'true' ? 'false' : 'true')

    await sendVote(yesButton)
    await expect(yesButton).toHaveAttribute('aria-pressed', initial ?? 'false')
  })

  test('changing from upvote to downvote flips aria-pressed on both buttons', async ({ page }) => {
    await openReportToVoteOn(page, '/pc-listings')

    const yesButton = page.getByRole('button', { name: 'Yes', exact: true })
    const noButton = page.getByRole('button', { name: 'No', exact: true })

    const yesPressed = await yesButton.getAttribute('aria-pressed')
    if (yesPressed !== 'true') {
      await sendVote(yesButton)
      await expect(yesButton).toHaveAttribute('aria-pressed', 'true')
    }

    await sendVote(noButton)
    await expect(noButton).toHaveAttribute('aria-pressed', 'true')
    await expect(yesButton).toHaveAttribute('aria-pressed', 'false')
  })
})
