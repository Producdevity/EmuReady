import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { type ApprovalStatus } from '@orm'
import { canDeleteReport, type DeleteActor } from '../shared/report-delete.rules'

interface DeletableReport {
  reportType: ListingType
  authorId: string | null
  status: ApprovalStatus
}

export function assertCanDeleteReport(report: DeletableReport, actor: DeleteActor): void {
  if (canDeleteReport(report, actor)) return
  const errors = ResourceError.report(report.reportType)
  if (report.authorId !== actor.id) return errors.canOnlyDeleteOwn()
  return errors.canOnlyDeletePending()
}
