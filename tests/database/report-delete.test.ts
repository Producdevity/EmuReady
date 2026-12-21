import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { REPORT_STATS_CACHE_KEYS } from '@/features/reports/server/report-caches'
import { listingsRouter } from '@/server/api/routers/listings'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { listingStatsCache } from '@/server/utils/cache/instances'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, AuditAction, AuditEntityType, type User } from '@orm/client'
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
    exists: async (reportId: string) => (await db.listing.count({ where: { id: reportId } })) === 1,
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
    exists: async (reportId: string) =>
      (await db.pcListing.count({ where: { id: reportId } })) === 1,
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

    expect(await kind.exists(reportId)).toBe(false)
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

      expect(await kind.exists(reportId)).toBe(true)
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
    expect(await kind.exists(reportId)).toBe(true)
    expect(await auditEntries(reportId)).toEqual([])
  })

  it('refuses another user', async () => {
    const [author, other] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.PENDING)

    await expect(kind.remove(other, [], reportId)).rejects.toMatchObject({ code: 'FORBIDDEN' })

    expect(await kind.exists(reportId)).toBe(true)
  })

  it('lets a holder of DELETE_ANY_LISTING delete any report, records who did it and clears the cached counts', async () => {
    const [author, moderator] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    const statsKey = REPORT_STATS_CACHE_KEYS[kind.kind]
    listingStatsCache.set(statsKey, { pending: 0, approved: 1, rejected: 0, total: 1 })

    await kind.remove(moderator, [PERMISSIONS.DELETE_ANY_LISTING], reportId)

    expect(await kind.exists(reportId)).toBe(false)
    expect(listingStatsCache.has(statsKey)).toBe(false)
    expect(await auditEntries(reportId)).toEqual([
      {
        action: AuditAction.DELETE,
        entityType: kind.entityType,
        actorId: moderator.id,
        targetUserId: author.id,
      },
    ])
  })

  it('refuses a missing report', async () => {
    const user = await fixtures.createUser()

    await expect(
      kind.remove(user, [PERMISSIONS.DELETE_ANY_LISTING], '00000000-0000-4000-a000-000000000000'),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})
