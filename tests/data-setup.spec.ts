import { test } from '@playwright/test'
import {
  ensureApprovedPcListing,
  createHandheldListing,
  expectOwnHandheldReportBlocked,
  expectOwnPcReportBlocked,
  withContext,
} from './helpers/data-factory'

test.describe.serial('Test Data Setup', () => {
  test.setTimeout(120000)

  test('ensure handheld listing creation works', async ({ browser }) => {
    await withContext(browser, 'tests/.auth/user.json', async (page) => {
      await createHandheldListing(page)
    })
  })

  test('ensure approved PC listing exists for list and voting tests', async () => {
    await ensureApprovedPcListing()
  })

  test('prevents reporting own handheld listing', async ({ browser }) => {
    await withContext(browser, 'tests/.auth/author.json', async (page) => {
      await expectOwnHandheldReportBlocked(page)
    })
  })

  test('prevents reporting own PC listing', async ({ browser }) => {
    await withContext(browser, 'tests/.auth/author.json', async (page) => {
      await expectOwnPcReportBlocked(page)
    })
  })
})
