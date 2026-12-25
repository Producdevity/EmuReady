import { randomUUID } from 'node:crypto'
import { expect } from '@playwright/test'
import { createPrismaClient } from '@/server/prisma-client'
import { ApprovalStatus, PcOs, type PrismaClient } from '@orm/client'
import { registerCookieConsent } from './cookie-consent'
import { registerExternalServiceMocks } from './external-services'
import { chooseOption, openPicker } from './pickers'
import type { Browser, Locator, Page } from '@playwright/test'

const VALID_CUSTOM_FIELD_TEXT_VALUE = 'https://example.com'
const HANDHELD_LISTING_GAME_SEARCH_TERM = 'Mario Kart 8 Deluxe'
const HANDHELD_LISTING_EMULATOR_SEARCH_TERM = 'Ryujinx'
const PC_LISTING_GAME_SEARCH_TERM = 'Mario Kart 8 Deluxe'
const PC_LISTING_EMULATOR_SEARCH_TERM = 'Ryujinx'
const PC_LISTING_CPU_BRAND_NAME = 'E2E'
const PC_LISTING_CPU_MODEL_PREFIX = 'E2E CPU'
const REPORT_TARGET_AUTHOR_EMAIL = 'user@emuready.com'
const REPORTER_EMAIL = 'author@emuready.com'

interface PcListingCandidate {
  gameSearchTerm: string
  cpuSearchTerm: string
  gpuSearchTerm?: string
}

interface ListingFixture {
  id: string
  path: string
}

async function fillEmptySelects(page: Page) {
  const selects = page.locator('main form select')
  const selectCount = await selects.count()

  for (let i = 0; i < selectCount; i++) {
    const sel = selects.nth(i)
    if (!(await sel.isVisible())) continue

    const currentValue = await sel.inputValue()
    if (currentValue && currentValue.length > 0) continue

    const options = sel.locator('option')
    const optionCount = await options.count()
    if (optionCount < 2) continue

    for (let j = 0; j < optionCount; j++) {
      const value = await options.nth(j).getAttribute('value')
      if (value && value.length > 0) {
        await sel.selectOption(value)
        break
      }
    }
  }
}

async function fillRequiredPickers(page: Page) {
  const emptyPickers = page.locator(
    'main form button[role="combobox"][aria-required="true"][data-placeholder]',
  )
  while ((await emptyPickers.count()) > 0) {
    const picker = emptyPickers.first()
    const name = await picker.evaluate(
      (field: HTMLButtonElement) => field.ariaLabel ?? field.labels[0]?.textContent,
    )
    if (!name) throw new Error('Expected a required picker to have a name')
    const surface = await openPicker(page, name.trim())
    await surface.getByRole('option').first().click()
    await expect(surface).toBeHidden()
  }
}

async function fillEmptyTextInputs(page: Page) {
  const textInputs = page.locator(
    'main form input:is([type="text"], [type="number"], [type="url"])',
  )
  const inputCount = await textInputs.count()

  for (let i = 0; i < inputCount; i++) {
    const input = textInputs.nth(i)
    if (!(await input.isVisible())) continue

    const currentValue = await input.inputValue()
    if (currentValue && currentValue.length > 0) continue

    const type = await input.getAttribute('type')
    if (type === 'number') {
      await input.fill('1')
    } else {
      await input.fill(VALID_CUSTOM_FIELD_TEXT_VALUE)
    }
  }
}

async function answerRequiredBooleanFields(page: Page) {
  const fields = page.locator('main form [role="radiogroup"][aria-required="true"]')
  for (const field of await fields.all()) {
    if (await field.isVisible()) await field.locator('label').last().click()
  }
}

export async function chooseBestRating(page: Page) {
  const rating = page.getByRole('slider', { name: 'Rating' })
  await rating.press('End')
  await expect(rating).toHaveAttribute('aria-valuetext', 'Perfect')
}

export async function fillAllRequiredCustomFields(page: Page) {
  await fillEmptySelects(page)
  await fillRequiredPickers(page)
  await fillEmptyTextInputs(page)
  await answerRequiredBooleanFields(page)
}

/** After an earlier report the hardware and the emulator are filled in and stand in one line. */
async function openReportSetup(page: Page) {
  const change = page.getByRole('button', { name: 'Change the hardware or the emulator' })
  if (await change.isVisible()) await change.click()
}

export async function createHandheldListing(page: Page): Promise<void> {
  await page.goto('/listings/new')
  await expect(page.getByRole('heading', { name: 'Add report' })).toBeVisible()

  await chooseOption(page, 'Game', HANDHELD_LISTING_GAME_SEARCH_TERM)
  await openReportSetup(page)
  await chooseOption(page, 'Device', 'ROG')
  await chooseOption(page, 'Emulator', HANDHELD_LISTING_EMULATOR_SEARCH_TERM)

  await expect(
    page.getByRole('heading', { name: `${HANDHELD_LISTING_EMULATOR_SEARCH_TERM} settings` }),
  ).toBeVisible()

  await fillAllRequiredCustomFields(page)
  await chooseBestRating(page)

  const notesField = page.getByLabel('Note', { exact: true })
  await expect(notesField).toBeVisible()
  await notesField.fill(`E2E test handheld listing ${randomUUID()}`)

  const submitBtn = page.getByRole('button', { name: 'Submit report' })
  await submitBtn.click()

  await expect(page).toHaveURL(/\/listings\/[^/]+\/added$/)
}

async function fillPcListingForm(page: Page, candidate: PcListingCandidate): Promise<void> {
  await page.goto('/pc-listings/new')
  await page.waitForLoadState('domcontentloaded')

  await chooseOption(page, 'Game', candidate.gameSearchTerm)
  await openReportSetup(page)
  await chooseOption(page, 'Processor', candidate.cpuSearchTerm)

  if (candidate.gpuSearchTerm) {
    await chooseOption(page, 'Graphics card', candidate.gpuSearchTerm)
  }

  const memoryInput = page.getByLabel('Memory in GB')
  await expect(memoryInput).toBeVisible()
  await memoryInput.fill('16')

  const osSelect = page.getByRole('combobox', { name: 'Operating system' })
  await expect(osSelect).toBeVisible()
  await osSelect.selectOption({ label: 'Windows' })

  const osVersionInput = page.getByLabel('Version of the operating system')
  await expect(osVersionInput).toBeVisible()
  await osVersionInput.fill('Windows 11')

  await chooseOption(page, 'Emulator', PC_LISTING_EMULATOR_SEARCH_TERM)

  await expect(
    page.getByRole('heading', { name: `${PC_LISTING_EMULATOR_SEARCH_TERM} settings` }),
  ).toBeVisible()

  await fillAllRequiredCustomFields(page)
  await chooseBestRating(page)

  const notesField = page.getByLabel('Note', { exact: true })
  await expect(notesField).toBeVisible()
  await notesField.fill(`E2E test PC listing ${randomUUID()}`)
}

async function createPcListingCpu(): Promise<string> {
  const prisma = createPrismaClient()
  const modelName = `${PC_LISTING_CPU_MODEL_PREFIX} ${randomUUID()}`

  try {
    const brand = await prisma.deviceBrand.upsert({
      where: { name: PC_LISTING_CPU_BRAND_NAME },
      update: {},
      create: { name: PC_LISTING_CPU_BRAND_NAME },
    })

    await prisma.cpu.create({
      data: {
        brandId: brand.id,
        modelName,
      },
    })
  } finally {
    await prisma.$disconnect()
  }

  return modelName
}

async function createPcListingCpuFixture(prisma: PrismaClient): Promise<string> {
  const modelName = `${PC_LISTING_CPU_MODEL_PREFIX} ${randomUUID()}`

  const brand = await prisma.deviceBrand.upsert({
    where: { name: PC_LISTING_CPU_BRAND_NAME },
    update: {},
    create: { name: PC_LISTING_CPU_BRAND_NAME },
  })

  const cpu = await prisma.cpu.create({
    data: {
      brandId: brand.id,
      modelName,
    },
    select: { id: true },
  })

  return cpu.id
}

async function submitPcListingForm(page: Page): Promise<'created' | 'already-exists'> {
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes('/api/trpc/pcListings.create') &&
      response.request().method() === 'POST',
  )

  await page.getByRole('button', { name: 'Submit report' }).click()

  const response = await responsePromise
  if (response.status() === 409) return 'already-exists'
  if (!response.ok()) {
    throw new Error(`PC listing creation failed with HTTP ${response.status()}`)
  }

  await page.waitForURL(/\/pc-listings\/[^/]+\/added$/)
  return 'created'
}

export async function createPcListing(page: Page): Promise<string> {
  await fillPcListingForm(page, {
    gameSearchTerm: PC_LISTING_GAME_SEARCH_TERM,
    cpuSearchTerm: await createPcListingCpu(),
  })

  const result = await submitPcListingForm(page)
  if (result === 'created') return page.url().replace(/\/added$/, '')

  throw new Error('createPcListing: unique CPU fixture still produced a duplicate listing')
}

function getListingIdFromDetailUrl(detailUrl: string): string {
  const segments = new URL(detailUrl, 'http://localhost:3000').pathname.split('/').filter(Boolean)
  const listingId = segments[segments.length - 1]

  if (!listingId) throw new Error(`Could not determine listing id from ${detailUrl}`)

  return listingId
}

async function getE2EUserId(prisma: PrismaClient, email: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } })

  if (!user) throw new Error(`Could not find E2E user: ${email}`)

  return user.id
}

async function getFixtureListingDependencies(prisma: PrismaClient) {
  const game = await prisma.game.findFirst({
    where: { status: ApprovalStatus.APPROVED },
    select: { id: true, systemId: true },
  })
  if (!game) throw new Error('Could not find approved game for report fixture')

  const emulator = await prisma.emulator.findFirst({
    where: { systems: { some: { id: game.systemId } } },
    select: { id: true },
  })
  if (!emulator) throw new Error('Could not find emulator for report fixture')

  const performance = await prisma.performanceScale.findFirst({ select: { id: true } })
  if (!performance) throw new Error('Could not find performance scale for report fixture')

  return { emulator, game, performance }
}

export async function createPendingHandheldListingFixture(
  authorEmail: string = REPORTER_EMAIL,
): Promise<ListingFixture> {
  const prisma = createPrismaClient()

  try {
    const authorId = await getE2EUserId(prisma, authorEmail)
    const { game, emulator, performance } = await getFixtureListingDependencies(prisma)
    const device = await prisma.device.findFirst({ select: { id: true } })
    if (!device) throw new Error('Could not find device for pending report fixture')

    const listing = await prisma.listing.create({
      data: {
        authorId,
        gameId: game.id,
        emulatorId: emulator.id,
        deviceId: device.id,
        performanceId: performance.id,
        status: ApprovalStatus.PENDING,
        notes: `E2E pending report fixture ${randomUUID()}`,
      },
      select: { id: true },
    })

    return { id: listing.id, path: `/listings/${listing.id}` }
  } finally {
    await prisma.$disconnect()
  }
}

export async function createPendingPcListingFixture(
  authorEmail: string = REPORTER_EMAIL,
): Promise<ListingFixture> {
  const prisma = createPrismaClient()

  try {
    const authorId = await getE2EUserId(prisma, authorEmail)
    const { game, emulator, performance } = await getFixtureListingDependencies(prisma)
    const cpuId = await createPcListingCpuFixture(prisma)

    const pcListing = await prisma.pcListing.create({
      data: {
        authorId,
        gameId: game.id,
        emulatorId: emulator.id,
        cpuId,
        memorySize: 16,
        os: PcOs.WINDOWS,
        osVersion: 'Windows 11',
        performanceId: performance.id,
        status: ApprovalStatus.PENDING,
        notes: `E2E pending PC report fixture ${randomUUID()}`,
      },
      select: { id: true },
    })

    return { id: pcListing.id, path: `/pc-listings/${pcListing.id}` }
  } finally {
    await prisma.$disconnect()
  }
}

async function createApprovedHandheldListingFixture(authorEmail: string): Promise<ListingFixture> {
  const prisma = createPrismaClient()

  try {
    const authorId = await getE2EUserId(prisma, authorEmail)
    const { game, emulator, performance } = await getFixtureListingDependencies(prisma)
    const device = await prisma.device.findFirst({ select: { id: true } })
    if (!device) throw new Error('Could not find device for report fixture')

    const listing = await prisma.listing.create({
      data: {
        authorId,
        gameId: game.id,
        emulatorId: emulator.id,
        deviceId: device.id,
        performanceId: performance.id,
        status: ApprovalStatus.APPROVED,
        processedAt: new Date(),
        notes: `E2E report fixture ${randomUUID()}`,
      },
      select: { id: true },
    })

    return { id: listing.id, path: `/listings/${listing.id}` }
  } finally {
    await prisma.$disconnect()
  }
}

async function createApprovedPcListingFixture(authorEmail: string): Promise<ListingFixture> {
  const prisma = createPrismaClient()

  try {
    const authorId = await getE2EUserId(prisma, authorEmail)
    const { game, emulator, performance } = await getFixtureListingDependencies(prisma)
    const cpu = await prisma.cpu.findFirst({ select: { id: true } })
    if (!cpu) throw new Error('Could not find CPU for report fixture')

    const pcListing = await prisma.pcListing.create({
      data: {
        authorId,
        gameId: game.id,
        emulatorId: emulator.id,
        cpuId: cpu.id,
        memorySize: 16,
        os: PcOs.WINDOWS,
        osVersion: 'Windows 11',
        performanceId: performance.id,
        status: ApprovalStatus.APPROVED,
        processedAt: new Date(),
        notes: `E2E PC report fixture ${randomUUID()}`,
      },
      select: { id: true },
    })

    return { id: pcListing.id, path: `/pc-listings/${pcListing.id}` }
  } finally {
    await prisma.$disconnect()
  }
}

async function confirmApprovalDialog(page: Page) {
  const dialog = page.locator('[role="dialog"]')
  await expect(dialog).toBeVisible()

  const confirmButton = dialog.getByRole('button', {
    name: /approve anyway|confirm approval/i,
  })
  await expect(confirmButton).toBeVisible()
  await confirmButton.click()

  await expect(dialog).toBeHidden()
}

async function approvePendingListingRow(page: Page, row: Locator) {
  const approveButton = row.locator('button[title^="Approve"]').first()
  await expect(approveButton).toBeVisible()
  await approveButton.click()

  await confirmApprovalDialog(page)
}

export async function approvePendingPcListingByUrl(page: Page, detailUrl: string): Promise<void> {
  const listingId = getListingIdFromDetailUrl(detailUrl)
  await page.goto('/admin/pc-listing-approvals?sortField=createdAt&sortDirection=desc', {
    waitUntil: 'domcontentloaded',
  })
  await expect(page.getByText(/loading/i)).toBeHidden()

  const row = page
    .locator('tbody tr', {
      has: page.locator(`a[href="/pc-listings/${listingId}"]`),
    })
    .first()
  await expect(row).toBeVisible()

  await approvePendingListingRow(page, row)
}

async function rejectPendingListingRow(page: Page, row: Locator): Promise<void> {
  const rejectButton = row.locator('button[title^="Reject"]').first()
  await expect(rejectButton).toBeVisible()

  await rejectButton.click()

  const dialog = page.locator('[role="dialog"]')
  await expect(dialog).toBeVisible()

  const textarea = dialog.locator('textarea')
  await expect(textarea).toBeVisible()
  await textarea.fill('Rejected by E2E test')

  const confirmBtn = dialog
    .locator('button')
    .filter({ hasText: /confirm|reject/i })
    .last()
  await expect(confirmBtn).toBeVisible()
  await confirmBtn.click()

  await expect(dialog).toBeHidden()
}

export async function rejectPendingPcListingByUrl(page: Page, detailUrl: string): Promise<void> {
  const listingId = getListingIdFromDetailUrl(detailUrl)
  await page.goto('/admin/pc-listing-approvals?sortField=createdAt&sortDirection=desc', {
    waitUntil: 'domcontentloaded',
  })
  await expect(page.getByText(/loading/i)).toBeHidden()

  const row = page
    .locator('tbody tr', {
      has: page.locator(`a[href="/pc-listings/${listingId}"]`),
    })
    .first()
  await expect(row).toBeVisible()

  await rejectPendingListingRow(page, row)
}

async function findFirstApprovedPcListing(): Promise<string | null> {
  const prisma = createPrismaClient()

  try {
    const pcListing = await prisma.pcListing.findFirst({
      where: {
        status: ApprovalStatus.APPROVED,
        author: { email: { not: REPORT_TARGET_AUTHOR_EMAIL } },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    })

    return pcListing ? `/pc-listings/${pcListing.id}` : null
  } finally {
    await prisma.$disconnect()
  }
}

export async function ensureApprovedPcListing(): Promise<string> {
  const existing = await findFirstApprovedPcListing()
  if (existing) return existing

  return (await createApprovedPcListingFixture(REPORTER_EMAIL)).path
}

export async function createCommentFixture(): Promise<{ content: string; reportPath: string }> {
  const prisma = createPrismaClient()

  try {
    const report = await prisma.listing.findFirst({
      where: { status: ApprovalStatus.APPROVED },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    })
    if (!report) throw new Error('Could not find approved report for comment fixture')

    const content = `E2E comment ${randomUUID()}`
    await prisma.comment.create({
      data: {
        content,
        listingId: report.id,
        userId: await getE2EUserId(prisma, REPORTER_EMAIL),
      },
    })

    return { content, reportPath: `/listings/${report.id}` }
  } finally {
    await prisma.$disconnect()
  }
}

async function submitReportDialog(page: Page, description: string): Promise<Locator> {
  const dialog = page.locator('[role="dialog"]')
  await expect(dialog).toBeVisible()

  const reasonSelect = dialog.locator('select')
  await expect(reasonSelect).toBeVisible()
  await reasonSelect.selectOption({ index: 1 })

  const textarea = dialog.locator('textarea')
  await expect(textarea).toBeVisible()
  await textarea.fill(description)

  const submitBtn = dialog.getByRole('button', { name: 'Flag report' })
  await submitBtn.click()

  return dialog
}

async function openReportDialog(page: Page, listingPath: string): Promise<void> {
  await page.goto(listingPath)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('button', { name: 'Flag report' }).click()
}

export async function createReport(
  page: Page,
  description = 'E2E test report for admin-reports testing',
): Promise<void> {
  const target = await createApprovedHandheldListingFixture(REPORT_TARGET_AUTHOR_EMAIL)

  await openReportDialog(page, target.path)

  const dialog = await submitReportDialog(page, description)
  await expect(dialog).toBeHidden()
}

export async function createPcReport(
  page: Page,
  description = 'E2E test PC report for admin-reports testing',
): Promise<void> {
  const target = await createApprovedPcListingFixture(REPORT_TARGET_AUTHOR_EMAIL)

  await openReportDialog(page, target.path)

  const dialog = await submitReportDialog(page, description)
  await expect(dialog).toBeHidden()
}

async function expectNoHandheldReportCreated(fixture: ListingFixture): Promise<void> {
  const prisma = createPrismaClient()

  try {
    const reporterId = await getE2EUserId(prisma, REPORTER_EMAIL)
    const reportCount = await prisma.listingReport.count({
      where: { listingId: fixture.id, reportedById: reporterId },
    })

    expect(reportCount).toBe(0)
  } finally {
    await prisma.$disconnect()
  }
}

async function expectNoPcReportCreated(fixture: ListingFixture): Promise<void> {
  const prisma = createPrismaClient()

  try {
    const reporterId = await getE2EUserId(prisma, REPORTER_EMAIL)
    const reportCount = await prisma.pcListingReport.count({
      where: { pcListingId: fixture.id, reportedById: reporterId },
    })

    expect(reportCount).toBe(0)
  } finally {
    await prisma.$disconnect()
  }
}

async function expectOwnReportBlocked(page: Page, fixture: ListingFixture): Promise<void> {
  await page.goto(fixture.path)
  await expect(page.getByRole('link', { name: 'Edit report' })).toBeVisible()

  const menu = page.getByRole('button', { name: 'More actions' })
  if (await menu.isVisible()) await menu.click()
  await expect(page.getByRole('button', { name: 'Flag report' })).toHaveCount(0)
}

export async function expectOwnHandheldReportBlocked(page: Page): Promise<void> {
  const target = await createApprovedHandheldListingFixture(REPORTER_EMAIL)

  await expectOwnReportBlocked(page, target)
  await expectNoHandheldReportCreated(target)
}

export async function expectOwnPcReportBlocked(page: Page): Promise<void> {
  const target = await createApprovedPcListingFixture(REPORTER_EMAIL)

  await expectOwnReportBlocked(page, target)
  await expectNoPcReportCreated(target)
}

export async function withContext(
  browser: Browser,
  storageState: string | undefined,
  fn: (page: Page) => Promise<void>,
) {
  const ctx = storageState ? await browser.newContext({ storageState }) : await browser.newContext()
  await registerCookieConsent(ctx)
  const page = await ctx.newPage()
  await registerExternalServiceMocks(page)
  try {
    await fn(page)
  } finally {
    await ctx.close()
  }
}

async function openUserDetailsDialog(page: Page, userRow: Locator): Promise<Locator> {
  const viewDetailsButton = userRow.getByRole('button', { name: 'View User Details' })
  await expect(viewDetailsButton).toBeVisible()

  const dialog = page.locator('[role="dialog"]')
  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await viewDetailsButton.click()
    }

    await expect(dialog).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 10000 })

  return dialog
}

export async function resetUserTrustScore(page: Page, targetUserEmail: string): Promise<void> {
  await page.goto('/admin/users', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText(/loading/i)).toBeHidden()

  await page.getByPlaceholder(/search.*user/i).fill(targetUserEmail)

  const userRow = page.locator('table tbody tr').filter({ hasText: targetUserEmail }).first()
  await expect(userRow).toBeVisible()
  const dialog = await openUserDetailsDialog(page, userRow)

  const scoreElement = dialog.getByLabel('Trust score value')
  await expect(scoreElement).toBeVisible()
  const currentScore = parseInt((await scoreElement.textContent()) ?? '0', 10)

  if (currentScore === 0) return

  await dialog.getByRole('button', { name: /trust actions/i }).click()

  let remaining = -currentScore

  while (remaining !== 0) {
    const batch = Math.sign(remaining) * Math.min(Math.abs(remaining), 1000)

    await dialog.getByLabel('Reason for trust adjustment').fill('E2E: resetting trust score')
    await dialog.getByLabel('Custom trust adjustment value').fill(String(batch))
    await dialog.getByRole('button', { name: /apply/i }).click()
    await expect(page.getByText(/trust score adjusted/i)).toBeVisible()

    remaining -= batch
  }

  await dialog.getByRole('button', { name: /close modal/i }).click()
  await expect(dialog).toBeHidden()

  await userRow.locator('button').first().click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Trust score value')).toHaveText('0')
}
