import { randomUUID } from 'node:crypto'
import { test, expect } from './fixtures'
import { chooseOption, getPicker } from './helpers/pickers'
import { resetUserBanActionTarget } from './helpers/user-ban-fixtures'
import { USER_BAN_ACTION_TARGET, USER_BAN_TABLE_FIXTURE } from '../prisma/seed-data/userModeration'
import type { Page } from '@playwright/test'

async function openBans(page: Page, query = '') {
  await page.goto(`/admin/user-bans${query}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1, name: 'Bans' })).toBeVisible()
}

function getSearch(page: Page) {
  return page.getByRole('searchbox', { name: 'Search user or reason' })
}

function getBanRow(page: Page, text: string) {
  return page.getByRole('table', { name: 'Bans' }).getByRole('row').filter({ hasText: text })
}

async function openRowAction(page: Page, text: string, action: string) {
  await getBanRow(page, text)
    .getByRole('button', { name: /^Actions for the ban of / })
    .click()
  await page.getByRole('button', { name: action, exact: true }).click()
}

test.describe('Admin bans', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })

  test('shows how many bans there are', async ({ page }) => {
    await openBans(page)

    for (const label of ['active', 'permanent', 'expired', 'lifted']) {
      await expect(
        page.getByRole('listitem').filter({ hasText: new RegExp(`^[\\d,]+ ${label}$`) }),
      ).toBeVisible()
    }
  })

  test('lists user, reason, status and end', async ({ page }) => {
    await openBans(page, '?status=all')

    const table = page.getByRole('table', { name: 'Bans' })
    for (const name of ['User', 'Reason', 'Status', 'Until']) {
      await expect(table.getByRole('columnheader', { name })).toBeVisible()
    }
  })

  test('finds a ban by the name of the user', async ({ page }) => {
    await openBans(page, '?status=all')
    const row = getBanRow(page, USER_BAN_TABLE_FIXTURE.reason)

    await getSearch(page).fill(USER_BAN_TABLE_FIXTURE.name)
    await expect(row).toBeVisible()

    await getSearch(page).fill(`no ban matches ${randomUUID()}`)
    await expect(page.getByText('No bans found')).toBeVisible()
    await expect(row).toHaveCount(0)
  })

  test('filters by status', async ({ page }) => {
    await openBans(page)
    const status = page.getByRole('combobox', { name: 'Status' })
    const row = getBanRow(page, USER_BAN_TABLE_FIXTURE.reason)
    await getSearch(page).fill(USER_BAN_TABLE_FIXTURE.name)

    await status.selectOption({ label: 'Lifted' })
    await expect(row).toBeVisible()
    await status.selectOption({ label: 'Active' })
    await expect(row).toHaveCount(0)
  })

  test('asks for a user and a reason before a ban', async ({ page }) => {
    await openBans(page)
    await page.getByRole('button', { name: 'Ban user' }).click()

    const dialog = page.getByRole('dialog', { name: 'Ban user' })
    await expect(getPicker(page, 'User')).toBeVisible()
    await expect(dialog.getByRole('textbox', { name: 'Reason' })).toBeVisible()
    const length = dialog.getByRole('radiogroup', { name: 'Length' })
    await expect(length.getByRole('radio', { name: 'Until a date' })).toBeChecked()
    await expect(length.getByRole('radio', { name: 'Permanent' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Ban user' })).toBeDisabled()
  })

  test('shows the details of a ban', async ({ page }) => {
    await openBans(page, '?status=lifted')
    await getSearch(page).fill(USER_BAN_TABLE_FIXTURE.name)
    await openRowAction(page, USER_BAN_TABLE_FIXTURE.reason, 'View details')

    const dialog = page.getByRole('dialog', { name: `Ban of ${USER_BAN_TABLE_FIXTURE.name}` })
    await expect(dialog).toContainText(USER_BAN_TABLE_FIXTURE.reason)
    await expect(dialog).toContainText('Lifted')
  })

  test('bans a user and lifts the ban', async ({ page }) => {
    const reason = `E2E user ban create and lift flow ${randomUUID()}`
    await resetUserBanActionTarget()
    await openBans(page, '?status=all')

    await page.getByRole('button', { name: 'Ban user' }).click()
    const dialog = page.getByRole('dialog', { name: 'Ban user' })
    await chooseOption(page, 'User', USER_BAN_ACTION_TARGET.email)
    await dialog.getByRole('textbox', { name: 'Reason' }).fill(reason)
    await dialog.getByText('Permanent', { exact: true }).click()
    await dialog.getByRole('button', { name: 'Ban user' }).click()
    await expect(dialog).toBeHidden()

    await getSearch(page).fill(reason)
    await expect(getBanRow(page, reason)).toContainText('Permanent')

    await openRowAction(page, reason, 'Lift ban')
    const question = page.getByRole('dialog', {
      name: `Lift the ban of ${USER_BAN_ACTION_TARGET.name}?`,
    })
    await question.getByRole('button', { name: 'Lift ban' }).click()

    await expect(question).toBeHidden()
    await expect(getBanRow(page, reason)).toContainText('Lifted')
  })
})
