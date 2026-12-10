import { hasRolePermission } from '@/utils/permissions'
import { ms } from '@/utils/time'
import { ApprovalStatus, Role, type User } from '@orm'

export const EDIT_WINDOW_MINUTES = 60

export type EditActor = Pick<User, 'id' | 'role'>

interface EditableReport {
  authorId: string | null
  status: ApprovalStatus
  processedAt: Date | null
}

type EditRefusal = 'not-owner' | 'rejected' | 'window-closed'

type EditAccess =
  | { canEdit: true; isOwner: boolean; remainingMinutes: number | null }
  | { canEdit: false; isOwner: boolean; refusal: EditRefusal }

export function getReportEditAccess(
  report: EditableReport,
  actor: EditActor,
  now: Date = new Date(),
): EditAccess {
  const isOwner = report.authorId === actor.id
  if (hasRolePermission(actor.role, Role.MODERATOR)) {
    return { canEdit: true, isOwner, remainingMinutes: null }
  }
  if (!isOwner) return { canEdit: false, isOwner, refusal: 'not-owner' }
  if (report.status === ApprovalStatus.PENDING) {
    return { canEdit: true, isOwner, remainingMinutes: null }
  }
  if (report.status === ApprovalStatus.REJECTED) {
    return { canEdit: false, isOwner, refusal: 'rejected' }
  }

  const approvedAt = report.processedAt?.getTime() ?? 0
  const remaining = approvedAt + ms.minutes(EDIT_WINDOW_MINUTES) - now.getTime()
  if (remaining < 0) return { canEdit: false, isOwner, refusal: 'window-closed' }
  return { canEdit: true, isOwner, remainingMinutes: Math.floor(remaining / ms.minutes(1)) }
}
