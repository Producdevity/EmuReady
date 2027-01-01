import { randomUUID } from 'node:crypto'
import { test, expect } from './fixtures'
import { chooseOption, pickChoice } from './helpers/pickers'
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

  test('filters by status', async ({ page }) => {
    await openBans(page)
    const row = getBanRow(page, USER_BAN_TABLE_FIXTURE.reason)
    await getSearch(page).fill(USER_BAN_TABLE_FIXTURE.name)

    await pickChoice(page, 'Status', 'Lifted')
    await expect(row).toBeVisible()
    await pickChoice(page, 'Status', 'Active')
    await expect(row).toHaveCount(0)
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
