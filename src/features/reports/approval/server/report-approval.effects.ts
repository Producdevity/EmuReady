import { type z } from 'zod'
import { invalidateListingSeo, invalidatePcListingSeo } from '@/server/cache/invalidation'
import {
  invalidateCatalogCompatibilityCacheForDevice,
  listingStatsCache,
} from '@/server/utils/cache/instances'
import { trackTrustScoreChange } from '@/server/utils/trust-score-analytics'
import { ApprovalStatus } from '@orm'
import { type ApprovalTrustService } from './approval-trust.service'
import { type ReportApprovalRepository } from './report-approval.repository'
import { type ReportApprovalResultSchema } from '../shared/report-approval.schemas'

interface ApprovalEffectsInput {
  report: NonNullable<Awaited<ReturnType<ReportApprovalRepository['find']>>>
  updated: z.output<typeof ReportApprovalResultSchema>
  trustChange: Awaited<ReturnType<ApprovalTrustService['reconcile']>>
}

export async function completeReportApproval(input: ApprovalEffectsInput): Promise<void> {
  trackTrustScoreChange(input.trustChange)
  const report = input.report
  const status = input.updated.status
  listingStatsCache.delete(report.reportType === 'handheld' ? 'listing-stats' : 'pc-listing-stats')
  if (report.reportType === 'handheld') {
    invalidateCatalogCompatibilityCacheForDevice(report.deviceId)
  }
  if (report.status === ApprovalStatus.APPROVED || status === ApprovalStatus.APPROVED) {
    if (report.reportType === 'handheld') await invalidateListingSeo(report)
    else await invalidatePcListingSeo(report)
  }
}
