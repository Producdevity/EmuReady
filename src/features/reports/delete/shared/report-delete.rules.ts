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

/** Reports are archival. */
export function canDeleteReport(
  report: DeletableReport,
  actor: DeleteActor | null | undefined,
): boolean {
  if (!actor) return false
  if (hasPermission(actor.permissions, PERMISSIONS.DELETE_ANY_LISTING)) return true
  return report.authorId === actor.id && report.status === ApprovalStatus.PENDING
}
