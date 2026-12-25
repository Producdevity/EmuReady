import { test, expect } from './fixtures'
import {
  approveOpenReport,
  createPendingHandheldListingFixture,
  createPendingPcListingFixture,
  expectOpenReport,
} from './helpers/data-factory'
import type { Locator, Page } from '@playwright/test'

async function openReviewDialog(page: Page, path: string, action: 'Approve' | 'Reject') {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('button', { name: action, exact: true }).click()

  const dialog = page.getByRole('dialog', { name: new RegExp(`^${action} `) })
  await expect(dialog).toBeVisible()

  return dialog
}

async function expectSharedReviewDetails(dialog: Locator) {
  for (const label of ['Rating', 'Emulator', 'Submitted by', 'Submitted']) {
    await expect(dialog.getByRole('term').filter({ hasText: label }).first()).toBeVisible()
  }
}

async function closeDialog(dialog: Locator) {
  await dialog.getByRole('button', { name: /cancel/i }).click()
  await expect(dialog).toBeHidden()
}

test.describe('Report approvals', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })

  async function openApprovals(page: Page) {
    const { id } = await createPendingHandheldListingFixture()
    await page.goto(`/admin/approvals?sortField=createdAt&sortDirection=desc&open=${id}`, {
      waitUntil: 'domcontentloaded',
    })
    await expect(page.getByRole('heading', { level: 1, name: 'Handheld approvals' })).toBeVisible()
    await expectOpenReport(page, `/listings/${id}`)
    return page.getByRole('list', { name: 'Pending Handheld Reports' }).getByRole('listitem')
  }

  test('shows a waiting report with its details', async ({ page }) => {
    const rows = await openApprovals(page)
    await expect(rows.first()).toBeVisible()

    for (const label of ['Device', 'Emulator', 'User', 'Sent']) {
      await expect(page.getByRole('term').filter({ hasText: label }).first()).toBeVisible()
    }
    await expect(page.getByRole('button', { name: /^Approve( anyway)?$/ })).toBeVisible()
  })

  test('offers reasons to reject', async ({ page }) => {
    await openApprovals(page)
    const reject = page.getByRole('button', { name: 'Reject', exact: true })
    await reject.click()

    await expect(page.getByRole('button', { name: 'Missing information' })).toBeVisible()
    await page.getByRole('textbox', { name: 'Note for the user, optional' }).fill('No version')
    await expect(page.getByRole('button', { name: 'Reject with only this note' })).toBeVisible()
    await reject.click()
    await expect(page.getByRole('button', { name: 'Missing information' })).toBeHidden()
  })

  test('brings a report back with Undo', async ({ page }) => {
    await openApprovals(page)
    const title = await page.getByRole('heading', { level: 2 }).first().innerText()
    await page.getByRole('button', { name: /^Approve( anyway)?$/ }).click()
    await page.getByRole('button', { name: 'Undo' }).click()

    await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()
    await expect(page.getByRole('heading', { level: 2, name: title }).first()).toBeVisible()
  })

  test('approves a report and opens the next one', async ({ page }) => {
    await openApprovals(page)
    const approved = new URL(page.url()).searchParams.get('open')
    await approveOpenReport(page)

    await expect(page.getByRole('button', { name: /^More for / })).toBeVisible()
    expect(new URL(page.url()).searchParams.get('open')).not.toBe(approved)
  })

  test('offers actions for the selected reports', async ({ page }) => {
    const rows = await openApprovals(page)
    await rows.first().getByRole('checkbox').check()

    await expect(page.getByText('1 selected')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Approve selected' })).toBeVisible()
    await page.getByRole('button', { name: 'Reject selected' }).click()
    const dialog = page.getByRole('dialog', { name: 'Reject 1 Handheld Report?' })
    await closeDialog(dialog)

    await page.getByRole('button', { name: 'Clear', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Approve selected' })).toBeHidden()
  })

  test('should use the shared approval modal on listing detail pages', async ({ page }) => {
    const fixture = await createPendingHandheldListingFixture()

    const approveDialog = await openReviewDialog(page, fixture.path, 'Approve')
    await expect(approveDialog.getByText(/approve handheld report:/i)).toBeVisible()
    await expectSharedReviewDetails(approveDialog)
    await expect(approveDialog.getByText('Device')).toBeVisible()
    await expect(
      approveDialog.getByRole('button', { name: /confirm approval|approve anyway/i }),
    ).toBeVisible()
    await closeDialog(approveDialog)

    const rejectDialog = await openReviewDialog(page, fixture.path, 'Reject')
    await expect(rejectDialog.getByText(/reject handheld report:/i)).toBeVisible()
    await expectSharedReviewDetails(rejectDialog)
    await expect(rejectDialog.getByText('Missing information')).toBeVisible()
    await expect(rejectDialog.getByRole('button', { name: /confirm rejection/i })).toBeVisible()
    await closeDialog(rejectDialog)
  })

  test('should use the shared approval modal on PC listing detail pages', async ({ page }) => {
    const fixture = await createPendingPcListingFixture()

    const approveDialog = await openReviewDialog(page, fixture.path, 'Approve')
    await expect(approveDialog.getByText(/approve pc report:/i)).toBeVisible()
    await expectSharedReviewDetails(approveDialog)
    await expect(approveDialog.getByText('Processor')).toBeVisible()
    await expect(
      approveDialog.getByRole('button', { name: /confirm approval|approve anyway/i }),
    ).toBeVisible()
    await closeDialog(approveDialog)

    const rejectDialog = await openReviewDialog(page, fixture.path, 'Reject')
    await expect(rejectDialog.getByText(/reject pc report:/i)).toBeVisible()
    await expectSharedReviewDetails(rejectDialog)
    await expect(rejectDialog.getByText('Missing information')).toBeVisible()
    await expect(rejectDialog.getByRole('button', { name: /confirm rejection/i })).toBeVisible()
    await closeDialog(rejectDialog)
  })
})
