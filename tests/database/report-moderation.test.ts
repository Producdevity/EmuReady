import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { refreshReportCaches } from '@/server/cache/report-caches'
import { ReportModerationService } from '@/server/services/report-moderation.service'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  ReportReason,
  ReportStatus,
  type User,
} from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('@/server/cache/report-caches', () => ({ refreshReportCaches: vi.fn() }))

const fixtures = createRepositoryFixtures('report-moderation')
const { db } = fixtures
const service = new ReportModerationService(db)
const reportIds: string[] = []

beforeEach(() => {
  vi.mocked(refreshReportCaches).mockReset()
})

afterAll(async () => {
  await db.notificationEvent.deleteMany({ where: { subjectId: { in: reportIds } } })
  await fixtures.cleanup()
})

async function setup(
  kind: 'handheld' | 'pc',
  listingStatus: ApprovalStatus = ApprovalStatus.APPROVED,
) {
  const [author, reporter, reviewer] = await Promise.all([
    fixtures.createUser(),
    fixtures.createUser(),
    fixtures.createUser(),
  ])
  const game = await fixtures.createGame()
  const catalog = await fixtures.createReportCatalog()
  if (kind === 'handheld') {
    const device = await fixtures.createDevice()
    const listing = await fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: device.id },
      { authorId: author.id, status: listingStatus },
    )
    reportIds.push(listing.id)
    const complaint = await db.listingReport.create({
      data: { listingId: listing.id, reportedById: reporter.id, reason: ReportReason.SPAM },
    })
    return { author, reporter, reviewer, reportId: listing.id, complaintId: complaint.id }
  }
  const cpu = await fixtures.createCpu()
  const listing = await fixtures.createPcListing(
    catalog,
    { gameId: game.id, cpuId: cpu.id },
    { authorId: author.id, status: listingStatus },
  )
  reportIds.push(listing.id)
  const complaint = await db.pcListingReport.create({
    data: { pcListingId: listing.id, reportedById: reporter.id, reason: ReportReason.SPAM },
  })
  return { author, reporter, reviewer, reportId: listing.id, complaintId: complaint.id }
}

type Scenario = Awaited<ReturnType<typeof setup>>

function decide(kind: 'handheld' | 'pc', scenario: Scenario, status: ReportStatus, notes?: string) {
  return kind === 'handheld'
    ? service.updateListingReportStatus({
        id: scenario.complaintId,
        status,
        reviewNotes: notes,
        reviewerId: scenario.reviewer.id,
      })
    : service.updatePcListingReportStatus({
        reportId: scenario.complaintId,
        status,
        reviewNotes: notes,
        reviewerId: scenario.reviewer.id,
      })
}

async function reportStatus(kind: 'handheld' | 'pc', reportId: string) {
  const row =
    kind === 'handheld'
      ? await db.listing.findUniqueOrThrow({ where: { id: reportId }, select: { status: true } })
      : await db.pcListing.findUniqueOrThrow({ where: { id: reportId }, select: { status: true } })
  return row.status
}

function eventsOn(reportId: string) {
  return db.notificationEvent.findMany({
    where: { subjectId: reportId },
    select: { type: true, actorId: true, subjectType: true, params: true },
  })
}

async function trustOf(user: User) {
  return (await db.user.findUniqueOrThrow({ where: { id: user.id } })).trustScore
}

describe.each([
  { kind: 'handheld', subjectType: NotificationSubjectType.LISTING },
  { kind: 'pc', subjectType: NotificationSubjectType.PC_LISTING },
] as const)('$kind abuse report moderation', ({ kind, subjectType }) => {
  it('rejects approved content when the abuse report is confirmed', async () => {
    const scenario = await setup(kind)

    const updated = await decide(kind, scenario, ReportStatus.RESOLVED, 'Fabricated results')

    expect(updated.status).toBe(ReportStatus.RESOLVED)
    expect(await reportStatus(kind, scenario.reportId)).toBe(ApprovalStatus.REJECTED)
    expect(await eventsOn(scenario.reportId)).toEqual(
      expect.arrayContaining([
        {
          type: NotificationEventType.LISTING_REJECTED,
          actorId: scenario.reviewer.id,
          subjectType,
          params: { reason: 'Fabricated results' },
        },
        {
          type: NotificationEventType.ABUSE_REPORT_RESOLVED,
          actorId: scenario.reviewer.id,
          subjectType,
          params: {
            abuseReportId: scenario.complaintId,
            reporterId: scenario.reporter.id,
            status: ReportStatus.RESOLVED,
          },
        },
      ]),
    )
    expect(refreshReportCaches).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ reportType: kind, id: scenario.reportId }),
    ])
  })

  it('rewards the reporter for a confirmed abuse report', async () => {
    const scenario = await setup(kind)
    const before = await trustOf(scenario.reporter)

    await decide(kind, scenario, ReportStatus.RESOLVED)

    expect(await trustOf(scenario.reporter)).toBeGreaterThan(before)
  })

  it('penalises the reporter and keeps the content when the abuse report is dismissed', async () => {
    const scenario = await setup(kind)
    const before = await trustOf(scenario.reporter)

    await decide(kind, scenario, ReportStatus.DISMISSED)

    expect(await trustOf(scenario.reporter)).toBeLessThan(before)
    expect(await reportStatus(kind, scenario.reportId)).toBe(ApprovalStatus.APPROVED)
    expect((await eventsOn(scenario.reportId)).map((event) => event.type)).toEqual([
      NotificationEventType.ABUSE_REPORT_RESOLVED,
    ])
    expect(refreshReportCaches).not.toHaveBeenCalled()
  })

  it('does not reject content that is not approved', async () => {
    const scenario = await setup(kind, ApprovalStatus.PENDING)

    await decide(kind, scenario, ReportStatus.RESOLVED)

    expect(await reportStatus(kind, scenario.reportId)).toBe(ApprovalStatus.PENDING)
    expect((await eventsOn(scenario.reportId)).map((event) => event.type)).toEqual([
      NotificationEventType.ABUSE_REPORT_RESOLVED,
    ])
    expect(refreshReportCaches).not.toHaveBeenCalled()
  })

  it('keeps a final decision from being reopened and notifies nobody', async () => {
    const scenario = await setup(kind)
    await decide(kind, scenario, ReportStatus.RESOLVED)
    const eventsBefore = (await eventsOn(scenario.reportId)).length

    await expect(decide(kind, scenario, ReportStatus.DISMISSED)).rejects.toThrow()
    await decide(kind, scenario, ReportStatus.RESOLVED)

    expect(await eventsOn(scenario.reportId)).toHaveLength(eventsBefore)
  })

  it('keeps the committed decision when cache invalidation fails', async () => {
    vi.mocked(refreshReportCaches).mockRejectedValueOnce(new Error('revalidate failed'))
    const scenario = await setup(kind)

    await expect(decide(kind, scenario, ReportStatus.RESOLVED)).resolves.toMatchObject({
      status: ReportStatus.RESOLVED,
    })
    expect(await reportStatus(kind, scenario.reportId)).toBe(ApprovalStatus.REJECTED)
  })

  it('reports an unknown abuse report as not found', async () => {
    const scenario = await setup(kind)
    await service[kind === 'handheld' ? 'deleteListingReport' : 'deletePcListingReport'](
      scenario.complaintId,
    )

    await expect(decide(kind, scenario, ReportStatus.RESOLVED)).rejects.toThrow(/not found/i)
  })
})
