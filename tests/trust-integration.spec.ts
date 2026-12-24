import { test, expect } from './fixtures'
import {
  approvePendingPcListingByUrl,
  ensureApprovedPcListing,
  createPcListing,
  rejectPendingPcListingByUrl,
  resetUserTrustScore,
  withContext,
} from './helpers/data-factory'
import type { Locator, Page } from '@playwright/test'

const ACTOR_EMAIL = 'user@emuready.com'

async function expectLatestTrustActions(page: Page, actions: string[]) {
  await page.goto('/admin/trust-logs', { waitUntil: 'domcontentloaded' })
  await page.getByPlaceholder(/search users/i).fill(ACTOR_EMAIL)

  const rows = page.locator('table tbody tr')
  await expect
    .poll(async () => {
      const latest = (await rows.allInnerTexts()).slice(0, actions.length)
      return actions.every((action) =>
        latest.some((row) => row.includes(ACTOR_EMAIL) && row.includes(action)),
      )
    })
    .toBe(true)
}

async function openFirstHandheldListing(page: Page) {
  await page.goto('/listings')
  const rows = page.locator('table tbody tr')
  await expect(rows.first()).toBeVisible()

  const link = rows.first().locator('a[href*="/listings/"]').first()
  await link.click()
  await page.waitForLoadState('domcontentloaded')
}

async function ensureVoteButtonPressed(button: Locator) {
  await expect(button).toBeEnabled()
  if ((await button.getAttribute('aria-pressed')) === 'true') return

  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
}

async function ensureVoteButtonReleased(button: Locator) {
  await expect(button).toBeEnabled()
  if ((await button.getAttribute('aria-pressed')) !== 'true') return

  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'false')
}

test.describe('Trust Effects E2E — Self-Contained', () => {
  test.setTimeout(60000)

  test('listing creation records LISTING_CREATED trust action', async ({ browser }) => {
    await withContext(browser, 'tests/.auth/user.json', async (page) => {
      await createPcListing(page)
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await expectLatestTrustActions(page, ['Created a report'])
    })
  })

  test('approving a listing records LISTING_APPROVED trust action', async ({ browser }) => {
    let pcListingUrl = ''

    await withContext(browser, 'tests/.auth/user.json', async (page) => {
      pcListingUrl = await createPcListing(page)
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await approvePendingPcListingByUrl(page, pcListingUrl)
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await expectLatestTrustActions(page, ['Report was approved'])
    })
  })

  test('admin trust adjustment resets score, user listing stays pending, admin approval triggers LISTING_APPROVED', async ({
    browser,
  }) => {
    let pcListingUrl = ''

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await resetUserTrustScore(page, 'user@emuready')
    })

    await withContext(browser, 'tests/.auth/user.json', async (page) => {
      pcListingUrl = await createPcListing(page)
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await approvePendingPcListingByUrl(page, pcListingUrl)
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await expectLatestTrustActions(page, ['Report was approved'])
    })
  })

  test('rejecting a listing records LISTING_REJECTED trust action', async ({ browser }) => {
    let pcListingUrl = ''

    await withContext(browser, 'tests/.auth/user.json', async (page) => {
      pcListingUrl = await createPcListing(page)
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await rejectPendingPcListingByUrl(page, pcListingUrl)
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await expectLatestTrustActions(page, ['Report was rejected'])
    })
  })

  test('voting on a PC listing records UPVOTE trust action', async ({ browser }) => {
    const pcListingUrl = await ensureApprovedPcListing()

    await withContext(browser, 'tests/.auth/user.json', async (page) => {
      await page.goto(pcListingUrl)
      await page.waitForLoadState('domcontentloaded')

      const yesButton = page.getByRole('button', { name: 'Yes', exact: true })
      await expect(yesButton).toBeVisible()

      await ensureVoteButtonReleased(yesButton)
      await ensureVoteButtonPressed(yesButton)
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await expectLatestTrustActions(page, ['Upvoted a report'])
    })
  })

  test('voting on a handheld listing records UPVOTE trust action', async ({ browser }) => {
    await withContext(browser, 'tests/.auth/user.json', async (page) => {
      await openFirstHandheldListing(page)

      const yesButton = page.getByRole('button', { name: 'Yes', exact: true })
      await expect(yesButton).toBeVisible()

      await ensureVoteButtonReleased(yesButton)
      await ensureVoteButtonPressed(yesButton)
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await expectLatestTrustActions(page, ['Upvoted a report'])
    })
  })

  test('changing a vote (upvote → downvote) reverses previous then applies new trust', async ({
    browser,
  }) => {
    await withContext(browser, 'tests/.auth/user.json', async (page) => {
      await openFirstHandheldListing(page)

      const yesButton = page.getByRole('button', { name: 'Yes', exact: true })
      const noButton = page.getByRole('button', { name: 'No', exact: true })
      await expect(yesButton).toBeVisible()
      await expect(noButton).toBeVisible()

      await ensureVoteButtonPressed(yesButton)

      await noButton.click()
      await expect(noButton).toHaveAttribute('aria-pressed', 'true')
      await expect(yesButton).toHaveAttribute('aria-pressed', 'false')
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await expectLatestTrustActions(page, [
        'Trust reversal due to vote change or removal',
        'Downvoted a report',
      ])
    })
  })

  test('toggling off an upvote reverses the trust award', async ({ browser }) => {
    await withContext(browser, 'tests/.auth/user.json', async (page) => {
      await openFirstHandheldListing(page)

      const yesButton = page.getByRole('button', { name: 'Yes', exact: true })
      await expect(yesButton).toBeVisible()

      await ensureVoteButtonPressed(yesButton)

      await yesButton.click()
      await expect(yesButton).toHaveAttribute('aria-pressed', 'false')
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await expectLatestTrustActions(page, ['Trust reversal due to vote change or removal'])
    })
  })

  test('trust logs table shows action data with weights', async ({ browser }) => {
    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await page.goto('/admin/trust-logs', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/loading/i)).toBeHidden()

      const table = page.locator('table')
      await expect(table).toBeVisible()

      const headerText = await page.locator('thead').textContent()
      expect(headerText?.toLowerCase()).toContain('action')
      expect(headerText?.toLowerCase()).toContain('weight')

      const rows = page.locator('table tbody tr')
      expect(await rows.count()).toBeGreaterThan(0)

      await expect(rows.first()).toContainText(/[+-]?\d+/)
    })
  })
})
