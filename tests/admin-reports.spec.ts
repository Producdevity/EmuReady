import { test, expect } from './fixtures'
import {
  HANDHELD_REPORT_DESCRIPTION,
  PC_REPORT_DESCRIPTION,
  expectFlagDetails,
  getFlagRows,
  openFlag,
  openFlags,
} from './helpers/admin-reports'
import { createPcReport, createReport, withContext } from './helpers/data-factory'
import { pickChoice } from './helpers/pickers'
import { expectEveryRowToMatch } from './helpers/rows'

test.describe('Flagged reports', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })
  test.beforeAll(async ({ browser }) => {
    await withContext(browser, 'tests/.auth/author.json', async (page) => {
      await createReport(page, HANDHELD_REPORT_DESCRIPTION)
      await createPcReport(page, PC_REPORT_DESCRIPTION)
    })
  })

  test('filters by status', async ({ page }) => {
    await openFlags(page)
    const rows = getFlagRows(page)

    await pickChoice(page, 'Status', 'Resolved')
    await expect(rows.first().or(page.getByText('No flags found'))).toBeVisible()
    await expect(rows.filter({ hasText: 'Pending' })).toHaveCount(0)

    await pickChoice(page, 'Status', 'Pending')
    await expectEveryRowToMatch(rows, /Pending/)
  })

  test('shows a flagged Handheld Report', async ({ page }) => {
    await openFlag(page, 'Handheld', HANDHELD_REPORT_DESCRIPTION)
    await expectFlagDetails(page, 'Handheld')
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled()
  })

  test('shows a flagged PC Report', async ({ page }) => {
    await openFlag(page, 'PC', PC_REPORT_DESCRIPTION)
    await expectFlagDetails(page, 'PC')
  })
})
