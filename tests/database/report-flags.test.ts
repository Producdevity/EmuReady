import { randomUUID } from 'node:crypto'
import { revalidateTag } from 'next/cache'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { refreshReportCaches } from '@/features/reports/server/report-caches'
import { reportFlags } from '@/server/api/reports-composition'
import { listingReportsRouter } from '@/server/api/routers/listingReports'
import { mobileAdminRouter } from '@/server/api/routers/mobile/admin'
import { mobileListingReportsRouter } from '@/server/api/routers/mobile/listingReports'
import { mobilePcListingReportsRouter } from '@/server/api/routers/mobile/pcListingReports'
import { pcListingReportsRouter } from '@/server/api/routers/pcListingReports'
import { PERMISSIONS } from '@/utils/permission-system'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  ReportReason,
  ReportStatus,
  Role,
  TrustAction,
  type User,
} from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'
import type * as ReportCaches from '@/features/reports/server/report-caches'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

vi.mock('@/features/reports/server/report-caches', async (importOriginal) => {
  const actual = await importOriginal<typeof ReportCaches>()
  return { ...actual, refreshReportCaches: vi.fn(actual.refreshReportCaches) }
})

const fixtures = createRepositoryFixtures('report-flags')
const db = fixtures.db
const reportIds: string[] = []

const MODERATION_PERMISSIONS = [
  PERMISSIONS.VIEW_USER_BANS,
  PERMISSIONS.MANAGE_USER_BANS,
  PERMISSIONS.VIEW_STATISTICS,
]

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let moderator: User
let admin: User

function sessionUser(user: User, permissions: string[]) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    permissions,
    showNsfw: false,
  }
}

function context(user: User, permissions: string[] = []) {
  return { prisma: db, headers: new Headers(), session: { user: sessionUser(user, permissions) } }
}

function appContext(user: User | null, permissions: string[] = []) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user ? { user: sessionUser(user, permissions) } : null,
  }
}

function moderation(user: User) {
  return context(user, MODERATION_PERMISSIONS)
}

async function createHandheldReport(authorId: string, status: ApprovalStatus) {
  const game = await fixtures.createGame()
  const device = await fixtures.createDevice()
  const report = await fixtures.createListing(
    catalog,
    { gameId: game.id, deviceId: device.id },
    { authorId, status },
  )
  reportIds.push(report.id)
  return report.id
}

async function createPcReport(authorId: string, status: ApprovalStatus) {
  const game = await fixtures.createGame()
  const cpu = await fixtures.createCpu()
  const report = await fixtures.createPcListing(
    catalog,
    { gameId: game.id, cpuId: cpu.id },
    { authorId, status },
  )
  reportIds.push(report.id)
  return report.id
}

const kinds = [
  {
    kind: 'handheld' as const,
    subjectType: NotificationSubjectType.LISTING,
    reportIdKey: 'listingId',
    createReport: createHandheldReport,
    flag: (user: User, reportId: string, description?: string) =>
      listingReportsRouter
        .createCaller(context(user))
        .create({ reportId, reason: ReportReason.SPAM, description }),
    appFlag: (user: User, reportId: string) =>
      mobileListingReportsRouter
        .createCaller(appContext(user))
        .create({ listingId: reportId, reason: ReportReason.INAPPROPRIATE_CONTENT }),
    moderate: (user: User) => listingReportsRouter.createCaller(moderation(user)),
    gameOf: async (id: string) =>
      (await db.listing.findUniqueOrThrow({ where: { id }, select: { game: true } })).game,
    storedFlag: (id: string) => db.listingReport.findUnique({ where: { id } }),
    storedReport: (id: string) =>
      db.listing.findUniqueOrThrow({
        where: { id },
        select: { status: true, processedByUserId: true, processedNotes: true },
      }),
    flaggedReport: async (user: User, id: string) =>
      (await listingReportsRouter.createCaller(moderation(user)).byId({ id })).listing,
  },
  {
    kind: 'pc' as const,
    subjectType: NotificationSubjectType.PC_LISTING,
    reportIdKey: 'pcListingId',
    createReport: createPcReport,
    flag: (user: User, reportId: string, description?: string) =>
      pcListingReportsRouter
        .createCaller(context(user))
        .create({ reportId, reason: ReportReason.SPAM, description }),
    appFlag: (user: User, reportId: string) =>
      mobilePcListingReportsRouter
        .createCaller(appContext(user))
        .create({ pcListingId: reportId, reason: ReportReason.INAPPROPRIATE_CONTENT }),
    moderate: (user: User) => pcListingReportsRouter.createCaller(moderation(user)),
    gameOf: async (id: string) =>
      (await db.pcListing.findUniqueOrThrow({ where: { id }, select: { game: true } })).game,
    storedFlag: (id: string) => db.pcListingReport.findUnique({ where: { id } }),
    storedReport: (id: string) =>
      db.pcListing.findUniqueOrThrow({
        where: { id },
        select: { status: true, processedByUserId: true, processedNotes: true },
      }),
    flaggedReport: async (user: User, id: string) =>
      (await pcListingReportsRouter.createCaller(moderation(user)).byId({ id })).pcListing,
  },
]

function eventTypes(subjectId: string) {
  return db.notificationEvent
    .findMany({ where: { subjectId }, select: { type: true } })
    .then((events) => events.map((event) => event.type).sort())
}

async function trustActions(userId: string) {
  const logs = await db.trustActionLog.findMany({
    where: { userId },
    select: { action: true, metadata: true },
  })
  return logs.map((log) => ({ action: log.action, metadata: log.metadata }))
}

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  moderator = await fixtures.createUser({ role: Role.MODERATOR })
  admin = await fixtures.createUser({ role: Role.ADMIN })
})

beforeEach(() => {
  vi.mocked(revalidateTag).mockReset()
  vi.mocked(refreshReportCaches).mockClear()
})

afterAll(async () => {
  await db.notificationEvent.deleteMany({ where: { subjectId: { in: reportIds } } })
  await fixtures.cleanup()
})

async function userWhoCanSee(status: ApprovalStatus) {
  if (status !== ApprovalStatus.PENDING) return fixtures.createUser()
  const developer = await fixtures.createUser({ role: Role.DEVELOPER })
  await db.verifiedDeveloper.create({
    data: { userId: developer.id, emulatorId: catalog.emulator.id },
  })
  return developer
}

describe.each(kinds)('$kind report flags', (kind) => {
  async function flaggedReport(status: ApprovalStatus = ApprovalStatus.APPROVED) {
    const author = await fixtures.createUser()
    const reporter = await userWhoCanSee(status)
    const reportId = await kind.createReport(author.id, status)
    const flag = await kind.flag(reporter, reportId)
    return { author, reporter, reportId, flagId: flag.id }
  }

  it('stores a flag with its description trimmed and returns only its id', async () => {
    const author = await fixtures.createUser()
    const reporter = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)

    const created = await kind.flag(reporter, reportId, '  1 < 2; <b>literal</b>\n')

    expect(Object.keys(created)).toEqual(['id'])
    expect(await kind.storedFlag(created.id)).toMatchObject({
      reportedById: reporter.id,
      reason: ReportReason.SPAM,
      status: ReportStatus.PENDING,
      description: '1 < 2; <b>literal</b>',
    })
    expect(await eventTypes(reportId)).toEqual([NotificationEventType.ABUSE_REPORT_CREATED])
  })

  it('accepts flags from the app and returns only their id', async () => {
    const author = await fixtures.createUser()
    const reporter = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)

    const created = await kind.appFlag(reporter, reportId)

    expect(Object.keys(created)).toEqual(['id'])
    expect(await kind.storedFlag(created.id)).toMatchObject({ reportedById: reporter.id })
  })

  it('refuses a flag on your own report', async () => {
    const author = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)

    await expect(kind.flag(author, reportId)).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('refuses a second flag from the same user', async () => {
    const { reporter, reportId } = await flaggedReport()

    await expect(kind.flag(reporter, reportId)).rejects.toMatchObject({ code: 'CONFLICT' })
    await expect(kind.appFlag(reporter, reportId)).rejects.toMatchObject({ code: 'CONFLICT' })
  })

  it('refuses a flag on a report whose author is banned, as if it did not exist', async () => {
    const author = await fixtures.createUser()
    const reporter = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    await db.userBan.create({ data: { userId: author.id, reason: 'Spam' } })

    await expect(kind.flag(reporter, reportId)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('refuses a flag on a missing report', async () => {
    const reporter = await fixtures.createUser()

    await expect(kind.flag(reporter, randomUUID())).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('accepts a flag on someone else’s pending report, which is public by link', async () => {
    const [author, reporter] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.PENDING)

    await kind.flag(reporter, reportId)
    await expect(kind.flag(reporter, reportId)).rejects.toMatchObject({ code: 'CONFLICT' })
  })

  it('refuses a flag on someone else’s rejected report it cannot open', async () => {
    const [author, reporter] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.REJECTED)

    await expect(kind.flag(reporter, reportId)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('moves a flag under review without trust effects or events', async () => {
    const { reporter, reportId, flagId } = await flaggedReport()

    const updated = await kind
      .moderate(moderator)
      .updateStatus({ id: flagId, status: ReportStatus.UNDER_REVIEW })

    expect(updated).toEqual({ id: flagId, status: ReportStatus.UNDER_REVIEW })
    expect(await kind.storedFlag(flagId)).toMatchObject({ reviewedById: moderator.id })
    expect(await trustActions(reporter.id)).toEqual([])
    expect(await eventTypes(reportId)).toEqual([NotificationEventType.ABUSE_REPORT_CREATED])
    expect((await kind.storedReport(reportId)).status).toBe(ApprovalStatus.APPROVED)
  })

  it('rejects an approved report when its flag is resolved', async () => {
    const { author, reporter, reportId, flagId } = await flaggedReport()

    await kind
      .moderate(moderator)
      .updateStatus({ id: flagId, status: ReportStatus.RESOLVED, reviewNotes: 'Wrong game' })

    expect(await kind.storedReport(reportId)).toEqual({
      status: ApprovalStatus.REJECTED,
      processedByUserId: moderator.id,
      processedNotes: 'Rejected due to report: Wrong game',
    })
    expect(await trustActions(author.id)).toEqual([
      expect.objectContaining({
        action: TrustAction.LISTING_REJECTED,
        metadata: expect.objectContaining({
          [kind.reportIdKey]: reportId,
          newStatus: ApprovalStatus.REJECTED,
          reason: 'Wrong game',
        }),
      }),
    ])
    expect(await trustActions(reporter.id)).toEqual([
      {
        action: TrustAction.REPORT_CONFIRMED,
        metadata: {
          reportId: flagId,
          [kind.reportIdKey]: reportId,
          reviewedBy: moderator.id,
          reason: ReportReason.SPAM,
          reviewNotes: 'Wrong game',
        },
      },
    ])
    expect(await eventTypes(reportId)).toEqual(
      [
        NotificationEventType.ABUSE_REPORT_CREATED,
        NotificationEventType.ABUSE_REPORT_RESOLVED,
        NotificationEventType.LISTING_REJECTED,
      ].sort(),
    )
    expect(refreshReportCaches).toHaveBeenCalledWith([
      expect.objectContaining({
        id: reportId,
        reportType: kind.kind,
        status: ApprovalStatus.APPROVED,
      }),
    ])
  })

  it('notifies about the rejection and the resolved flag with their details', async () => {
    const { reporter, reportId, flagId } = await flaggedReport()

    await kind.moderate(moderator).updateStatus({
      id: flagId,
      status: ReportStatus.RESOLVED,
      reviewNotes: 'Fabricated results',
    })

    const events = await db.notificationEvent.findMany({
      where: { subjectId: reportId },
      select: { type: true, actorId: true, subjectType: true, params: true },
    })
    expect(events).toEqual(
      expect.arrayContaining([
        {
          type: NotificationEventType.LISTING_REJECTED,
          actorId: moderator.id,
          subjectType: kind.subjectType,
          params: { reason: 'Fabricated results' },
        },
        {
          type: NotificationEventType.ABUSE_REPORT_RESOLVED,
          actorId: moderator.id,
          subjectType: kind.subjectType,
          params: {
            abuseReportId: flagId,
            reporterId: reporter.id,
            status: ReportStatus.RESOLVED,
          },
        },
      ]),
    )
  })

  it('keeps the rejection when the cache refresh fails', async () => {
    const { reportId, flagId } = await flaggedReport()
    vi.mocked(revalidateTag).mockImplementation(() => {
      throw new Error('cache unavailable')
    })

    await expect(
      kind.moderate(moderator).updateStatus({ id: flagId, status: ReportStatus.RESOLVED }),
    ).resolves.toEqual({ id: flagId, status: ReportStatus.RESOLVED })

    expect(revalidateTag).toHaveBeenCalled()
    expect((await kind.storedReport(reportId)).status).toBe(ApprovalStatus.REJECTED)
    expect((await kind.storedFlag(flagId))?.status).toBe(ReportStatus.RESOLVED)
  })

  it('leaves a pending report alone when its flag is resolved', async () => {
    const { author, reporter, reportId, flagId } = await flaggedReport(ApprovalStatus.PENDING)

    await kind.moderate(moderator).updateStatus({ id: flagId, status: ReportStatus.RESOLVED })

    expect((await kind.storedReport(reportId)).status).toBe(ApprovalStatus.PENDING)
    expect(await trustActions(author.id)).toEqual([])
    expect((await trustActions(reporter.id)).map((log) => log.action)).toEqual([
      TrustAction.REPORT_CONFIRMED,
    ])
    expect(refreshReportCaches).not.toHaveBeenCalled()
  })

  it('counts a dismissed flag against the reporter and keeps the report', async () => {
    const { reporter, reportId, flagId } = await flaggedReport()

    await kind.moderate(moderator).updateStatus({ id: flagId, status: ReportStatus.DISMISSED })

    expect((await kind.storedReport(reportId)).status).toBe(ApprovalStatus.APPROVED)
    expect((await trustActions(reporter.id)).map((log) => log.action)).toEqual([
      TrustAction.FALSE_REPORT,
    ])
    const { trustScore } = await db.user.findUniqueOrThrow({ where: { id: reporter.id } })
    expect(trustScore).toBeLessThan(reporter.trustScore)
    expect(await eventTypes(reportId)).toEqual(
      [
        NotificationEventType.ABUSE_REPORT_CREATED,
        NotificationEventType.ABUSE_REPORT_RESOLVED,
      ].sort(),
    )
  })

  it('locks a final status but lets its notes change without new effects', async () => {
    const { reporter, reportId, flagId } = await flaggedReport()
    const moderate = kind.moderate(moderator)
    await moderate.updateStatus({ id: flagId, status: ReportStatus.DISMISSED })

    await expect(
      moderate.updateStatus({ id: flagId, status: ReportStatus.RESOLVED }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    await expect(
      moderate.updateStatus({ id: flagId, status: ReportStatus.PENDING }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    await moderate.updateStatus({
      id: flagId,
      status: ReportStatus.DISMISSED,
      reviewNotes: 'Duplicate',
    })

    expect(await kind.storedFlag(flagId)).toMatchObject({
      status: ReportStatus.DISMISSED,
      reviewNotes: 'Duplicate',
    })
    expect(await trustActions(reporter.id)).toHaveLength(1)
    expect(await eventTypes(reportId)).toHaveLength(2)
    expect((await kind.storedReport(reportId)).status).toBe(ApprovalStatus.APPROVED)
  })

  it('reports a missing flag as not found', async () => {
    const moderate = kind.moderate(moderator)
    const id = randomUUID()

    await expect(
      moderate.updateStatus({ id, status: ReportStatus.RESOLVED }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(moderate.delete({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(moderate.byId({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('deletes a flag', async () => {
    const { flagId } = await flaggedReport()

    await expect(kind.moderate(moderator).delete({ id: flagId })).resolves.toEqual({ id: flagId })

    expect(await kind.storedFlag(flagId)).toBeNull()
  })

  it('finds flags by their game and none for signs alone', async () => {
    const author = await fixtures.createUser()
    const reporter = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    const flag = await kind.flag(reporter, reportId, 'Spam!!!')
    const title = `Flagged ${randomUUID()}`
    const { id } = await kind.gameOf(reportId)
    await db.game.update({ where: { id }, data: { title } })
    const find = (search: string) => kind.moderate(moderator).get({ search })

    expect((await find(title)).reports.map(({ id }) => id)).toEqual([flag.id])
    expect(await find('!!!')).toMatchObject({ reports: [], pagination: { total: 0 } })
  })

  it('counts flags by status', async () => {
    const moderate = kind.moderate(moderator)
    const before = await moderate.stats()
    await flaggedReport()
    const resolved = await flaggedReport(ApprovalStatus.PENDING)
    const dismissed = await flaggedReport()
    const underReview = await flaggedReport()
    await moderate.updateStatus({ id: resolved.flagId, status: ReportStatus.RESOLVED })
    await moderate.updateStatus({ id: dismissed.flagId, status: ReportStatus.DISMISSED })
    await moderate.updateStatus({ id: underReview.flagId, status: ReportStatus.UNDER_REVIEW })

    const after = await moderate.stats()

    expect(after).toEqual({
      total: before.total + 4,
      pending: before.pending + 1,
      underReview: before.underReview + 1,
      resolved: before.resolved + 1,
      dismissed: before.dismissed + 1,
    })
  })

  it('shows the reporter email only in the moderation queue', async () => {
    const { reporter, flagId } = await flaggedReport()
    const moderate = kind.moderate(moderator)

    const page = await moderate.get({ search: reporter.name ?? undefined })
    const single = await moderate.byId({ id: flagId })

    expect(page.reports.map((flag) => flag.id)).toEqual([flagId])
    expect(page.reports[0]?.reportedBy).toEqual({
      id: reporter.id,
      name: reporter.name,
      email: reporter.email,
    })
    expect(page.reports[0]).toMatchObject({
      [kind.kind === 'pc' ? 'pcListing' : 'listing']: {
        status: ApprovalStatus.APPROVED,
        performance: { label: catalog.performance.label, rank: catalog.performance.rank },
        _count: { reports: 1 },
      },
    })
    expect(single.reportedBy).toEqual({ id: reporter.id, name: reporter.name })
    expect(JSON.stringify(single)).not.toContain('@example.invalid')
    expect(await kind.flaggedReport(moderator, flagId)).toMatchObject({
      author: { id: expect.any(String), name: expect.any(String) },
      game: { title: expect.any(String) },
      emulator: { name: catalog.emulator.name },
    })
  })

  it('leaves out closed flags when only open ones are asked for', async () => {
    const { reporter, flagId } = await flaggedReport()
    const moderate = kind.moderate(moderator)
    const query = { search: reporter.name ?? undefined, isOpen: true }

    await moderate.updateStatus({ id: flagId, status: ReportStatus.UNDER_REVIEW })
    expect((await moderate.get(query)).reports.map((flag) => flag.id)).toEqual([flagId])
    await moderate.updateStatus({ id: flagId, status: ReportStatus.DISMISSED })
    expect((await moderate.get(query)).reports).toEqual([])
  })

  it('requires moderation permissions', async () => {
    const { flagId } = await flaggedReport()
    const user = await fixtures.createUser()
    const caller = kind.kind === 'handheld' ? listingReportsRouter : pcListingReportsRouter

    await expect(caller.createCaller(context(user)).byId({ id: flagId })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(
      caller
        .createCaller(context(user))
        .updateStatus({ id: flagId, status: ReportStatus.RESOLVED }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})

describe('flags against one author', () => {
  it('lists both kinds newest first with counts', async () => {
    const author = await fixtures.createUser()
    const reporter = await fixtures.createUser()
    const otherReporter = await fixtures.createUser()
    const handheldId = await createHandheldReport(author.id, ApprovalStatus.APPROVED)
    const pcId = await createPcReport(author.id, ApprovalStatus.APPROVED)
    const first = await kinds[0].flag(reporter, handheldId, 'first')
    const second = await kinds[1].flag(reporter, pcId, 'second')
    const third = await kinds[0].flag(otherReporter, handheldId, 'third')
    const moderate = listingReportsRouter.createCaller(moderation(moderator))

    const all = await moderate.getUserReports({ userId: author.id })
    const page = await moderate.getUserReports({ userId: author.id, page: 2, limit: 2 })

    expect(all.reports.map((flag) => [flag.id, flag.listingType, flag.listingId])).toEqual([
      [third.id, 'handheld', handheldId],
      [second.id, 'pc', pcId],
      [first.id, 'handheld', handheldId],
    ])
    expect(all.reports[1]).toMatchObject({
      description: 'second',
      status: ReportStatus.PENDING,
      reportedBy: { name: reporter.name },
      reviewedBy: null,
    })
    expect(page.reports.map((flag) => flag.id)).toEqual([first.id])
    expect(page.pagination).toMatchObject({ total: 3, pages: 2, limit: 2 })
    expect(await moderate.getUserReportStats({ userId: author.id })).toEqual({
      totalReports: 3,
      reportedListingsCount: 2,
    })
    expect(
      await listingReportsRouter
        .createCaller(context(reporter))
        .checkUserHasReports({ userId: author.id }),
    ).toEqual({ hasReports: true, reportCount: 3 })
    expect(
      await mobileListingReportsRouter
        .createCaller(appContext(null))
        .checkUserHasReports({ userId: reporter.id }),
    ).toEqual({ hasReports: false, reportCount: 0 })
  })
})

describe('flag counts for one author', () => {
  const moderate = () => listingReportsRouter.createCaller(moderation(moderator))

  it('is zero for an author nobody flagged', async () => {
    const author = await fixtures.createUser()
    await createHandheldReport(author.id, ApprovalStatus.APPROVED)

    expect(await moderate().getUserReportStats({ userId: author.id })).toEqual({
      totalReports: 0,
      reportedListingsCount: 0,
    })
    expect(
      await listingReportsRouter.createCaller(context(author)).checkUserHasReports({
        userId: author.id,
      }),
    ).toEqual({ hasReports: false, reportCount: 0 })
  })

  it('counts flags on PC Reports when no Handheld Report was flagged', async () => {
    const author = await fixtures.createUser()
    const reportId = await createPcReport(author.id, ApprovalStatus.APPROVED)
    for (let index = 0; index < 4; index += 1) {
      await kinds[1].flag(await fixtures.createUser(), reportId)
    }

    expect(await moderate().getUserReportStats({ userId: author.id })).toEqual({
      totalReports: 4,
      reportedListingsCount: 1,
    })
  })

  it.each(Object.values(ReportStatus))('counts a flag that is %s', async (status) => {
    const author = await fixtures.createUser()
    const reportId = await createHandheldReport(author.id, ApprovalStatus.APPROVED)
    const flag = await kinds[0].flag(await fixtures.createUser(), reportId)
    if (status !== ReportStatus.PENDING) await moderate().updateStatus({ id: flag.id, status })

    expect(await moderate().getUserReportStats({ userId: author.id })).toEqual({
      totalReports: 1,
      reportedListingsCount: 1,
    })
  })

  it("ignores flags on other authors' reports", async () => {
    const author = await fixtures.createUser()
    const other = await fixtures.createUser()
    await createHandheldReport(author.id, ApprovalStatus.APPROVED)
    await kinds[0].flag(
      await fixtures.createUser(),
      await createHandheldReport(other.id, ApprovalStatus.APPROVED),
    )

    expect((await moderate().getUserReportStats({ userId: author.id })).totalReports).toBe(0)
  })
})

describe.each(kinds)('$kind flag page without reporter email', (kind) => {
  it('never loads the reporter email', async () => {
    const author = await fixtures.createUser()
    const reporter = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    const flag = await kind.flag(reporter, reportId)

    const page = await reportFlags(db, kind.kind).pageWithoutReporterEmail({
      search: reporter.name ?? undefined,
      page: 1,
      limit: 10,
    })

    expect(page.reports.map((item) => item.id)).toEqual([flag.id])
    expect(page.reports[0]?.reportedBy).toStrictEqual({ id: reporter.id, name: reporter.name })
    expect(page.pagination.total).toBe(1)
  })
})

describe('app admin flags', () => {
  it('lists Handheld flags without emails and resolves them through the shared rules', async () => {
    const author = await fixtures.createUser()
    const reporter = await fixtures.createUser()
    const reportId = await createHandheldReport(author.id, ApprovalStatus.APPROVED)
    const flag = await kinds[0].flag(reporter, reportId)
    const appAdmin = mobileAdminRouter.createCaller(appContext(admin))

    const page = await appAdmin.getReports({ status: ReportStatus.PENDING, page: 1, limit: 100 })
    const updated = await appAdmin.updateReportStatus({
      reportId: flag.id,
      status: ReportStatus.RESOLVED,
      notes: 'Spam',
    })

    expect(page.reports.find((item) => item.id === flag.id)?.reportedBy).toEqual({
      id: reporter.id,
      name: reporter.name,
    })
    expect(JSON.stringify(page)).not.toContain(reporter.email)
    expect(updated).toEqual({ id: flag.id, status: ReportStatus.RESOLVED })
    expect(await kinds[0].storedReport(reportId)).toMatchObject({
      status: ApprovalStatus.REJECTED,
      processedNotes: 'Rejected due to report: Spam',
    })
  })

  it('refuses users who are not admins', async () => {
    const user = await fixtures.createUser({ role: Role.MODERATOR })

    await expect(
      mobileAdminRouter.createCaller(appContext(user)).getReports({ page: 1, limit: 10 }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
  it('shows statistics and pending Handheld Reports without author emails', async () => {
    const author = await fixtures.createUser()
    const reportId = await createHandheldReport(author.id, ApprovalStatus.PENDING)
    const game = await db.listing.findUniqueOrThrow({
      where: { id: reportId },
      select: { game: { select: { title: true } } },
    })
    const appAdmin = mobileAdminRouter.createCaller(
      appContext(admin, [PERMISSIONS.VIEW_STATISTICS, PERMISSIONS.APPROVE_LISTINGS]),
    )

    const stats = await appAdmin.getStats()
    const pending = await appAdmin.getPendingListings({
      search: game.game.title,
      page: 1,
      limit: 20,
    })

    expect(stats.listings.pending).toBeGreaterThan(0)
    expect(stats.users.total).toBe(stats.users.active + stats.users.banned)
    expect(stats.reports.total).toBe(
      stats.reports.pending +
        stats.reports.underReview +
        stats.reports.resolved +
        stats.reports.dismissed,
    )
    expect(pending.listings.map((listing) => listing.id)).toEqual([reportId])
    expect(JSON.stringify(pending)).not.toContain(author.email)
  })
})
