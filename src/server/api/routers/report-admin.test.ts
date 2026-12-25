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
    return { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() }
  }
  return { listing: reports(), pcListing: reports() }
})
vi.mock('@/server/db', () => ({ prisma: db }))

type ReportType = 'handheld' | 'pc'

interface Actor {
  role: Role
  permissions?: string[]
}

const approver: Actor = { role: Role.MODERATOR, permissions: [PERMISSIONS.APPROVE_LISTINGS] }
const statsViewer: Actor = { role: Role.MODERATOR, permissions: [PERMISSIONS.VIEW_STATISTICS] }

function admin(reportType: ReportType, actor: Actor) {
  const context = {
    prisma,
    headers: new Headers(),
    session: {
      user: {
        id: ids.ACTOR_ID,
        role: actor.role,
        name: 'Actor',
        email: 'actor@example.com',
        permissions: actor.permissions ?? [],
        showNsfw: false,
      },
    },
  }
  if (reportType === 'handheld') {
    const router = handheldAdmin.createCaller(context)
    return {
      bulkApprove: () => router.bulkApprove({ reportIds: [ids.REPORT_ID] }),
      bulkReject: (notes: string) => router.bulkReject({ reportIds: [ids.REPORT_ID], notes }),
      stats: () => router.stats(),
      get: () => router.getAll({ page: 1, limit: 10 }),
      getForEdit: () => router.getForEdit({ id: ids.REPORT_ID }),
      getPending: () => router.getPending({}),
    }
  }
  const router = pcAdmin.createCaller(context)
  return {
    bulkApprove: () => router.bulkApprove({ reportIds: [ids.REPORT_ID] }),
    bulkReject: (notes: string) => router.bulkReject({ reportIds: [ids.REPORT_ID], notes }),
    stats: () => router.stats(),
    get: () => router.getAll({ page: 1, limit: 10 }),
    getForEdit: () => router.getForEdit({ id: ids.REPORT_ID }),
    getPending: () => router.getPending({}),
  }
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
    model.findMany.mockReset().mockResolvedValue([])
    model.findUnique.mockReset().mockResolvedValue({ id: ids.REPORT_ID })
  }
  db.listing.findUnique.mockResolvedValue(editRecord('handheld'))
  db.pcListing.findUnique.mockResolvedValue(editRecord('pc'))
})

describe.each(['handheld', 'pc'] as const)('%s report admin', (reportType) => {
  it('returns the same bulk approval result', async () => {
    vi.spyOn(ReportApprovalService.prototype, 'reviewPending').mockResolvedValue({
      approvedCount: 2,
      rejectedCount: 1,
      skippedCount: 1,
    })

    await expect(admin(reportType, approver).bulkApprove()).resolves.toEqual({
      success: true,
      approvedCount: 2,
      rejectedCount: 1,
      skippedCount: 1,
      hasReportedUsers: true,
      message:
        'Successfully approved 2 report(s). 1 automatically rejected due to banned authors. 1 skipped because they were already processed.',
    })
  })

  it('refuses a bulk approval that changes nothing', async () => {
    vi.spyOn(ReportApprovalService.prototype, 'reviewPending').mockResolvedValue({
      approvedCount: 0,
      rejectedCount: 0,
      skippedCount: 1,
    })

    await expect(admin(reportType, approver).bulkApprove()).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
  })

  it('returns the same bulk rejection result', async () => {
    const review = vi.spyOn(ReportApprovalService.prototype, 'reviewPending').mockResolvedValue({
      approvedCount: 0,
      rejectedCount: 1,
      skippedCount: 0,
    })

    await expect(admin(reportType, approver).bulkReject('Duplicate')).resolves.toEqual({
      success: true,
      rejectedCount: 1,
      skippedCount: 0,
      message: 'Successfully rejected 1 report(s).',
    })
    expect(review).toHaveBeenCalledWith(
      expect.objectContaining({
        reportType,
        newStatus: ApprovalStatus.REJECTED,
        notes: 'Duplicate',
      }),
    )
  })

  it('caches the stats until a report change clears them', async () => {
    const model = reportType === 'handheld' ? db.listing : db.pcListing
    await refreshReportCaches([cacheTarget(reportType)])

    await expect(admin(reportType, statsViewer).stats()).resolves.toEqual({
      pending: 2,
      approved: 2,
      rejected: 2,
      total: 6,
    })
    await admin(reportType, statsViewer).stats()
    expect(model.count).toHaveBeenCalledTimes(3)

    await refreshReportCaches([cacheTarget(reportType)])
    await admin(reportType, statsViewer).stats()
    expect(model.count).toHaveBeenCalledTimes(6)
  })

  it.each([
    { procedure: 'get', result: { pagination: { total: 2 } } },
    { procedure: 'getForEdit', result: { id: ids.REPORT_ID, status: ApprovalStatus.PENDING } },
  ] as const)('lets only approvers use $procedure', async ({ procedure, result }) => {
    await expect(admin(reportType, { role: Role.SUPER_ADMIN })[procedure]()).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(admin(reportType, approver)[procedure]()).resolves.toMatchObject(result)
  })

  it('keeps the pending queue to developers and above', async () => {
    await expect(admin(reportType, { role: Role.USER }).getPending()).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })
})
