import { AppError, ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { type VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { hasRolePermission } from '@/utils/permissions'
import { ApprovalStatus, Role, type User } from '@orm'

export type ApprovalActor = Pick<User, 'id' | 'role'> & { permissions?: string[] }
type ApprovalIntent = 'review' | 'permission-review' | 'override' | 'reset'

export function assertCanChangeReportStatus(
  actor: ApprovalActor,
  intent: ApprovalIntent,
  reportType: ListingType,
  newStatus: ApprovalStatus,
): void {
  if (intent === 'override') {
    if (!hasRolePermission(actor.role, Role.SUPER_ADMIN))
      AppError.insufficientRole(Role.SUPER_ADMIN)
    return
  }
  if (intent === 'reset') {
    if (!hasRolePermission(actor.role, Role.MODERATOR)) AppError.insufficientRole(Role.MODERATOR)
    return
  }
  if (intent === 'permission-review') {
    if (!hasPermission(actor.permissions, PERMISSIONS.APPROVE_LISTINGS))
      AppError.insufficientPermissions(PERMISSIONS.APPROVE_LISTINGS)
    return
  }
  if (!hasRolePermission(actor.role, Role.DEVELOPER)) {
    const errors = ResourceError.report(reportType)
    return newStatus === ApprovalStatus.REJECTED
      ? errors.requiresDeveloperToReject()
      : errors.requiresDeveloperToApprove()
  }
}

interface ReviewActor {
  id?: string | null
  role: Role | null | undefined
  permissions: string[] | null | undefined
}

export function canReviewAnyReport(actor: ReviewActor): boolean {
  return (
    hasRolePermission(actor.role, Role.MODERATOR) ||
    hasPermission(actor.permissions, PERMISSIONS.APPROVE_LISTINGS)
  )
}

export type ReviewScope =
  { kind: 'all' } | { kind: 'emulators'; emulatorIds: string[] } | { kind: 'none' }

export async function reviewableReportScope(
  actor: ReviewActor,
  verifiedDevelopers: Pick<VerifiedDeveloperRepository, 'emulatorIds'>,
): Promise<ReviewScope> {
  if (hasRolePermission(actor.role, Role.MODERATOR)) return { kind: 'all' }
  if (!actor.id || !hasRolePermission(actor.role, Role.DEVELOPER)) return { kind: 'none' }
  return { kind: 'emulators', emulatorIds: await verifiedDevelopers.emulatorIds(actor.id) }
}

export function requiresEmulatorVerification(actor: ApprovalActor, intent: ApprovalIntent) {
  return intent === 'review' && !hasRolePermission(actor.role, Role.MODERATOR)
}
