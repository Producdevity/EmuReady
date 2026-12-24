import { canReviewAnyReport } from '@/features/reports/approval/server/report-approval.policy'
import { canManageDeletedReports } from '@/features/reports/delete/shared/report-delete.rules'
import { NOT_DELETED, ONLY_DELETED } from '@/server/persistence/soft-delete.prisma'
import { buildShadowBanFilter } from '@/server/utils/query-builders'
import { ApprovalStatus, type Prisma, type Role } from '@orm/client'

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
  requestedStatus?: ApprovalStatus | null,
): ReportWhere | undefined {
  if (canReviewAnyReport(viewer)) return requestedStatus ? { status: requestedStatus } : undefined
  if (requestedStatus === ApprovalStatus.APPROVED) return { status: ApprovalStatus.APPROVED }
  if (requestedStatus) {
    return { status: requestedStatus, authorId: viewer.id ? viewer.id : { in: [] } }
  }
  return approvedOrOwnPendingWhere(viewer)
}

/** Lists without a status badge, such as the app's game lists, show reviewers no more than anyone. */
export function approvedOrOwnPendingWhere(viewer: ReportViewer): ReportWhere {
  if (!viewer.id) return { status: ApprovalStatus.APPROVED }
  return {
    OR: [
      { status: ApprovalStatus.APPROVED },
      { status: ApprovalStatus.PENDING, authorId: viewer.id },
    ],
  }
}

export function publicReportsWhere(): ReportWhere {
  return {
    status: ApprovalStatus.APPROVED,
    ...NOT_DELETED,
    ...reportAuthorVisibilityWhere(ANONYMOUS_VIEWER),
  }
}

/** Pending reports are public by link so authors can share them; only reviewers open rejected ones. */
export function reportDetailWhere(id: string, viewer: ReportViewer): ReportWhere {
  return { ...reportWhereForViewer(id, viewer), ...NOT_DELETED }
}

/** The web report page also opens deleted reports for staff who can restore them. */
export function reportReviewWhere(id: string, viewer: ReportViewer): ReportWhere {
  if (!canManageDeletedReports(viewer.permissions)) return reportDetailWhere(id, viewer)
  return { OR: [reportDetailWhere(id, viewer), { id, ...ONLY_DELETED }] }
}

function reportWhereForViewer(id: string, viewer: ReportViewer): ReportWhere {
  if (canReviewAnyReport(viewer)) return { id }
  const authorVisibility = reportAuthorVisibilityWhere(viewer)
  return {
    id,
    AND: [
      { status: { in: [ApprovalStatus.APPROVED, ApprovalStatus.PENDING] } },
      ...(authorVisibility ? [authorVisibility] : []),
    ],
  }
}
