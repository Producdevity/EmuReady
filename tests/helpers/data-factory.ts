import { randomUUID } from 'node:crypto'
import { expect } from '@playwright/test'
import { createPrismaClient } from '@/server/prisma-client'
import { ApprovalStatus, PcOs, type PrismaClient } from '@orm/client'
import { registerCookieConsent } from './cookie-consent'
import { registerExternalServiceMocks } from './external-services'
import { chooseOption, openPicker, pickChoice } from './pickers'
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
    page.getByRole('heading', {
      name: new RegExp(`^${HANDHELD_LISTING_EMULATOR_SEARCH_TERM}.* settings$`),
    }),
  ).toBeVisible()

  await fillAllRequiredCustomFields(page)
  await chooseBestRating(page)

  const notesField = page.getByRole('textbox', { name: 'Note', exact: true })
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

  await pickChoice(page, 'Operating system', 'Windows')

  const osVersionInput = page.getByLabel('Version of the operating system')
  await expect(osVersionInput).toBeVisible()
  await osVersionInput.fill('Windows 11')

  await chooseOption(page, 'Emulator', PC_LISTING_EMULATOR_SEARCH_TERM)

  await expect(
    page.getByRole('heading', {
      name: new RegExp(`^${PC_LISTING_EMULATOR_SEARCH_TERM}.* settings$`),
    }),
  ).toBeVisible()

  await fillAllRequiredCustomFields(page)
  await chooseBestRating(page)

  const notesField = page.getByRole('textbox', { name: 'Note', exact: true })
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

/** The records a link to a new report can name, with an emulator whose settings can be imported. */
export async function getReportLinkRecords() {
  const prisma = createPrismaClient()
  const hardware = { select: { id: true, modelName: true }, orderBy: { id: 'asc' } } as const

  try {
    const emulator = await prisma.emulator.findFirstOrThrow({
      where: { name: 'Eden' },
      select: { id: true, name: true },
    })
    const game = await prisma.game.findFirstOrThrow({
      where: {
        title: { contains: HANDHELD_LISTING_GAME_SEARCH_TERM },
        status: ApprovalStatus.APPROVED,
        system: { emulators: { some: { id: emulator.id } } },
      },
      select: { id: true, title: true },
    })
    return {
      emulator,
      game,
      device: await prisma.device.findFirstOrThrow(hardware),
      cpu: await prisma.cpu.findFirstOrThrow(hardware),
      gpu: await prisma.gpu.findFirstOrThrow(hardware),
    }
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

/** The open entry of an approvals page is named by the link in its menu. */
export async function expectOpenReport(page: Page, path: string) {
  await page.getByRole('button', { name: /^More for / }).click()
  await expect(page.getByRole('link', { name: 'View report' })).toHaveAttribute('href', path)
  await page.keyboard.press('Escape')
}

/** A decision can be undone for a few seconds before it is sent. */
async function decideOpenReport(page: Page, decide: () => Promise<void>) {
  const sent = page.waitForResponse((response) =>
    /istings\.(approve|reject)\b/.test(response.url()),
  )
  await decide()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  expect((await sent).ok()).toBe(true)
}

export async function approveOpenReport(page: Page) {
  await decideOpenReport(page, () =>
    page.getByRole('button', { name: /^Approve( anyway)?$/ }).click(),
  )
}

async function openPendingPcReport(page: Page, detailUrl: string) {
  const id = getListingIdFromDetailUrl(detailUrl)
  await page.goto(`/admin/pc-listing-approvals?sortField=createdAt&sortDirection=desc&open=${id}`, {
    waitUntil: 'domcontentloaded',
  })
  await expectOpenReport(page, `/pc-listings/${id}`)
}

export async function approvePendingPcListingByUrl(page: Page, detailUrl: string): Promise<void> {
  await openPendingPcReport(page, detailUrl)
  await approveOpenReport(page)
}

export async function rejectPendingPcListingByUrl(page: Page, detailUrl: string): Promise<void> {
  await openPendingPcReport(page, detailUrl)
  await page.getByRole('button', { name: 'Reject', exact: true }).click()
  await decideOpenReport(page, () => page.getByRole('button', { name: 'Low effort' }).click())
}

async function findFirstApprovedPcListing(): Promise<string | null> {
  const prisma = createPrismaClient()

  try {
    const pcListing = await prisma.pcListing.findFirst({
      where: {
        status: ApprovalStatus.APPROVED,
        author: {
          email: { not: REPORT_TARGET_AUTHOR_EMAIL },
          userBans: { none: { isActive: true } },
        },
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

async function submitFlagDialog(page: Page, description: string): Promise<Locator> {
  const dialog = page.getByRole('dialog', { name: /^Flag this/ })
  await expect(dialog).toBeVisible()

  const reasons = await openPicker(page, /^Reason/)
  await reasons.getByRole('option').nth(1).click()

  const textarea = dialog.locator('textarea')
  await expect(textarea).toBeVisible()
  await textarea.fill(description)

  const submitBtn = dialog.getByRole('button', { name: 'Flag report' })
  await submitBtn.click()

  return dialog
}

async function openFlagDialog(page: Page, listingPath: string): Promise<void> {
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

  await openFlagDialog(page, target.path)

  const dialog = await submitFlagDialog(page, description)
  await expect(dialog).toBeHidden()
}

export async function createPcReport(
  page: Page,
  description = 'E2E test PC report for admin-reports testing',
): Promise<void> {
  const target = await createApprovedPcListingFixture(REPORT_TARGET_AUTHOR_EMAIL)

  await openFlagDialog(page, target.path)

  const dialog = await submitFlagDialog(page, description)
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

async function getUserTrust(email: string) {
  const prisma = createPrismaClient()
  try {
    return await prisma.user.findUniqueOrThrow({
      where: { email },
      select: { id: true, trustScore: true },
    })
  } finally {
    await prisma.$disconnect()
  }
}

export async function resetUserTrustScore(page: Page, email: string): Promise<void> {
  const user = await getUserTrust(email)
  let remaining = -user.trustScore
  if (remaining === 0) return

  await page.goto(`/admin/users/${user.id}?tab=trust`, { waitUntil: 'domcontentloaded' })
  while (remaining !== 0) {
    const points = Math.sign(remaining) * Math.min(Math.abs(remaining), 1000)

    await page.getByRole('spinbutton', { name: /^Points/ }).fill(String(points))
    await page.getByRole('textbox', { name: 'Reason' }).fill('E2E: resetting trust score')
    await page.getByRole('button', { name: /^Change trust by / }).click()
    await expect(page.getByRole('spinbutton', { name: /^Points/ })).toHaveValue('')

    remaining -= points
  }
  await expect.poll(async () => (await getUserTrust(email)).trustScore).toBe(0)
}
