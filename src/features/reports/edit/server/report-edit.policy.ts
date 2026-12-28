import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { roleIncludesRole } from '@/utils/permission-system'
import { ms } from '@/utils/time'
import { ApprovalStatus, Role, type User } from '@orm'
import { type ReportEditRecord } from './persistence/report-edit.prisma'

export const EDIT_WINDOW_MINUTES = 60

export type EditActor = Pick<User, 'id' | 'role'>

export function getReportEditAccess(
  report: Pick<ReportEditRecord, 'authorId' | 'status' | 'processedAt'>,
  actor: EditActor,
  now: Date = new Date(),
): ReportEditAccess {
  if (roleIncludesRole(actor.role, Role.MODERATOR)) {
    return { canEdit: true, grant: 'moderator', remainingMinutes: null }
  }
  if (report.authorId !== actor.id) return { canEdit: false, refusal: 'not-owner' }
  if (report.status === ApprovalStatus.PENDING) {
    return { canEdit: true, grant: 'pending', remainingMinutes: null }
  }
  if (report.status === ApprovalStatus.REJECTED) return { canEdit: false, refusal: 'rejected' }

  const approvedAt = report.processedAt?.getTime() ?? 0
  const remaining = approvedAt + ms.minutes(EDIT_WINDOW_MINUTES) - now.getTime()
  if (remaining < 0) return { canEdit: false, refusal: 'window-closed' }
  return {
    canEdit: true,
    grant: 'edit-window',
    remainingMinutes: Math.floor(remaining / ms.minutes(1)),
  }
}
