import { type z } from 'zod'
import { refreshReportCaches } from '@/features/reports/server/report-caches'
import { type ReportApprovalRepository } from './report-approval.repository'
import { type ReportApprovalResultSchema } from '../shared/report-approval.schemas'

interface ApprovalEffectsInput {
  report: NonNullable<Awaited<ReturnType<ReportApprovalRepository['find']>>>
  updated: z.output<typeof ReportApprovalResultSchema>
}

export async function completeReportApproval(input: ApprovalEffectsInput): Promise<void> {
  await refreshReportCaches([input.report, { ...input.report, status: input.updated.status }])
}
