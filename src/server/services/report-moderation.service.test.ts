import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApprovalTrustService } from '@/features/reports/approval/server/approval-trust.service'
import { invalidateReportsSeo } from '@/server/cache/invalidation'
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
  invalidateReportsSeo: vi.fn(),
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
  vi.spyOn(ApprovalTrustService.prototype, 'reconcile').mockResolvedValue()
  vi.spyOn(TrustScoreRepository.prototype, 'appendActions').mockResolvedValue()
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
        expect(invalidateReportsSeo).toHaveBeenCalledWith([
          expect.objectContaining({
            reportType: 'handheld',
            id: 'listing-1',
            gameId: 'game-1',
            deviceId: 'device-1',
            emulatorId: 'emulator-1',
          }),
        ])
      } else {
        expect(invalidateReportsSeo).not.toHaveBeenCalled()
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
        emulatorId: 'emulator-1',
        cpuId: 'cpu-1',
        gpuId: null,
      },
    })
    await new ReportModerationService(prisma).updatePcListingReportStatus({
      reportId: 'report-1',
      status: ReportStatus.RESOLVED,
      reviewerId: 'reviewer-1',
    })
    expect(invalidateReportsSeo).toHaveBeenCalledWith([
      expect.objectContaining({
        reportType: 'pc',
        id: 'pc-1',
        gameId: 'game-1',
        emulatorId: 'emulator-1',
        cpuId: 'cpu-1',
        gpuId: null,
      }),
    ])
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

  it.each(['handheld', 'pc'] as const)(
    'tells the author when a confirmed abuse report rejects their %s report',
    async (reportType) => {
      const listing = { status: ApprovalStatus.APPROVED, authorId: 'author-1', gameId: 'game-1' }
      const service = new ReportModerationService(prisma)
      if (reportType === 'handheld') {
        vi.spyOn(
          ReportModerationRepository.prototype,
          'findListingReportForModeration',
        ).mockResolvedValue({
          ...pendingReport,
          listingId: 'listing-1',
          listing: { ...listing, deviceId: 'device-1', emulatorId: 'emulator-1' },
        })
        await service.updateListingReportStatus({
          id: 'report-1',
          status: ReportStatus.RESOLVED,
          reviewNotes: 'Fabricated results',
          reviewerId: 'reviewer-1',
        })
      } else {
        vi.spyOn(
          ReportModerationRepository.prototype,
          'findPcListingReportForModeration',
        ).mockResolvedValue({
          ...pendingReport,
          pcListingId: 'listing-1',
          pcListing: { ...listing, emulatorId: 'emulator-1', cpuId: 'cpu-1', gpuId: null },
        })
        await service.updatePcListingReportStatus({
          reportId: 'report-1',
          status: ReportStatus.RESOLVED,
          reviewNotes: 'Fabricated results',
          reviewerId: 'reviewer-1',
        })
      }

      expect(mockEventCreate.create).toHaveBeenCalledWith({
        data: {
          type: NotificationEventType.LISTING_REJECTED,
          actorId: 'reviewer-1',
          subjectType:
            reportType === 'handheld'
              ? NotificationSubjectType.LISTING
              : NotificationSubjectType.PC_LISTING,
          subjectId: 'listing-1',
          params: { reason: 'Fabricated results' },
        },
        select: { id: true },
      })
    },
  )

  it('records no rejection when the reported content is not approved', async () => {
    vi.spyOn(
      ReportModerationRepository.prototype,
      'findListingReportForModeration',
    ).mockResolvedValue({
      ...pendingReport,
      listingId: 'listing-1',
      listing: {
        status: ApprovalStatus.PENDING,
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
    expect(mockEventCreate.create).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: NotificationEventType.ABUSE_REPORT_RESOLVED }),
      }),
    )
  })

  it.each([
    { current: ReportStatus.RESOLVED, next: ReportStatus.DISMISSED, error: true },
    { current: ReportStatus.RESOLVED, next: ReportStatus.RESOLVED, error: false },
  ])(
    'notifies nobody when a $current abuse report is set to $next',
    async ({ current, next, error }) => {
      vi.spyOn(
        ReportModerationRepository.prototype,
        'findListingReportForModeration',
      ).mockResolvedValue({
        ...pendingReport,
        status: current,
        listingId: 'listing-1',
        listing: {
          status: ApprovalStatus.APPROVED,
          authorId: 'author-1',
          gameId: 'game-1',
          deviceId: 'device-1',
          emulatorId: 'emulator-1',
        },
      })
      const update = new ReportModerationService(prisma).updateListingReportStatus({
        id: 'report-1',
        status: next,
        reviewerId: 'reviewer-1',
      })
      if (error) await expect(update).rejects.toThrow()
      else await update
      expect(mockEventCreate.create).not.toHaveBeenCalled()
    },
  )

  it('keeps the committed decision when cache invalidation fails', async () => {
    vi.mocked(invalidateReportsSeo).mockRejectedValueOnce(new Error('revalidate failed'))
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
