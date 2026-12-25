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

async function openTrustLog(page: Page, search?: string) {
  const query = search ? `?search=${encodeURIComponent(search)}` : ''
  await page.goto(`/admin/trust-logs${query}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1, name: 'Trust log' })).toBeVisible()
  return page.getByRole('list', { name: 'Trust log' }).getByRole('listitem')
}

async function expectLatestTrustActions(page: Page, actions: string[]) {
  const entries = await openTrustLog(page, ACTOR_EMAIL)

  await expect
    .poll(async () => {
      const latest = (await entries.allInnerTexts()).slice(0, actions.length)
      return actions.every((action) => latest.some((entry) => entry.includes(action)))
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

/** The button changes at once, so wait until the server has the vote. */
async function sendVote(button: Locator) {
  const saved = button
    .page()
    .waitForResponse(
      (response) => response.request().method() === 'POST' && /istings\.vote/.test(response.url()),
    )
  await button.click()
  expect((await saved).ok()).toBe(true)
}

async function ensureVoteButtonPressed(button: Locator) {
  await expect(button).toBeEnabled()
  if ((await button.getAttribute('aria-pressed')) === 'true') return

  await sendVote(button)
  await expect(button).toHaveAttribute('aria-pressed', 'true')
}

async function ensureVoteButtonReleased(button: Locator) {
  await expect(button).toBeEnabled()
  if ((await button.getAttribute('aria-pressed')) !== 'true') return

  await sendVote(button)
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
      await resetUserTrustScore(page, ACTOR_EMAIL)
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

      await sendVote(noButton)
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

      await sendVote(yesButton)
      await expect(yesButton).toHaveAttribute('aria-pressed', 'false')
    })

    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await expectLatestTrustActions(page, ['Trust reversal due to vote change or removal'])
    })
  })

  test('the trust log shows the points and the user of an entry', async ({ browser }) => {
    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      const entry = (await openTrustLog(page)).first()
      await expect(entry).toContainText(/[+-]\d+/)

      await entry.getByRole('button').click()
      await expect(entry.getByRole('term').filter({ hasText: 'Trust now' })).toBeVisible()
    })
  })
})
