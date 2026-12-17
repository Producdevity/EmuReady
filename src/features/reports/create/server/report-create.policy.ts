import { roleIncludesRole } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm'

interface ReviewInput {
  authorId: string
  role: Role
  trusted: boolean
  now: Date
}

export function initialReview(input: ReviewInput) {
  const byRole = roleIncludesRole(input.role, Role.AUTHOR)
  if (!input.trusted && !byRole) return { status: ApprovalStatus.PENDING }
  return {
    status: ApprovalStatus.APPROVED,
    processedByUserId: input.authorId,
    processedAt: input.now,
    processedNotes: input.trusted
      ? 'Auto-approved (Trusted user)'
      : 'Auto-approved (Author or higher role)',
  }
}
