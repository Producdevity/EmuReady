import { setupClerkTestingToken } from '@clerk/testing/playwright'
import { test, expect } from './fixtures'
import { getReportLinkRecords } from './helpers/data-factory'
import { getPicker } from './helpers/pickers'
import type { Page } from '@playwright/test'

type Records = Awaited<ReturnType<typeof getReportLinkRecords>>

// Docked Mode is off by default, so only the link can turn it on.
const CONFIG = Buffer.from('[System]\nuse_docked_mode=true\n').toString('base64url')

const KINDS = [
  {
    name: 'Handheld',
    path: '/listings/new',
    getHardwareIds: ({ device }: Records) => ({ deviceId: device.id }),
    getHardware: ({ device }: Records) => [{ field: 'Device', text: device.modelName }],
  },
  {
    name: 'PC',
    path: '/pc-listings/new',
    getHardwareIds: ({ cpu, gpu }: Records) => ({ cpuId: cpu.id, gpuId: gpu.id }),
    getHardware: ({ cpu, gpu }: Records) => [
      { field: 'Processor', text: cpu.modelName },
      { field: 'Graphics card', text: gpu.modelName },
    ],
  },
] as const

type Kind = (typeof KINDS)[number]

let records: Records

test.beforeAll(async () => {
  records = await getReportLinkRecords()
})

function getAddress(kind: Kind): string {
  const ids = new URLSearchParams({
    gameId: records.game.id,
    ...kind.getHardwareIds(records),
    emulatorId: records.emulator.id,
  })
  return `${kind.path}?${ids}`
}

async function countCreatedReports(page: Page): Promise<() => number> {
  let count = 0
  await page.route(/\/api\/trpc\/[^?]*istings\.create\b/, async (route) => {
    count += 1
    await route.abort()
  })
  return () => count
}

async function expectFilledIn(page: Page, kind: Kind) {
  const summary = page.getByRole('dialog', { name: '1 setting filled in' })
  await expect(summary).toBeVisible({ timeout: 30_000 })
  await expect(summary).toContainText('From the link')
  await summary.getByRole('button', { name: 'Done' }).click()
  await expect(summary).toBeHidden()

  await expect(getPicker(page, 'Game')).toContainText(records.game.title)
  await expect(getPicker(page, 'Emulator')).toContainText(records.emulator.name)
  for (const { field, text } of kind.getHardware(records)) {
    await expect(getPicker(page, field)).toContainText(text)
  }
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

test.describe('Report link, signed in', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  for (const kind of KINDS) {
    test(`fills in a ${kind.name} Report and sends nothing`, async ({ page }) => {
      const getCreatedCount = await countCreatedReports(page)
      const address = getAddress(kind)
      await page.goto(`${address}#config=${CONFIG}`)

      await expectFilledIn(page, kind)
      await expectAddress(page, address)
      expect(getCreatedCount()).toBe(0)
    })
  }
})

test('Report link keeps the fields and the settings through sign-in', async ({ page }) => {
  await setupClerkTestingToken({ page })
  const [kind] = KINDS
  const address = getAddress(kind)
  await page.goto(`${address}#config=${CONFIG}`)
  await expect(page.getByText('Sign in to add a report')).toBeVisible()
  await expectAddress(page, address)

  await page.getByRole('main').getByRole('button', { name: 'Sign in', exact: true }).click()
  // These input names are part of Clerk's public API.
  await page.locator('input[name="identifier"]').fill('user@emuready.com')
  await page.getByRole('button', { name: /^continue$/i }).click()
  await page.locator('input[name="password"]').fill('DevPassword123!')
  await page.getByRole('button', { name: /^continue$/i }).click()

  await expectFilledIn(page, kind)
  await expectAddress(page, address)
})
