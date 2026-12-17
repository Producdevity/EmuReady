import { type ListingType } from '@/schemas/common'
import { type ReportViewer } from '@/server/policies/report-visibility.policy'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm/client'
import { toReportView } from './persistence/report-list.prisma'
import { type ReportViewerStateRepository } from './report-viewer-state.repository'

export interface PresentableReport {
  id: string
  authorId: string | null
  emulatorId: string
  upvoteCount: number
  downvoteCount: number
  voteCount: number
  author: { id: string; name: string | null; profileImage: string | null } | null
}

/** Adds the viewer's vote, verification and vote totals; moderators also get author bans. */
export async function presentReports<Report extends PresentableReport>(
  viewerState: ReportViewerStateRepository,
  reportType: ListingType,
  records: Report[],
  viewer: ReportViewer,
) {
  const [annotated, authorBans] = await Promise.all([
    viewerState.annotate(reportType, records, viewer.id),
    roleIncludesRole(viewer.role, Role.MODERATOR)
      ? viewerState.activeAuthorBans(records.map((record) => record.authorId))
      : undefined,
  ])
  return annotated.map((report) => toReportView(report, authorBans))
}
