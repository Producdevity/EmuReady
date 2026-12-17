import { canReviewAnyReport } from '@/features/reports/approval/server/report-approval.policy'
import { buildReportAuthorVisibilityFilter } from '@/server/utils/query-builders'
import { roleIncludesRole } from '@/utils/permission-system'
import { ApprovalStatus, type Prisma, Role } from '@orm/client'

export interface ReportViewer {
  id: string | null | undefined
  role: Role | null | undefined
  permissions: string[] | null | undefined
}

export type ReportWhere = Prisma.ListingWhereInput & Prisma.PcListingWhereInput

/**
 * Which single Handheld and PC Reports a viewer may open: approved ones, their own pending ones
 * and pending ones they may approve or reject. Reviewers of every report open all of them.
 * `canOpenReport` applies the same rule to a report already loaded.
 */
export function reportDetailWhere(id: string, viewer: ReportViewer): ReportWhere {
  if (canReviewAnyReport(viewer)) return { id }

  const statuses: ReportWhere[] = [{ status: ApprovalStatus.APPROVED }]
  if (viewer.id) {
    statuses.push({ status: ApprovalStatus.PENDING, authorId: viewer.id })
    if (roleIncludesRole(viewer.role, Role.DEVELOPER)) {
      statuses.push({
        status: ApprovalStatus.PENDING,
        emulator: { verifiedDevelopers: { some: { userId: viewer.id } } },
      })
    }
  }

  const authorVisibility = buildReportAuthorVisibilityFilter(viewer.role, viewer.id)
  return { id, AND: [{ OR: statuses }, ...(authorVisibility ? [authorVisibility] : [])] }
}

export async function canOpenReport(
  report: { status: ApprovalStatus; authorId: string | null },
  viewer: ReportViewer,
  isVerifiedDeveloper: (userId: string) => Promise<boolean>,
): Promise<boolean> {
  if (report.status === ApprovalStatus.APPROVED) return true
  if (canReviewAnyReport(viewer)) return true
  if (report.status !== ApprovalStatus.PENDING || !viewer.id) return false
  if (report.authorId === viewer.id) return true
  return roleIncludesRole(viewer.role, Role.DEVELOPER) && isVerifiedDeveloper(viewer.id)
}
