import { test, expect } from './fixtures'
import {
  approveOpenReport,
  createPendingHandheldListingFixture,
  expectOpenReport,
} from './helpers/data-factory'
import type { Page } from '@playwright/test'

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
})
