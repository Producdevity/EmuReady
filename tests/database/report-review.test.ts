import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { EMULATOR_VERSION_FIELD_NAME } from '@/constants/customFields'
import { adminRouter as handheldAdmin } from '@/server/api/routers/listings/admin'
import { coreRouter as handheldCore } from '@/server/api/routers/listings/core'
import { adminRouter as pcAdmin } from '@/server/api/routers/pcListings/admin'
import { coreRouter as pcCore } from '@/server/api/routers/pcListings/core'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, CustomFieldType, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-review')
const db = fixtures.db

type ReportType = 'handheld' | 'pc'
type ReportCatalog = Awaited<ReturnType<typeof fixtures.createReportCatalog>>

interface QueueReports {
  /** New author and a placeholder emulator version: risky and auto-rejectable. */
  placeholder: string
  /** Author with a trust score far below zero: risky and auto-rejectable. */
  distrusted: string
  clean: string
  otherEmulator: string
  approved: string
  rejected: string
}

let moderator: User
let developer: User
let admin: User
let superAdmin: User
let member: User
const reports = {} as Record<ReportType, QueueReports>
let otherEmulatorName: string
let catalog: ReportCatalog
let otherCatalog: ReportCatalog
let reportTargets: { gameId: string; deviceId: string; cpuId: string }
let gameTitle: string
let hardwareBrands: Record<ReportType, string>

function context(user: User, permissions: string[] = []) {
  return {
    prisma: db,
    headers: new Headers(),
    session: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions,
        showNsfw: false,
      },
    },
  }
}

function review(reportType: ReportType, user: User, permissions: string[] = []) {
  if (reportType === 'handheld') {
    const queue = handheldAdmin.createCaller(context(user, permissions))
    const core = handheldCore.createCaller(context(user))
    return {
      pending: async (input: Parameters<typeof queue.getPending>[0]) =>
        (await queue.getPending(input)).listings,
      processed: async (input: Parameters<typeof queue.getProcessed>[0]) =>
        (await queue.getProcessed(input)).listings,
      autoRejectPreview: () => queue.autoRejectRiskyPreview(),
      autoReject: () => queue.autoRejectRisky(),
      approve: (reportId: string) => queue.approve({ reportId }),
      byId: (id: string) => core.byId({ id }),
      manage: async (search: string) =>
        (
          await handheldAdmin
            .createCaller(context(user, [PERMISSIONS.APPROVE_LISTINGS]))
            .getAll({ page: 1, limit: 100, search })
        ).listings,
    }
  }
  const queue = pcAdmin.createCaller(context(user, permissions))
  const core = pcCore.createCaller(context(user))
  return {
    pending: async (input: Parameters<typeof queue.getPending>[0]) =>
      (await queue.getPending(input)).pcListings,
    processed: async (input: Parameters<typeof queue.getProcessed>[0]) =>
      (await queue.getProcessed(input)).pcListings,
    autoRejectPreview: () => queue.autoRejectRiskyPreview(),
    autoReject: () => queue.autoRejectRisky(),
    approve: (reportId: string) => queue.approve({ reportId }),
    byId: (id: string) => core.byId({ id }),
    manage: async (search: string) =>
      (
        await pcAdmin
          .createCaller(context(user, [PERMISSIONS.APPROVE_LISTINGS]))
          .getAll({ page: 1, limit: 100, search })
      ).pcListings,
  }
}

function ids(list: { id: string }[], reportType: ReportType) {
  const own = new Set(Object.values(reports[reportType]))
  return list.map((report) => report.id).filter((id) => own.has(id))
}

async function pendingReport(reportType: ReportType, reportCatalog: ReportCatalog) {
  const author = await fixtures.createUser()
  const options = { authorId: author.id, status: ApprovalStatus.PENDING }
  const report =
    reportType === 'handheld'
      ? await fixtures.createListing(
          reportCatalog,
          { gameId: reportTargets.gameId, deviceId: reportTargets.deviceId },
          options,
        )
      : await fixtures.createPcListing(
          reportCatalog,
          { gameId: reportTargets.gameId, cpuId: reportTargets.cpuId },
          options,
        )
  return report.id
}

async function statusOf(reportType: ReportType, id: string) {
  const report =
    reportType === 'handheld'
      ? await db.listing.findUniqueOrThrow({ where: { id }, select: { status: true } })
      : await db.pcListing.findUniqueOrThrow({ where: { id }, select: { status: true } })
  return report.status
}

beforeAll(async () => {
  moderator = await fixtures.createUser({ role: Role.MODERATOR })
  developer = await fixtures.createUser({ role: Role.DEVELOPER })
  admin = await fixtures.createUser({ role: Role.ADMIN })
  superAdmin = await fixtures.createUser({ role: Role.SUPER_ADMIN })
  member = await fixtures.createUser()
  const newAuthor = await fixtures.createUser()
  const distrustedAuthor = await fixtures.createUser()
  const establishedAuthor = await fixtures.createUser()
  const processedAuthor = await fixtures.createUser()
  await db.user.update({ where: { id: distrustedAuthor.id }, data: { trustScore: -100 } })

  catalog = await fixtures.createReportCatalog()
  otherCatalog = await fixtures.createReportCatalog()
  otherEmulatorName = otherCatalog.emulator.name
  await db.verifiedDeveloper.create({
    data: { userId: developer.id, emulatorId: catalog.emulator.id },
  })
  const versionField = await db.customFieldDefinition.create({
    data: {
      emulatorId: catalog.emulator.id,
      name: EMULATOR_VERSION_FIELD_NAME,
      label: 'Emulator Version',
      type: CustomFieldType.TEXT,
    },
  })
  const game = await fixtures.createGame()
  const device = await fixtures.createDevice()
  const cpu = await fixtures.createCpu()
  const pending = { status: ApprovalStatus.PENDING }
  const processed = { processedAt: new Date(), processedByUserId: moderator.id }
  reportTargets = { gameId: game.id, deviceId: device.id, cpuId: cpu.id }
  gameTitle = game.title
  const [deviceBrand, cpuBrand] = await Promise.all(
    [device, cpu].map(({ brandId }) =>
      db.deviceBrand.findUniqueOrThrow({ where: { id: brandId } }),
    ),
  )
  hardwareBrands = { handheld: deviceBrand.name, pc: cpuBrand.name }

  const handheld = (
    options: Parameters<typeof fixtures.createListing>[2],
    reportCatalog = catalog,
  ) => fixtures.createListing(reportCatalog, { gameId: game.id, deviceId: device.id }, options)
  const pc = (options: Parameters<typeof fixtures.createPcListing>[2], reportCatalog = catalog) =>
    fixtures.createPcListing(reportCatalog, { gameId: game.id, cpuId: cpu.id }, options)

  await handheld({ authorId: establishedAuthor.id })
  await pc({ authorId: establishedAuthor.id })

  const placeholderHandheld = await handheld({ authorId: newAuthor.id, ...pending })
  await db.listingCustomFieldValue.create({
    data: {
      listingId: placeholderHandheld.id,
      customFieldDefinitionId: versionField.id,
      value: 'v0.1.4',
    },
  })
  const placeholderPc = await pc({ authorId: newAuthor.id, ...pending })
  await db.pcListingCustomFieldValue.create({
    data: {
      pcListingId: placeholderPc.id,
      customFieldDefinitionId: versionField.id,
      value: 'v0.1.4',
    },
  })

  reports.handheld = {
    placeholder: placeholderHandheld.id,
    distrusted: (await handheld({ authorId: distrustedAuthor.id, ...pending })).id,
    clean: (await handheld({ authorId: establishedAuthor.id, ...pending })).id,
    otherEmulator: (await handheld({ authorId: establishedAuthor.id, ...pending }, otherCatalog))
      .id,
    approved: (await handheld({ authorId: establishedAuthor.id, ...processed })).id,
    rejected: (
      await handheld({
        authorId: processedAuthor.id,
        status: ApprovalStatus.REJECTED,
        ...processed,
      })
    ).id,
  }
  reports.pc = {
    placeholder: placeholderPc.id,
    distrusted: (await pc({ authorId: distrustedAuthor.id, ...pending })).id,
    clean: (await pc({ authorId: establishedAuthor.id, ...pending })).id,
    otherEmulator: (await pc({ authorId: establishedAuthor.id, ...pending }, otherCatalog)).id,
    approved: (await pc({ authorId: establishedAuthor.id, ...processed })).id,
    rejected: (
      await pc({ authorId: processedAuthor.id, status: ApprovalStatus.REJECTED, ...processed })
    ).id,
  }
})

afterAll(async () => {
  await db.customFieldDefinition.deleteMany({
    where: { emulator: { name: { startsWith: fixtures.prefix } } },
  })
  await fixtures.cleanup()
})

describe.each(['handheld', 'pc'] as const)('%s review queue', (reportType) => {
  const limit = 100

  it('shows moderators every pending report with its risk profiles', async () => {
    const queue = await review(reportType, moderator).pending({ page: 1, limit })
    const own = reports[reportType]

    expect(ids(queue, reportType).sort()).toEqual(
      [own.placeholder, own.distrusted, own.clean, own.otherEmulator].sort(),
    )
    const placeholder = queue.find((report) => report.id === own.placeholder)
    expect(placeholder?.submissionRiskProfile?.highestSeverity).toBe('high')
  })

  it('shows developers only the reports of their verified emulators', async () => {
    const queue = await review(reportType, developer).pending({ page: 1, limit })

    expect(ids(queue, reportType)).not.toContain(reports[reportType].otherEmulator)
    expect(ids(queue, reportType)).toContain(reports[reportType].clean)
  })

  it('shows developers who hold the approval permission only what they may approve', async () => {
    const verified = await pendingReport(reportType, catalog)
    const unverified = await pendingReport(reportType, otherCatalog)
    const reviewer = review(reportType, developer, [PERMISSIONS.APPROVE_LISTINGS])

    const queue = (await reviewer.pending({ page: 1, limit })).map((report) => report.id)

    expect(queue).toContain(verified)
    expect(queue).not.toContain(unverified)
    await expect(reviewer.approve(unverified)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(await statusOf(reportType, unverified)).toBe(ApprovalStatus.PENDING)
    await reviewer.approve(verified)
    expect(await statusOf(reportType, verified)).toBe(ApprovalStatus.APPROVED)
  })

  it('keeps only the risky reports when asked for them', async () => {
    const queue = await review(reportType, moderator).pending({
      page: 1,
      limit,
      riskFilter: 'risky',
    })

    const own = reports[reportType]
    expect(ids(queue, reportType).sort()).toEqual([own.placeholder, own.distrusted].sort())
  })

  it('refuses the queue to members', async () => {
    await expect(review(reportType, member).pending({ page: 1, limit })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })

  it('shows review risk on the detail page only to reviewers', async () => {
    const id = reports[reportType].placeholder
    const reviewed = await review(reportType, moderator).byId(id)
    expect(reviewed.submissionRiskProfile?.highestSeverity).toBe('high')

    const visited = await review(reportType, member).byId(reports[reportType].approved)
    expect(visited.authorRiskProfile).toBeNull()
    expect(visited.submissionRiskProfile).toBeNull()
  })

  it('finds reports in the admin list by their emulator', async () => {
    const found = await review(reportType, superAdmin).manage(otherEmulatorName)

    expect(ids(found, reportType)).toEqual([reports[reportType].otherEmulator])
  })

  it('matches every search word in the queue, the processed list and the admin list', async () => {
    const own = reports[reportType]
    const search = `  ${otherEmulatorName}  ${gameTitle} ${hardwareBrands[reportType]}`
    const noMatch = `${search} no-such-word`
    const queue = review(reportType, moderator)
    const admins = review(reportType, superAdmin)
    const processedSearch = `${catalog.emulator.name} ${gameTitle} ${hardwareBrands[reportType]}`

    const pending = await queue.pending({ page: 1, limit, search })
    expect(ids(pending, reportType)).toEqual([own.otherEmulator])
    expect(ids(await admins.manage(search), reportType)).toEqual([own.otherEmulator])
    const processed = await admins.processed({ page: 1, limit, search: processedSearch })
    expect(ids(processed, reportType).sort()).toEqual([own.approved, own.rejected].sort())

    expect(await queue.pending({ page: 1, limit, search: noMatch })).toEqual([])
    expect(await admins.manage(noMatch)).toEqual([])
    expect(await admins.processed({ page: 1, limit, search: noMatch })).toEqual([])
    expect(await queue.pending({ page: 1, limit, search: '!!!' })).toEqual([])
    expect(await admins.manage('!!!')).toEqual([])
  })

  it('lists processed reports by status', async () => {
    const own = reports[reportType]
    const rejected = await review(reportType, superAdmin).processed({
      page: 1,
      limit,
      filterStatus: ApprovalStatus.REJECTED,
    })
    expect(ids(rejected, reportType)).toEqual([own.rejected])
    const all = await review(reportType, superAdmin).processed({ page: 1, limit })
    expect(ids(all, reportType).sort()).toEqual([own.approved, own.rejected].sort())
  })
})

describe.each(['handheld', 'pc'] as const)('%s automatic risk rejection', (reportType) => {
  it('is for admins only', async () => {
    await expect(review(reportType, moderator).autoRejectPreview()).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(review(reportType, moderator).autoReject()).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })

  it('rejects the high-risk pending reports and leaves the rest', async () => {
    const own = reports[reportType]
    const preview = await review(reportType, admin).autoRejectPreview()
    expect(preview.eligibleCount).toBeGreaterThanOrEqual(2)

    const result = await review(reportType, admin).autoReject()

    expect(result.rejectedCount).toBe(preview.eligibleCount)
    expect(await statusOf(reportType, own.placeholder)).toBe(ApprovalStatus.REJECTED)
    expect(await statusOf(reportType, own.distrusted)).toBe(ApprovalStatus.REJECTED)
    expect(await statusOf(reportType, own.clean)).toBe(ApprovalStatus.PENDING)
    expect((await review(reportType, admin).autoRejectPreview()).eligibleCount).toBe(0)
  })
})
