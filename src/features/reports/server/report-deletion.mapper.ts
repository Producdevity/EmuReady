import { type ReportDeletion } from '@/features/reports/shared/report-deletion.schemas'
import { erasedAt } from '@/features/reports/shared/report-retention'
import { type DeletionRecord } from './persistence/report-deletion.prisma'

function toReportDeletion(record: DeletionRecord): ReportDeletion | null {
  const { deletedAt, deletionReason: reason, deletionNote: note, deletedBy } = record
  if (!deletedAt || !reason) return null
  return { deletedAt, reason, note, deletedBy, erasedAt: erasedAt(deletedAt) }
}

export function withDeletion<Report extends DeletionRecord>(report: Report) {
  const { deletedAt, deletionReason, deletionNote, deletedBy, ...rest } = report
  return {
    ...rest,
    deletion: toReportDeletion({ deletedAt, deletionReason, deletionNote, deletedBy }),
  }
}
