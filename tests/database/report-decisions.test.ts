import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { ReportApprovalRepository } from '@/features/reports/approval/server/report-approval.repository'
import { createReportApprovalService } from '@/features/reports/approval/server/report-approval.service'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-decisions')
const db = fixtures.db
const service = createReportApprovalService(db)

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let reviewer: User

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  reviewer = await fixtures.createUser({ role: Role.SUPER_ADMIN })
})

afterAll(fixtures.cleanup)

const kinds = [
  {
    reportType: 'handheld' as const,
    create: async (authorId: string, status: ApprovalStatus = ApprovalStatus.PENDING) => {
      const [game, device] = await Promise.all([fixtures.createGame(), fixtures.createDevice()])
      const target = { gameId: game.id, deviceId: device.id }
      return (await fixtures.createListing(catalog, target, { authorId, status })).id
    },
    read: (id: string) => db.listing.findUniqueOrThrow({ where: { id } }),
  },
  {
    reportType: 'pc' as const,
    create: async (authorId: string, status: ApprovalStatus = ApprovalStatus.PENDING) => {
      const [game, cpu] = await Promise.all([fixtures.createGame(), fixtures.createCpu()])
      const target = { gameId: game.id, cpuId: cpu.id }
      return (await fixtures.createPcListing(catalog, target, { authorId, status })).id
    },
    read: (id: string) => db.pcListing.findUniqueOrThrow({ where: { id } }),
  },
]

describe.each(kinds)('decisions on a $reportType report', ({ reportType, create, read }) => {
  const actor = () => ({
    id: reviewer.id,
    role: reviewer.role,
    permissions: [PERMISSIONS.APPROVE_LISTINGS],
  })
  const approve = (reportId: string) =>
    service.changeStatus({
      reportId,
      reportType,
      actor: actor(),
      intent: 'review',
      newStatus: ApprovalStatus.APPROVED,
      notes: 'Looks right',
    })
  const reset = (reportId: string) =>
    service.changeStatus({
      reportId,
      reportType,
      actor: actor(),
      intent: 'reset',
      newStatus: ApprovalStatus.PENDING,
    })

  it('takes back only the trust its own approval gave, however often it is reset', async () => {
    const author = await fixtures.createUser()
    const trust = async () =>
      (await db.user.findUniqueOrThrow({ where: { id: author.id } })).trustScore
    const kept = await create(author.id)
    const undecided = await create(author.id)
    await approve(kept)
    const trustForOne = await trust()

    for (let round = 0; round < 2; round += 1) {
      await approve(undecided)
      expect(await trust()).toBe(trustForOne * 2)
      await reset(undecided)
      expect(await trust()).toBe(trustForOne)
    }

    expect(trustForOne).toBeGreaterThan(0)
  })

  it('forgets who decided, when and why once a report is pending again', async () => {
    const author = await fixtures.createUser()
    const id = await create(author.id)
    await approve(id)
    expect(await read(id)).toMatchObject({
      status: ApprovalStatus.APPROVED,
      processedByUserId: reviewer.id,
      processedAt: expect.any(Date),
      processedNotes: 'Looks right',
    })

    await reset(id)

    expect(await read(id)).toMatchObject({
      status: ApprovalStatus.PENDING,
      processedByUserId: null,
      processedAt: null,
      processedNotes: null,
    })
  })

  it('attributes corrected notes without changing when the report was decided', async () => {
    const author = await fixtures.createUser()
    const corrector = await fixtures.createUser({ role: Role.SUPER_ADMIN })
    const id = await create(author.id)
    await approve(id)
    const { processedAt } = await read(id)

    await service.changeStatus({
      reportId: id,
      reportType,
      actor: { ...actor(), id: corrector.id },
      intent: 'override',
      newStatus: ApprovalStatus.APPROVED,
      notes: 'Corrected explanation',
    })

    expect(await read(id)).toMatchObject({
      processedAt,
      processedByUserId: corrector.id,
      processedNotes: 'Corrected explanation',
    })
  })

  it('loads the reports that are still pending in one order, so batches cannot deadlock', async () => {
    const author = await fixtures.createUser()
    const pending = [await create(author.id), await create(author.id), await create(author.id)]
    const approved = await create(author.id, ApprovalStatus.APPROVED)
    const ascending = pending.toSorted()

    const found = await new ReportApprovalRepository(db).pending(
      [approved, ...ascending.toReversed()],
      reportType,
    )

    expect(found.map((report) => report.id)).toEqual(ascending)
  })
})
