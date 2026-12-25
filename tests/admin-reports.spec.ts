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
import { expectEveryRowToMatch } from './helpers/rows'

test.describe('Flagged reports', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })
  test.beforeAll(async ({ browser }) => {
    await withContext(browser, 'tests/.auth/author.json', async (page) => {
      await createReport(page, HANDHELD_REPORT_DESCRIPTION)
      await createPcReport(page, PC_REPORT_DESCRIPTION)
    })
  })

  test('lists the flags with their status', async ({ page }) => {
    await openFlags(page)

    await expectEveryRowToMatch(getFlagRows(page), /Pending|In review|Resolved|Dismissed/)
    for (const label of ['pending', 'in review', 'resolved', 'dismissed']) {
      await expect(
        page.getByRole('listitem').filter({ hasText: new RegExp(`^[\\d,]+ ${label}$`) }),
      ).toBeVisible()
    }
  })

  test('filters by status', async ({ page }) => {
    await openFlags(page)
    const status = page.getByRole('combobox', { name: 'Status' })
    const rows = getFlagRows(page)

    await status.selectOption({ label: 'Resolved' })
    await expect(rows.first().or(page.getByText('No flags found'))).toBeVisible()
    await expect(rows.filter({ hasText: 'Pending' })).toHaveCount(0)

    await status.selectOption({ label: 'Pending' })
    await expectEveryRowToMatch(rows, /Pending/)
  })

  test('shows a flagged Handheld Report', async ({ page }) => {
    await openFlag(page, 'Handheld', HANDHELD_REPORT_DESCRIPTION)
    await expectFlagDetails(page, 'Handheld')
  })

  test('shows a flagged PC Report', async ({ page }) => {
    await openFlag(page, 'PC', PC_REPORT_DESCRIPTION)
    await expectFlagDetails(page, 'PC')
  })

  test('saves a status only after a change', async ({ page }) => {
    await openFlag(page, 'Handheld', HANDHELD_REPORT_DESCRIPTION)
    const save = page.getByRole('button', { name: 'Save', exact: true })
    await expect(save).toBeDisabled()

    const status = page.getByRole('radiogroup', { name: 'Status' })
    await status.getByRole('radio', { checked: true }).press('ArrowRight')
    await expect(save).toBeEnabled()
  })
})
