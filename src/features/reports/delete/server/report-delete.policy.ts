import {
  canDeleteReport,
  canEraseDeletedReports,
  canManageDeletedReports,
  type DeleteActor,
} from '@/features/reports/delete/shared/report-delete.rules'
import { AppError, ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { PERMISSIONS } from '@/utils/permission-system'
import { type ApprovalStatus } from '@orm'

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

export function assertCanManageDeletedReports(actor: Pick<DeleteActor, 'permissions'>): void {
  if (canManageDeletedReports(actor.permissions)) return
  return AppError.insufficientPermissions(PERMISSIONS.DELETE_ANY_LISTING)
}

export function assertCanEraseDeletedReports(actor: Pick<DeleteActor, 'permissions'>): void {
  if (canEraseDeletedReports(actor.permissions)) return
  return AppError.insufficientPermissions(PERMISSIONS.ERASE_DELETED_CONTENT)
}
