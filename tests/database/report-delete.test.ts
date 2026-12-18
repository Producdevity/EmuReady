import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { listingsRouter } from '@/server/api/routers/listings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, AuditAction, AuditEntityType, type User } from '@orm/client'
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
    kind: 'handheld',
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
    remove: (user: User, permissions: string[], reportId: string) =>
      listingsRouter.createCaller(context(user, permissions)).delete({ id: reportId }),
    exists: async (reportId: string) => (await db.listing.count({ where: { id: reportId } })) === 1,
  },
  {
    kind: 'pc',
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
    remove: (user: User, permissions: string[], reportId: string) =>
      pcListingsRouter.createCaller(context(user, permissions)).delete({ id: reportId }),
    exists: async (reportId: string) =>
      (await db.pcListing.count({ where: { id: reportId } })) === 1,
  },
]

describe.each(kinds)('$kind report delete', (kind) => {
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

  it('refuses the author once the report is approved', async () => {
    const author = await fixtures.createUser()
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)

    await expect(kind.remove(author, [], reportId)).rejects.toMatchObject({ code: 'FORBIDDEN' })

    expect(await kind.exists(reportId)).toBe(true)
    expect(await auditEntries(reportId)).toEqual([])
  })

  it('lets a holder of DELETE_ANY_LISTING delete any report and records who did it', async () => {
    const [author, moderator] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)

    await kind.remove(moderator, [PERMISSIONS.DELETE_ANY_LISTING], reportId)

    expect(await kind.exists(reportId)).toBe(false)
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
