import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus } from '@orm'

export interface DeleteActor {
  id: string
  permissions: string[]
}

interface DeletableReport {
  authorId: string | null
  status: ApprovalStatus
}

type Permissions = string[] | null | undefined

export function canManageDeletedReports(permissions: Permissions): boolean {
  return hasPermission(permissions, PERMISSIONS.DELETE_ANY_LISTING)
}

export function canEraseDeletedReports(permissions: Permissions): boolean {
  return hasPermission(permissions, PERMISSIONS.ERASE_DELETED_CONTENT)
}

/** Reports are archival. */
export function canDeleteReport(
  report: DeletableReport,
  actor: DeleteActor | null | undefined,
): boolean {
  if (!actor) return false
  if (canManageDeletedReports(actor.permissions)) return true
  return report.authorId === actor.id && report.status === ApprovalStatus.PENDING
}
