import { setupClerkTestingToken } from '@clerk/testing/playwright'
import { test, expect } from './fixtures'
import { getReportLinkRecords } from './helpers/data-factory'
import { getPicker } from './helpers/pickers'
import type { Page } from '@playwright/test'

// Docked Mode is off by default, so only the link can turn it on.
const CONFIG = Buffer.from('[System]\nuse_docked_mode=true\n').toString('base64url')

type Records = Awaited<ReturnType<typeof getReportLinkRecords>>

let records: Records

test.beforeAll(async () => {
  records = await getReportLinkRecords()
})

function getParameters(hardwareIds: Record<string, string>): string {
  const ids = new URLSearchParams({
    gameId: records.game.id,
    ...hardwareIds,
    emulatorId: records.emulator.id,
  })
  return ids.toString()
}

async function countCreatedReports(page: Page): Promise<() => number> {
  let count = 0
  await page.route(/\/api\/trpc\/[^?]*istings\.create\b/, async (route) => {
    count += 1
    await route.abort()
  })
  return () => count
}

async function expectFilledIn(page: Page, hardware: Record<string, string>) {
  const summary = page.getByRole('dialog', { name: '1 setting filled in' })
  await expect(summary).toBeVisible({ timeout: 30_000 })
  await expect(summary).toContainText('From the link')
  await summary.getByRole('button', { name: 'Done' }).click()
  await expect(summary).toBeHidden()

  await expect(getPicker(page, 'Game')).toContainText(records.game.title)
  await expect(getPicker(page, 'Emulator')).toContainText(records.emulator.name)
  for (const [field, text] of Object.entries(hardware)) {
    await expect(getPicker(page, field)).toContainText(text)
  }
  await expectDockedMode(page)
}

async function expectDockedMode(page: Page) {
  await expect(
    page.getByRole('radiogroup', { name: /^Docked Mode/ }).getByRole('radio', { name: 'On' }),
  ).toBeChecked()
}

async function expectAddress(page: Page, address: string) {
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('')
  const actual = new URL(page.url())
  const expected = new URL(address, actual)
  // The sign-in check of Clerk's test server sorts the parameters.
  actual.searchParams.sort()
  expected.searchParams.sort()
  expect(actual.href).toBe(expected.href)
}

test.describe('signed in', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  test('Report link fills in a PC Report, keeps the draft through a reload and sends nothing', async ({
    page,
  }) => {
    const { cpu, gpu } = records
    const getCreatedCount = await countCreatedReports(page)
    const parameters = getParameters({ cpuId: cpu.id, gpuId: gpu.id })
    await page.goto(`/reports/pc/new?${parameters}#config=${CONFIG}`)

    await expectFilledIn(page, { Processor: cpu.modelName, 'Graphics card': gpu.modelName })
    await expectAddress(page, `/pc-listings/new?${parameters}`)

    const note = page.getByRole('textbox', { name: 'Note', exact: true })
    await note.fill('Runs well')
    await expect(page.getByText('Draft saved in this browser.')).toBeVisible()
    await page.reload()
    await expect(note).toHaveValue('Runs well')
    await expectDockedMode(page)
    expect(getCreatedCount()).toBe(0)
  })
})

test('Report link keeps a Handheld Report through sign-in', async ({ page }) => {
  await setupClerkTestingToken({ page })
  const { device } = records
  const parameters = getParameters({ deviceId: device.id })
  const address = `/listings/new?${parameters}`
  await page.goto(`/reports/handheld/new?${parameters}#config=${CONFIG}`)
  await expect(page.getByText('Sign in to add a report')).toBeVisible()
  await expectAddress(page, address)

  await page.getByRole('main').getByRole('button', { name: 'Sign in', exact: true }).click()
  // These input names are part of Clerk's public API.
  await page.locator('input[name="identifier"]').fill('user@emuready.com')
  await page.getByRole('button', { name: /^continue$/i }).click()
  await page.locator('input[name="password"]').fill('DevPassword123!')
  await page.getByRole('button', { name: /^continue$/i }).click()

  await expectFilledIn(page, { Device: device.modelName })
  await expectAddress(page, address)
})
