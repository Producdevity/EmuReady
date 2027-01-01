import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ReportApprovalService } from '@/features/reports/approval/server/report-approval.service'
import {
  refreshReportCaches,
  type ReportCacheTarget,
} from '@/features/reports/server/report-caches'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, Role } from '@orm'
import { adminRouter as handheldAdmin } from './listings/admin'
import { adminRouter as pcAdmin } from './pcListings/admin'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock('@/server/cache/invalidation', () => ({ invalidateReportsSeo: vi.fn() }))

const ids = vi.hoisted(() => ({
  REPORT_ID: '00000000-0000-4000-a000-000000000001',
  ACTOR_ID: '00000000-0000-4000-a000-000000000010',
}))

const db = vi.hoisted(() => {
  function reports() {
    return { count: vi.fn(), findUnique: vi.fn() }
  }
  return { listing: reports(), pcListing: reports() }
})
vi.mock('@/server/db', () => ({ prisma: db }))

type ReportType = 'handheld' | 'pc'

const routers = { handheld: handheldAdmin, pc: pcAdmin }

function admin(reportType: ReportType, role: Role, permissions: string[] = []) {
  return routers[reportType].createCaller({
    prisma,
    headers: new Headers(),
    session: {
      user: { id: ids.ACTOR_ID, role, name: null, email: null, permissions, showNsfw: false },
    },
  })
}

function editRecord(reportType: ReportType) {
  const id = ids.REPORT_ID
  const brand = { id, name: 'Brand' }
  const fields = {
    id,
    gameId: id,
    emulatorId: id,
    performanceId: 1,
    authorId: null,
    notes: null,
    status: ApprovalStatus.PENDING,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    author: null,
    game: {
      id,
      title: 'Game',
      status: ApprovalStatus.APPROVED,
      imageUrl: null,
      boxartUrl: null,
      system: { id, name: 'System' },
    },
    emulator: { id, name: 'Emulator', logo: null },
    customFieldValues: [],
  }
  return reportType === 'handheld'
    ? { ...fields, deviceId: id, device: { id, modelName: 'Device', brand, soc: null } }
    : {
        ...fields,
        cpuId: id,
        gpuId: null,
        memorySize: 16,
        os: PcOs.LINUX,
        osVersion: '6.12',
        cpu: { id, modelName: 'CPU', brand },
        gpu: null,
      }
}

function cacheTarget(reportType: ReportType): ReportCacheTarget {
  const fields = {
    id: ids.REPORT_ID,
    gameId: ids.REPORT_ID,
    emulatorId: ids.REPORT_ID,
    status: ApprovalStatus.PENDING,
  }
  return reportType === 'handheld'
    ? { ...fields, reportType, deviceId: ids.REPORT_ID }
    : { ...fields, reportType, cpuId: ids.REPORT_ID, gpuId: null }
}

beforeEach(() => {
  vi.restoreAllMocks()
  for (const model of [db.listing, db.pcListing]) {
    model.count.mockReset().mockResolvedValue(2)
  }
  db.listing.findUnique.mockResolvedValue(editRecord('handheld'))
  db.pcListing.findUnique.mockResolvedValue(editRecord('pc'))
})

const { REPORT_ID } = ids
const bulk = { reportIds: [REPORT_ID] }

const decisions = [
  {
    procedure: 'approve',
    input: { reportId: REPORT_ID },
    change: { newStatus: ApprovalStatus.APPROVED, intent: 'review' },
  },
  {
    procedure: 'reject',
    input: { reportId: REPORT_ID, notes: 'Duplicate' },
    change: { newStatus: ApprovalStatus.REJECTED, intent: 'review', notes: 'Duplicate' },
  },
  {
    procedure: 'resetToPending',
    input: { reportId: REPORT_ID },
    change: { newStatus: ApprovalStatus.PENDING, intent: 'reset' },
  },
  {
    procedure: 'overrideStatus',
    input: {
      reportId: REPORT_ID,
      newStatus: ApprovalStatus.REJECTED,
      overrideNotes: 'Wrong game',
    },
    change: { newStatus: ApprovalStatus.REJECTED, intent: 'override', notes: 'Wrong game' },
  },
] as const

describe.each(['handheld', 'pc'] as const)('%s report admin', (reportType) => {
  it.each(decisions)(
    'sends $procedure on as the decision of the signed-in user',
    async (decision) => {
      const change = vi.spyOn(ReportApprovalService.prototype, 'changeStatus').mockResolvedValue({
        id: REPORT_ID,
        status: decision.change.newStatus,
        processedAt: null,
      })
      const caller = admin(reportType, Role.SUPER_ADMIN)

      if (decision.procedure === 'approve') await caller.approve(decision.input)
      else if (decision.procedure === 'reject') await caller.reject(decision.input)
      else if (decision.procedure === 'resetToPending') await caller.resetToPending(decision.input)
      else await caller.overrideStatus(decision.input)

      expect(change).toHaveBeenCalledExactlyOnceWith({
        ...decision.change,
        reportId: REPORT_ID,
        reportType,
        actor: expect.objectContaining({ id: ids.ACTOR_ID }),
      })
    },
  )

  it('tells how a bulk approval ended for each report', async () => {
    const review = vi.spyOn(ReportApprovalService.prototype, 'reviewPending').mockResolvedValue({
      approvedCount: 2,
      rejectedCount: 1,
      skippedCount: 1,
    })

    await expect(admin(reportType, Role.MODERATOR).bulkApprove(bulk)).resolves.toEqual({
      success: true,
      approvedCount: 2,
      rejectedCount: 1,
      skippedCount: 1,
      hasReportedUsers: true,
      message:
        'Successfully approved 2 report(s). 1 automatically rejected due to banned authors. 1 skipped because they were already processed.',
    })
    expect(review).toHaveBeenCalledWith(
      expect.objectContaining({ ...bulk, reportType, newStatus: ApprovalStatus.APPROVED }),
    )
  })

  it('tells how a bulk rejection ended', async () => {
    const review = vi.spyOn(ReportApprovalService.prototype, 'reviewPending').mockResolvedValue({
      approvedCount: 0,
      rejectedCount: 1,
      skippedCount: 0,
    })

    await expect(
      admin(reportType, Role.MODERATOR).bulkReject({ ...bulk, notes: 'Duplicate' }),
    ).resolves.toEqual({
      success: true,
      rejectedCount: 1,
      skippedCount: 0,
      message: 'Successfully rejected 1 report(s).',
    })
    expect(review).toHaveBeenCalledWith(
      expect.objectContaining({
        ...bulk,
        reportType,
        newStatus: ApprovalStatus.REJECTED,
        notes: 'Duplicate',
      }),
    )
  })

  it('refuses a bulk decision when no report is pending any more', async () => {
    vi.spyOn(ReportApprovalService.prototype, 'reviewPending').mockResolvedValue({
      approvedCount: 0,
      rejectedCount: 0,
      skippedCount: 1,
    })
    const caller = admin(reportType, Role.MODERATOR)

    await expect(caller.bulkApprove(bulk)).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(caller.bulkReject({ ...bulk, notes: 'Duplicate' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
  })

  it('caches the stats until a report change clears them', async () => {
    const model = reportType === 'handheld' ? db.listing : db.pcListing
    const viewer = admin(reportType, Role.MODERATOR, [PERMISSIONS.VIEW_STATISTICS])
    await refreshReportCaches([cacheTarget(reportType)])

    await expect(viewer.stats()).resolves.toEqual({
      pending: 2,
      approved: 2,
      rejected: 2,
      total: 6,
    })
    await viewer.stats()
    expect(model.count).toHaveBeenCalledTimes(3)

    await refreshReportCaches([cacheTarget(reportType)])
    await viewer.stats()
    expect(model.count).toHaveBeenCalledTimes(6)
  })

  it('opens the edit form of a report without author, notes and graphics card', async () => {
    const approver = admin(reportType, Role.MODERATOR, [PERMISSIONS.APPROVE_LISTINGS])

    await expect(approver.getForEdit({ id: REPORT_ID })).resolves.toMatchObject({
      id: REPORT_ID,
      author: null,
      notes: null,
    })
  })
})
