import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus } from '@orm'

export interface DeleteActor {
  id: string
  permissions: string[]
}

interface DeletableReport {
  reportType: ListingType
  authorId: string | null
  status: ApprovalStatus
}

export function assertCanDeleteReport(report: DeletableReport, actor: DeleteActor): void {
  if (hasPermission(actor.permissions, PERMISSIONS.DELETE_ANY_LISTING)) return
  const errors = ResourceError.report(report.reportType)
  if (report.authorId !== actor.id) return errors.canOnlyDeleteOwn()
  if (report.status !== ApprovalStatus.PENDING) return errors.canOnlyDeletePending()
}
