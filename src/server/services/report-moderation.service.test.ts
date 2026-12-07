import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApprovalTrustService } from '@/features/reports/approval/server/approval-trust.service'
import { invalidateListingSeo, invalidatePcListingSeo } from '@/server/cache/invalidation'
import { ReportModerationRepository } from '@/server/repositories/report-moderation.repository'
import { TrustScoreRepository } from '@/server/repositories/trust-score.repository'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  ReportReason,
  ReportStatus,
  type PrismaClient,
} from '@orm/client'
import { ReportModerationService } from './report-moderation.service'

vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('@/server/cache/invalidation', () => ({
  invalidateListingSeo: vi.fn(),
  invalidatePcListingSeo: vi.fn(),
}))
vi.mock('@/server/utils/cache/instances', () => ({
  invalidateCatalogCompatibilityCacheForDevice: vi.fn(),
  listingStatsCache: { delete: vi.fn() },
}))
const mockEventCreate = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock('@/server/utils/transactions', () => ({
  withRetryTransaction: (_prisma: unknown, operation: (tx: unknown) => unknown) =>
    operation({ notificationEvent: mockEventCreate }),
}))

const prisma = {} as PrismaClient

const pendingReport = {
  id: 'report-1',
  reportedById: 'reporter-1',
  reason: ReportReason.SPAM,
  status: ReportStatus.PENDING,
}

beforeEach(() => {
  vi.clearAllMocks()
  mockEventCreate.create.mockResolvedValue({ id: 'event-1' })
  vi.spyOn(ApprovalTrustService.prototype, 'reconcile').mockResolvedValue(null)
  vi.spyOn(TrustScoreRepository.prototype, 'appendActions').mockResolvedValue({} as never)
  vi.spyOn(ReportModerationRepository.prototype, 'rejectListingFromReport').mockResolvedValue(
    {} as never,
  )
  vi.spyOn(ReportModerationRepository.prototype, 'rejectPcListingFromReport').mockResolvedValue(
    {} as never,
  )
  vi.spyOn(ReportModerationRepository.prototype, 'updateListingReportStatus').mockResolvedValue(
    {} as never,
  )
  vi.spyOn(ReportModerationRepository.prototype, 'updatePcListingReportStatus').mockResolvedValue(
    {} as never,
  )
})

describe('ReportModerationService', () => {
  it.each([
    { status: ApprovalStatus.APPROVED, invalidated: true },
    { status: ApprovalStatus.PENDING, invalidated: false },
  ])(
    'invalidates handheld report caches only when a confirmed report rejects approved content ($status)',
    async ({ status, invalidated }) => {
      vi.spyOn(
        ReportModerationRepository.prototype,
        'findListingReportForModeration',
      ).mockResolvedValue({
        ...pendingReport,
        listingId: 'listing-1',
        listing: {
          status,
          authorId: 'author-1',
          gameId: 'game-1',
          deviceId: 'device-1',
          emulatorId: 'emulator-1',
        },
      })
      await new ReportModerationService(prisma).updateListingReportStatus({
        id: 'report-1',
        status: ReportStatus.RESOLVED,
        reviewerId: 'reviewer-1',
      })
      if (invalidated) {
        expect(invalidateListingSeo).toHaveBeenCalledWith({
          id: 'listing-1',
          gameId: 'game-1',
          deviceId: 'device-1',
          emulatorId: 'emulator-1',
        })
      } else {
        expect(invalidateListingSeo).not.toHaveBeenCalled()
      }
    },
  )

  it('invalidates PC report caches when a confirmed report rejects approved content', async () => {
    vi.spyOn(
      ReportModerationRepository.prototype,
      'findPcListingReportForModeration',
    ).mockResolvedValue({
      ...pendingReport,
      pcListingId: 'pc-1',
      pcListing: {
        status: ApprovalStatus.APPROVED,
        authorId: 'author-1',
        gameId: 'game-1',
        cpuId: 'cpu-1',
        gpuId: null,
      },
    })
    await new ReportModerationService(prisma).updatePcListingReportStatus({
      reportId: 'report-1',
      status: ReportStatus.RESOLVED,
      reviewerId: 'reviewer-1',
    })
    expect(invalidatePcListingSeo).toHaveBeenCalledWith({
      id: 'pc-1',
      gameId: 'game-1',
      cpuId: 'cpu-1',
      gpuId: null,
    })
    expect(mockEventCreate.create).toHaveBeenCalledWith({
      data: {
        type: NotificationEventType.ABUSE_REPORT_RESOLVED,
        actorId: 'reviewer-1',
        subjectType: NotificationSubjectType.PC_LISTING,
        subjectId: 'pc-1',
        params: {
          abuseReportId: 'report-1',
          reporterId: 'reporter-1',
          status: ReportStatus.RESOLVED,
        },
      },
      select: { id: true },
    })
  })

  it('keeps the committed decision when cache invalidation fails', async () => {
    vi.mocked(invalidateListingSeo).mockRejectedValueOnce(new Error('revalidate failed'))
    vi.spyOn(
      ReportModerationRepository.prototype,
      'findListingReportForModeration',
    ).mockResolvedValue({
      ...pendingReport,
      listingId: 'listing-1',
      listing: {
        status: ApprovalStatus.APPROVED,
        authorId: 'author-1',
        gameId: 'game-1',
        deviceId: 'device-1',
        emulatorId: 'emulator-1',
      },
    })
    await expect(
      new ReportModerationService(prisma).updateListingReportStatus({
        id: 'report-1',
        status: ReportStatus.RESOLVED,
        reviewerId: 'reviewer-1',
      }),
    ).resolves.toBeDefined()
  })
})
