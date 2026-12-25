import { randomUUID } from 'node:crypto'
import { test } from './fixtures'
import { expectFlagDetails, openFlag } from './helpers/admin-reports'
import { createPcReport, createReport, withContext } from './helpers/data-factory'

test.describe('Flags from users reach the admin page', () => {
  test('shows the flag of a Handheld Report', async ({ browser }) => {
    const description = `E2E handheld report admin review ${randomUUID()}`

    await withContext(browser, 'tests/.auth/author.json', async (page) => {
      await createReport(page, description)
    })
    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await openFlag(page, 'Handheld', description)
      await expectFlagDetails(page, 'Handheld')
    })
  })

  test('shows the flag of a PC Report', async ({ browser }) => {
    const description = `E2E PC report admin review ${randomUUID()}`

    await withContext(browser, 'tests/.auth/author.json', async (page) => {
      await createPcReport(page, description)
    })
    await withContext(browser, 'tests/.auth/super_admin.json', async (page) => {
      await openFlag(page, 'PC', description)
      await expectFlagDetails(page, 'PC')
    })
  })
})
