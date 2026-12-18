import { canReviewAnyReport } from '@/features/reports/approval/server/report-approval.policy'
import { buildShadowBanFilter } from '@/server/utils/query-builders'
import { roleIncludesRole } from '@/utils/permission-system'
import { ApprovalStatus, type Prisma, Role } from '@orm/client'

export interface ReportViewer {
  id: string | null | undefined
  role: Role | null | undefined
  permissions: string[] | null | undefined
}

export interface ListViewer extends ReportViewer {
  showNsfw?: boolean | null
}

interface ViewerSession {
  user?: { id: string; role: Role; permissions: string[]; showNsfw?: boolean | null } | null
}

export function reportViewer(session: ViewerSession | null | undefined): ListViewer {
  const user = session?.user
  return {
    id: user?.id,
    role: user?.role,
    permissions: user?.permissions,
    showNsfw: user?.showNsfw,
  }
}

export type ReportWhere = Prisma.ListingWhereInput & Prisma.PcListingWhereInput

export const ANONYMOUS_VIEWER: ReportViewer = { id: null, role: null, permissions: null }

export function canSeeBannedAuthors(viewer: ReportViewer): boolean {
  return canReviewAnyReport(viewer)
}

/**
 * Hides reports of banned authors from everyone but reviewers and the author. Reports of deleted
 * accounts stay visible once approved.
 */
export function reportAuthorVisibilityWhere(viewer: ReportViewer): ReportWhere | undefined {
  if (canSeeBannedAuthors(viewer)) return undefined
  const author = buildShadowBanFilter(viewer.role, viewer.id)
  if (!author) return undefined
  return { OR: [{ authorId: null, status: ApprovalStatus.APPROVED }, { author }] }
}

/**
 * Which approval statuses a viewer may list. Reviewers see every status; everyone else sees
 * approved reports and, when signed in, their own pending or rejected ones.
 */
export function reportStatusWhere(
  viewer: ReportViewer,
  requestedStatus?: ApprovalStatus,
): ReportWhere | undefined {
  if (canReviewAnyReport(viewer)) return requestedStatus ? { status: requestedStatus } : undefined
  if (requestedStatus === ApprovalStatus.APPROVED) return { status: ApprovalStatus.APPROVED }
  if (requestedStatus) {
    return { status: requestedStatus, authorId: viewer.id ? viewer.id : { in: [] } }
  }
  if (!viewer.id) return { status: ApprovalStatus.APPROVED }
  return {
    OR: [
      { status: ApprovalStatus.APPROVED },
      { status: ApprovalStatus.PENDING, authorId: viewer.id },
    ],
  }
}

export function publicReportsWhere(): ReportWhere {
  return { status: ApprovalStatus.APPROVED, ...reportAuthorVisibilityWhere(ANONYMOUS_VIEWER) }
}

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

  const authorVisibility = reportAuthorVisibilityWhere(viewer)
  return { id, AND: [{ OR: statuses }, ...(authorVisibility ? [authorVisibility] : [])] }
}
