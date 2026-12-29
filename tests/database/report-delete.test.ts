import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { AccountExportRepository } from '@/features/accounts/server/account-export.repository'
import { NotificationWorker } from '@/features/notifications/server/worker/notification.worker'
import { ReportDeleteRepository } from '@/features/reports/delete/server/report-delete.repository'
import { eraseExpiredReports } from '@/features/reports/delete/server/report-retention.job'
import { REPORT_STATS_CACHE_KEYS } from '@/features/reports/server/report-caches'
import { logger } from '@/lib/logger'
import { listingsRouter } from '@/server/api/routers/listings'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { listingStatsCache, steamBatchQueryCache } from '@/server/utils/cache/instances'
import { PERMISSIONS } from '@/utils/permission-system'
import { ms } from '@/utils/time'
import {
  ApprovalStatus,
  AuditAction,
  AuditEntityType,
  NotificationEventStatus,
  NotificationEventType,
  ReportDeletionReason,
  Role,
  TrustAction,
  type User,
} from '@orm/client'
import { getBackendPid, waitUntilBlockedBy } from './locks'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-delete')
const db = fixtures.db
const reportIds: string[] = []

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>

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
    viewerId: user.id,
    apiKey: null,
  }
}

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
})

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { entityId: { in: reportIds } } })
  await fixtures.cleanup()
})

const DELETION_FIELDS = {
  status: true,
  deletedAt: true,
  deletedById: true,
  deletionReason: true,
  deletionNote: true,
} as const

const KEPT = { deletedAt: null, deletedById: null, deletionReason: null, deletionNote: null }

const kinds = [
  {
    kind: 'handheld' as const,
    entityType: AuditEntityType.LISTING,
    createReport: async (authorId: string, status: ApprovalStatus) => {
      const [game, device] = await Promise.all([fixtures.createGame(), fixtures.createDevice()])
      const report = await fixtures.createListing(
        catalog,
        { gameId: game.id, deviceId: device.id },
        { authorId, status },
      )
      reportIds.push(report.id)
      return report.id
    },
    remove: {
      web: (user: User, permissions: string[], reportId: string) =>
        listingsRouter.createCaller(context(user, permissions)).delete({ id: reportId }),
      mobile: (user: User, permissions: string[], reportId: string) =>
        mobileListingsRouter.createCaller(context(user, permissions)).delete({ id: reportId }),
    },
    find: (reportId: string) =>
      db.listing.findUnique({ where: { id: reportId }, select: DELETION_FIELDS }),
    router: (user: User, permissions: string[]) =>
      listingsRouter.createCaller(context(user, permissions)),
  },
  {
    kind: 'pc' as const,
    entityType: AuditEntityType.PC_LISTING,
    createReport: async (authorId: string, status: ApprovalStatus) => {
      const [game, cpu] = await Promise.all([fixtures.createGame(), fixtures.createCpu()])
      const report = await fixtures.createPcListing(
        catalog,
        { gameId: game.id, cpuId: cpu.id },
        { authorId, status },
      )
      reportIds.push(report.id)
      return report.id
    },
    remove: {
      web: (user: User, permissions: string[], reportId: string) =>
        pcListingsRouter.createCaller(context(user, permissions)).delete({ id: reportId }),
      mobile: (user: User, permissions: string[], reportId: string) =>
        mobilePcListingsRouter.createCaller(context(user, permissions)).delete({ id: reportId }),
    },
    find: (reportId: string) =>
      db.pcListing.findUnique({ where: { id: reportId }, select: DELETION_FIELDS }),
    router: (user: User, permissions: string[]) =>
      pcListingsRouter.createCaller(context(user, permissions)),
  },
]

const endpoints = kinds.flatMap((kind) =>
  (['web', 'mobile'] as const).map((client) => ({ ...kind, client, remove: kind.remove[client] })),
)

describe.each(endpoints)('$client $kind report delete', (kind) => {
  function auditEntries(reportId: string) {
    return db.auditLog.findMany({
      where: { entityId: reportId },
      select: { action: true, entityType: true, actorId: true, targetUserId: true },
    })
  }

  it('lets the author delete their pending report and records it', async () => {
    const author = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.PENDING)

    await expect(kind.remove(author, [], reportId)).resolves.toEqual({ id: reportId })

    expect(await kind.find(reportId)).toEqual({
      status: ApprovalStatus.PENDING,
      deletedAt: expect.any(Date),
      deletedById: author.id,
      deletionReason: ReportDeletionReason.AUTHOR_REQUEST,
      deletionNote: null,
    })
    expect(await auditEntries(reportId)).toEqual([
      {
        action: AuditAction.DELETE,
        entityType: kind.entityType,
        actorId: author.id,
        targetUserId: author.id,
      },
    ])
  })

  it.each([ApprovalStatus.APPROVED, ApprovalStatus.REJECTED])(
    'refuses the author once the report is %s',
    async (status) => {
      const author = await fixtures.createUser()
      const reportId = await kind.createReport(author.id, status)

      await expect(kind.remove(author, [], reportId)).rejects.toMatchObject({
        code: 'FORBIDDEN',
        message: expect.stringContaining('while it is waiting for review'),
      })

      expect(await kind.find(reportId)).toMatchObject(KEPT)
      expect(await auditEntries(reportId)).toEqual([])
    },
  )

  it('refuses the author when the report is approved during the delete', async () => {
    const author = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.PENDING)
    const decision = { status: ApprovalStatus.APPROVED, processedAt: new Date() }

    let removal: Promise<PromiseSettledResult<unknown>[]> | undefined
    try {
      await db.$transaction(async (tx) => {
        const pid = await getBackendPid(tx)
        await tx.listing.updateMany({ where: { id: reportId }, data: decision })
        await tx.pcListing.updateMany({ where: { id: reportId }, data: decision })
        removal = Promise.allSettled([kind.remove(author, [], reportId)])
        await waitUntilBlockedBy(db, pid)
      })
    } finally {
      await removal
    }

    expect(await removal).toMatchObject([{ status: 'rejected', reason: { code: 'FORBIDDEN' } }])
    expect(await kind.find(reportId)).toMatchObject(KEPT)
    expect(await auditEntries(reportId)).toEqual([])
  })

  it('refuses another user', async () => {
    const [author, other] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.PENDING)

    await expect(kind.remove(other, [], reportId)).rejects.toMatchObject({ code: 'FORBIDDEN' })

    expect(await kind.find(reportId)).toMatchObject(KEPT)
  })

  it('lets a holder of DELETE_ANY_LISTING delete any report, records who did it and clears the cached counts', async () => {
    const [author, moderator] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    const statsKey = REPORT_STATS_CACHE_KEYS[kind.kind]
    listingStatsCache.set(statsKey, { pending: 0, approved: 1, rejected: 0, total: 1 })
    steamBatchQueryCache.set('batch', {
      success: true,
      results: [],
      totalRequested: 0,
      totalFound: 0,
      totalNotFound: 0,
    })

    await kind.remove(moderator, [PERMISSIONS.DELETE_ANY_LISTING], reportId)

    expect(await kind.find(reportId)).toMatchObject({
      status: ApprovalStatus.APPROVED,
      deletedAt: expect.any(Date),
      deletedById: moderator.id,
      deletionReason: ReportDeletionReason.OTHER,
    })
    expect(listingStatsCache.has(statsKey)).toBe(false)
    expect(steamBatchQueryCache.has('batch')).toBe(false)
    expect(await auditEntries(reportId)).toEqual([
      {
        action: AuditAction.DELETE,
        entityType: kind.entityType,
        actorId: moderator.id,
        targetUserId: author.id,
      },
    ])
  })

  it('refuses a report that is already deleted', async () => {
    const [author, moderator] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    await kind.remove(moderator, [PERMISSIONS.DELETE_ANY_LISTING], reportId)

    await expect(
      kind.remove(moderator, [PERMISSIONS.DELETE_ANY_LISTING], reportId),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('refuses a missing report', async () => {
    const user = await fixtures.createUser()

    await expect(
      kind.remove(user, [PERMISSIONS.DELETE_ANY_LISTING], '00000000-0000-4000-a000-000000000000'),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})

const worker = new NotificationWorker(db)

async function deliverNotifications() {
  while ((await worker.runOnce()) > 0);
}

const STAFF = [PERMISSIONS.DELETE_ANY_LISTING]
const ERASER = [...STAFF, PERMISSIONS.ERASE_DELETED_CONTENT]

describe.each(kinds)('deleted $kind report', (kind) => {
  async function createPeople() {
    const [author, moderator] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser({ role: Role.ADMIN }),
    ])
    return { author, moderator }
  }

  function trustScore(user: User) {
    return db.user.findUniqueOrThrow({ where: { id: user.id }, select: { trustScore: true } })
  }

  async function recordTrust(user: User, reportId: string, action: TrustAction, weight: number) {
    const reportKey = kind.kind === 'handheld' ? 'listingId' : 'pcListingId'
    await db.user.update({ where: { id: user.id }, data: { trustScore: { increment: weight } } })
    await db.trustActionLog.create({
      data: { userId: user.id, action, weight, metadata: { [reportKey]: reportId } },
    })
  }

  it('stores the reason and the private note, and shows the author only the reason', async () => {
    const { author, moderator } = await createPeople()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)

    await kind.router(moderator, STAFF).delete({
      id: reportId,
      reason: ReportDeletionReason.DUPLICATE,
      note: '  Same as the other one  ',
    })

    await expect(kind.router(moderator, STAFF).byId({ id: reportId })).resolves.toMatchObject({
      deletion: {
        reason: ReportDeletionReason.DUPLICATE,
        note: 'Same as the other one',
        deletedBy: { id: moderator.id },
      },
    })
    await expect(kind.router(author, []).byId({ id: reportId })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(kind.router(author, []).deletionNotice({ id: reportId })).resolves.toEqual({
      deletedAt: expect.any(Date),
      reason: ReportDeletionReason.DUPLICATE,
    })
    const stranger = await fixtures.createUser()
    await expect(kind.router(stranger, []).deletionNotice({ id: reportId })).resolves.toBeNull()
  })

  it('ignores a reason and note sent by the author', async () => {
    const author = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.PENDING)

    await kind
      .router(author, [])
      .delete({ id: reportId, reason: ReportDeletionReason.SPAM, note: 'Mine' })

    expect(await kind.find(reportId)).toMatchObject({
      deletionReason: ReportDeletionReason.AUTHOR_REQUEST,
      deletionNote: null,
    })
  })

  it('restores the report with its status and records it', async () => {
    const { author, moderator } = await createPeople()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    await kind.router(moderator, STAFF).delete({ id: reportId, note: 'Oops' })

    await expect(kind.router(author, []).restore({ id: reportId })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await kind.router(moderator, STAFF).restore({ id: reportId })

    expect(await kind.find(reportId)).toEqual({ status: ApprovalStatus.APPROVED, ...KEPT })
    await expect(kind.router(author, []).byId({ id: reportId })).resolves.toMatchObject({
      id: reportId,
      deletion: null,
    })
    expect(
      await db.auditLog.count({ where: { entityId: reportId, action: AuditAction.RESTORE } }),
    ).toBe(1)
    await expect(kind.router(moderator, STAFF).restore({ id: reportId })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('opens a deleted rejected report for someone who can restore but not review', async () => {
    const author = await fixtures.createUser()
    const restorer = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.REJECTED)
    const router = kind.router(restorer, STAFF)

    await expect(router.byId({ id: reportId })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await router.delete({ id: reportId })

    await expect(router.byId({ id: reportId })).resolves.toMatchObject({ id: reportId })
  })

  it('erases only deleted reports, and only for holders of the erase permission', async () => {
    const { author, moderator } = await createPeople()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)

    await expect(kind.router(moderator, ERASER).erase({ id: reportId })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await kind.router(moderator, STAFF).delete({ id: reportId })
    await expect(kind.router(moderator, STAFF).erase({ id: reportId })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await kind.router(moderator, ERASER).erase({ id: reportId })

    expect(await kind.find(reportId)).toBeNull()
    expect(
      await db.auditLog.count({ where: { entityId: reportId, action: AuditAction.ERASE } }),
    ).toBe(1)
  })

  it('takes back the points of an approval and returns them on restore, every time', async () => {
    const { author, moderator } = await createPeople()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    const before = await trustScore(author)
    await recordTrust(author, reportId, TrustAction.LISTING_APPROVED, 5)
    const earned = { trustScore: before.trustScore + 5 }

    for (let round = 0; round < 2; round += 1) {
      await kind.router(moderator, STAFF).delete({ id: reportId })
      expect(await trustScore(author)).toEqual(before)
      await kind.router(moderator, STAFF).restore({ id: reportId })
      expect(await trustScore(author)).toEqual(earned)
    }
  })

  it('keeps the penalty of a rejected report', async () => {
    const { author, moderator } = await createPeople()
    const reportId = await kind.createReport(author.id, ApprovalStatus.REJECTED)
    await recordTrust(author, reportId, TrustAction.LISTING_REJECTED, -3)
    const penalised = await trustScore(author)

    await kind.router(moderator, STAFF).delete({ id: reportId })
    expect(await trustScore(author)).toEqual(penalised)
    await kind.router(moderator, STAFF).restore({ id: reportId })
    expect(await trustScore(author)).toEqual(penalised)
  })

  it('tells the author why, without the note or the name of the moderator', async () => {
    const { author, moderator } = await createPeople()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    await kind.router(moderator, STAFF).delete({
      id: reportId,
      reason: ReportDeletionReason.WRONG_GAME_OR_HARDWARE,
      note: 'Private remark',
    })

    const [event, ...others] = await db.notificationEvent.findMany({
      where: { subjectId: reportId, type: NotificationEventType.LISTING_DELETED },
    })
    expect(others).toEqual([])
    expect(event?.params).toEqual({ reason: ReportDeletionReason.WRONG_GAME_OR_HARDWARE })
    expect(JSON.stringify(event)).not.toContain('Private remark')
  })

  it.each(['before', 'after'] as const)(
    'withdraws the notice when the report is restored %s it was sent',
    async (moment) => {
      const { author, moderator } = await createPeople()
      const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
      const notices = () => db.notification.count({ where: { userId: author.id } })
      await kind.router(moderator, STAFF).delete({ id: reportId })
      if (moment === 'after') {
        await deliverNotifications()
        expect(await notices()).toBe(1)
      }

      await kind.router(moderator, STAFF).restore({ id: reportId })
      await deliverNotifications()
      expect(await notices()).toBe(0)

      await kind.router(moderator, STAFF).delete({ id: reportId })
      await deliverNotifications()
      expect(await notices()).toBe(1)
    },
  )

  it('withdraws a notice the worker is about to write', async () => {
    const { author, moderator } = await createPeople()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    await kind.router(moderator, STAFF).delete({ id: reportId })
    const events = { subjectId: reportId, type: NotificationEventType.LISTING_DELETED }
    await db.notificationEvent.updateMany({
      where: events,
      data: { status: NotificationEventStatus.PROCESSING },
    })

    await kind.router(moderator, STAFF).restore({ id: reportId })
    expect(await db.notificationEvent.count({ where: events })).toBe(0)
  })

  it('keeps the private note and the moderator out of the author’s data export', async () => {
    const { author, moderator } = await createPeople()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    const decided = {
      where: { id: reportId },
      data: { processedByUserId: moderator.id, pinnedByUserId: moderator.id },
    }
    await db.listing.updateMany(decided)
    await db.pcListing.updateMany(decided)
    await kind.router(moderator, STAFF).delete({
      id: reportId,
      reason: ReportDeletionReason.SPAM,
      note: 'Private remark',
    })

    const { listings, pcListings } = await new AccountExportRepository(db).content(author.id)
    const reports = [...listings, ...pcListings]
    expect(reports).toMatchObject([{ id: reportId, deletionReason: ReportDeletionReason.SPAM }])
    expect(JSON.stringify(reports)).not.toContain('Private remark')
    expect(JSON.stringify(reports)).not.toContain(moderator.id)
  })

  it('sends no notice when the author deletes their own report', async () => {
    const author = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.PENDING)
    await kind.router(author, []).delete({ id: reportId })

    expect(await db.notificationEvent.count({ where: { subjectId: reportId } })).toBe(0)
  })

  async function deleteDaysAgo(moderator: User, reportId: string, days: number, now: Date) {
    await kind.router(moderator, STAFF).delete({ id: reportId })
    const deletedAt = new Date(now.getTime() - ms.days(days))
    await db.listing.updateMany({ where: { id: reportId }, data: { deletedAt } })
    await db.pcListing.updateMany({ where: { id: reportId }, data: { deletedAt } })
  }

  it('erases the other expired reports when one fails', async () => {
    const { author, moderator } = await createPeople()
    const now = new Date()
    const first = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    const second = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    await deleteDaysAgo(moderator, first, 91, now)
    await deleteDaysAgo(moderator, second, 91, now)
    const left = async () =>
      (await Promise.all([kind.find(first), kind.find(second)])).filter(Boolean).length
    const logged = vi.spyOn(logger, 'error').mockImplementation(() => undefined)
    const erase = vi
      .spyOn(ReportDeleteRepository.prototype, 'erase')
      .mockRejectedValueOnce(new Error('Cannot erase'))

    await eraseExpiredReports(new ReportDeleteRepository(db), now)
    expect(await left()).toBe(1)
    expect(logged).toHaveBeenCalledOnce()
    erase.mockRestore()
    logged.mockRestore()

    await eraseExpiredReports(new ReportDeleteRepository(db), now)
    expect(await left()).toBe(0)
  })

  it('erases a deleted report once its 90 days are over', async () => {
    const { author, moderator } = await createPeople()
    const [recent, expired] = await Promise.all([
      kind.createReport(author.id, ApprovalStatus.APPROVED),
      kind.createReport(author.id, ApprovalStatus.APPROVED),
    ])
    const now = new Date()
    await deleteDaysAgo(moderator, recent, 89, now)
    await deleteDaysAgo(moderator, expired, 91, now)

    await eraseExpiredReports(new ReportDeleteRepository(db), now)

    expect(await kind.find(recent)).not.toBeNull()
    expect(await kind.find(expired)).toBeNull()
    expect(
      await db.auditLog.findMany({
        where: { entityId: expired, action: AuditAction.ERASE },
        select: { actorId: true },
      }),
    ).toEqual([{ actorId: null }])
  })
})
